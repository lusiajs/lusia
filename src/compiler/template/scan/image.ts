import { readTags } from "../../parse/tags.ts";
import type { AttrKind } from "../check/checks.ts";
import { readHeader } from "../block-header.ts";
import type { ImageBinding } from "../types/image.ts";
import type { Template } from "../types/template.ts";
import type { Cursor } from "./cursor.ts";

const LOADING = "LOADING";
const FALLBACK = "FALLBACK";
const IMAGE_CLOSE = "</img>";
const NO_ATTRS: ReadonlyMap<string, AttrKind> = new Map();

/** Where each `<img>` with a closing `</img>` starts. */
export function pairedImages(markup: string): ReadonlySet<number> {
  if (!markup.includes("</img")) return new Set();
  const paired = readTags(markup, []).filter((tag) => tag.paired);
  return new Set(paired.map((tag) => tag.start));
}

/** Reads `<LOADING> ... </LOADING> <FALLBACK> ... </FALLBACK> </img>`. The cursor must be just past the `<img ...>` tag. */
export function readImageParts(
  c: Cursor,
  start: number,
  scanUntil: (close: string) => Template,
): ImageBinding {
  const loading = readPart(c, LOADING, scanUntil);
  const fallback = readPart(c, FALLBACK, scanUntil);
  c.skipWhitespace();
  if (!c.startsWith(IMAGE_CLOSE)) c.fail("L1060");
  if (!loading && !fallback) c.fail("L1060", {}, start);
  c.pos += IMAGE_CLOSE.length;
  return { kind: "image", loading, fallback };
}

/** Undefined when the next tag is not `name`. */
function readPart(
  c: Cursor,
  name: string,
  scanUntil: (close: string) => Template,
): Template | undefined {
  c.skipWhitespace();
  const start = c.pos;
  if (!c.match(new RegExp(`<${name}(?=[\\s/>])`, "y"))) return undefined;
  readHeader(c, name, NO_ATTRS, false);
  const close = `</${name}>`;
  const part = scanUntil(close);
  if (!c.startsWith(close)) c.fail("L1001", { tag: name }, start);
  c.pos += close.length;
  return part;
}
