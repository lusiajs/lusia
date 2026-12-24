import type { AttrKind } from "./check/checks.ts";
import { expectClose, readHeader } from "./block-header.ts";
import type { BodyReader } from "./block-tokens.ts";
import type { Cursor } from "./scan/cursor.ts";
import type { PortalBinding } from "./types/portal.ts";

const PORTAL_ATTRS: ReadonlyMap<string, AttrKind> = new Map([["target", "value"]]);

/** `<PORTAL target="body"> ... </PORTAL>` */
export function readPortal(c: Cursor, body: BodyReader): PortalBinding {
  const start = c.pos;
  const { attrs } = readHeader(c, "PORTAL", PORTAL_ATTRS, false);
  const target = attrs[0]?.parts;
  if (!target) c.fail("L1064", {}, start);
  const template = body();
  expectClose(c, "PORTAL", start);
  return { kind: "portal", target, body: template };
}
