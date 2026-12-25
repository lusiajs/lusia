import { readTags } from "../../parse/tags.ts";
import type { AttrKind } from "../check/checks.ts";
import { readHeader } from "../block-header.ts";
import { failCatchClose } from "../block-try.ts";
import type { ImageBinding } from "../types/image.ts";
import type { Template } from "../types/template.ts";
import type { Cursor } from "./cursor.ts";

const FALLBACK_OPEN = /<FALLBACK(?=[\s/>])/y;
const CATCH_OPEN = /<CATCH(?=[\s/>])/y;
const FALLBACK_CLOSE = "</FALLBACK>";
const IMAGE_CLOSE = "</img>";
const NO_ATTRS: ReadonlyMap<string, AttrKind> = new Map();

/** Where each `<img>` with a closing `</img>` starts. */
export function pairedImages(markup: string): ReadonlySet<number> {
  if (!markup.includes("</img")) return new Set();
  const paired = readTags(markup, []).filter((tag) => tag.paired);
  return new Set(paired.map((tag) => tag.start));
}

/** Reads `<FALLBACK> ... </FALLBACK> <CATCH> ... </img>`. The cursor must be just past the `<img ...>` tag. */
export function readImageParts(
  c: Cursor,
  start: number,
  scanUntil: (close: string) => Template,
): ImageBinding {
  c.skipWhitespace();
  const fallback = c.match(FALLBACK_OPEN)
    ? readPart(c, "FALLBACK", FALLBACK_CLOSE, scanUntil)
    : undefined;
  if (fallback) c.pos += FALLBACK_CLOSE.length;
  c.skipWhitespace();
  const caught = c.match(CATCH_OPEN) ? readPart(c, "CATCH", IMAGE_CLOSE, scanUntil) : undefined;
  if (!c.startsWith(IMAGE_CLOSE)) c.fail("L1060");
  if (!fallback && !caught) c.fail("L1060", {}, start);
  c.pos += IMAGE_CLOSE.length;
  return { kind: "image", fallback, caught };
}

function readPart(
  c: Cursor,
  name: string,
  close: string,
  scanUntil: (close: string) => Template,
): Template {
  const start = c.pos;
  readHeader(c, name, NO_ATTRS, false);
  const part = scanUntil(close);
  failCatchClose(c);
  if (!c.startsWith(close)) c.fail("L1001", { tag: name }, start);
  return part;
}
