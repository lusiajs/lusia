import { expressionOf, readAttributes, type AttrCheck } from "../template/scan/attributes.ts";
import { Cursor } from "../template/scan/cursor.ts";
import type { AttrBinding } from "../template/types/attribute.ts";
import type { Tag } from "./tags.ts";

export const OPTIONS = "OPTIONS";

export interface FileOptions {
  /** False keeps the component in the file that imports it. */
  lazy: boolean;
  /** False leaves the component out of pages built on the server. */
  ssr: boolean;
  /** True writes the component into index.html. */
  embed: boolean;
}

export const DEFAULT_OPTIONS: Readonly<FileOptions> = { lazy: true, ssr: true, embed: false };

const checkOption: AttrCheck = (attr, previous, fail) => {
  if (!Object.hasOwn(DEFAULT_OPTIONS, attr.name)) fail("L1070", { attr: attr.name });
  if (previous.some((other) => other.name === attr.name)) fail("L1021", { attr: attr.name });
  if (optionValue(attr) === undefined) fail("L1071", { attr: attr.name });
};

/** Reads `<OPTIONS lazy={false} ssr={false} embed />`. An option that is left out keeps its default. */
export function readOptions(markup: string, file: string, tag: Tag): FileOptions {
  const cursor = new Cursor(markup, file, 1);
  cursor.pos = tag.start + 1 + OPTIONS.length;
  const { attrs } = readAttributes(cursor, OPTIONS, tag.start, checkOption);
  const written = Object.fromEntries(attrs.map((attr) => [attr.name, optionValue(attr)]));
  return { ...DEFAULT_OPTIONS, ...written };
}

/** The build reads the value without running any code, so it must be written out. */
function optionValue(attr: AttrBinding): boolean | undefined {
  if (attr.parts.length === 0) return true;
  const code = expressionOf(attr)?.code;
  if (code === "true") return true;
  if (code === "false") return false;
  return undefined;
}
