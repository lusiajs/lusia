import { blockCheck, type AttrKind } from "../check/checks.ts";
import { readHeader } from "../block-header.ts";
import type { ContentBinding } from "../types/content.ts";
import type { Template } from "../types/template.ts";
import type { Cursor } from "./cursor.ts";
import { readAttributes } from "./attributes.ts";
import type { ScanScope } from "./scope.ts";

export const CONTENT_TAG = "CONTENT";
export const CONTENT_PART_TAG = "CONTENT_PART";
const ID_ATTRS: ReadonlyMap<string, AttrKind> = new Map([["id", "text"]]);

/** Reads `<CONTENT />` or `<CONTENT id="header" />` and claims its place. Each one is used once per component. */
export function claimContent(c: Cursor, start: number, scope: ScanScope): ContentBinding {
  const check = blockCheck(CONTENT_TAG, ID_ATTRS);
  const { attrs, selfClosing } = readAttributes(c, CONTENT_TAG, start, check);
  if (!selfClosing) c.fail("L1036", {}, start);
  const id = attrs[0]?.parts.join("");
  if (scope.contentIds.has(id)) c.fail("L1035", { tag: contentTag(id) }, start);
  scope.contentIds.add(id);
  return id === undefined ? { kind: "content" } : { kind: "content", id };
}

function contentTag(id: string | undefined): string {
  return id === undefined ? "<CONTENT />" : `<CONTENT id="${id}" />`;
}

/** Reads `<CONTENT_PART id="header"> ... </CONTENT_PART>` into `parts`. */
export function readContentPart(
  c: Cursor,
  start: number,
  parts: Map<string, Template> | undefined,
  scanUntil: (close: string) => Template,
): void {
  if (!parts) c.fail("L1061", {}, start);
  c.pos = start;
  const { attrs } = readHeader(c, CONTENT_PART_TAG, ID_ATTRS, false);
  const id = attrs[0]?.parts.join("");
  if (id === undefined) c.fail("L1062", { attr: "id" }, start);
  if (parts.has(id)) c.fail("L1063", { id }, start);
  const close = `</${CONTENT_PART_TAG}>`;
  const part = scanUntil(close);
  if (!c.startsWith(close)) c.fail("L1001", { tag: CONTENT_PART_TAG }, start);
  c.pos += close.length;
  parts.set(id, part);
}
