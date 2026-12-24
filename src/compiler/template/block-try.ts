import type { AttrKind } from "./check/checks.ts";
import { expectClose, readHeader } from "./block-header.ts";
import { CHAIN_TAG, CLOSE_TAG, type BodyReader } from "./block-tokens.ts";
import { attrExpression } from "./scan/attributes.ts";
import type { Cursor } from "./scan/cursor.ts";
import type { TryBinding } from "./types/try.ts";

const NO_ATTRS: ReadonlyMap<string, AttrKind> = new Map();
const CATCH_ATTRS: ReadonlyMap<string, AttrKind> = new Map([["as", "identifier"]]);

/** `<TRY> ... <CATCH as={error}> ... </TRY>`: CATCH splits the block, so it has no closing tag. */
export function readTry(c: Cursor, body: BodyReader): TryBinding {
  const start = c.pos;
  readHeader(c, "TRY", NO_ATTRS, false);
  const tried = body();
  if (c.match(CHAIN_TAG)?.[1] !== "CATCH") {
    if (c.match(CLOSE_TAG)?.[1] === "TRY") c.fail("L1059", {}, start);
    expectClose(c, "TRY", start);
  }
  const { attrs } = readHeader(c, "CATCH", CATCH_ATTRS, false);
  const caught = body();
  failCatchClose(c);
  expectClose(c, "TRY", start);
  return { kind: "try", body: tried, error: attrExpression(attrs, "as")?.code, caught };
}

/** `</CATCH>` is a likely slip, so it gets its own message. */
export function failCatchClose(c: Cursor): void {
  if (c.match(CLOSE_TAG)?.[1] === "CATCH") c.fail("L1058");
}
