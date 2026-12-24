import { attrValue } from "./element.ts";
import { trailingArg, type GenContext } from "./context.ts";
import type { PortalBinding } from "../types/portal.ts";

export function portalBinder({ target, body }: PortalBinding, ctx: GenContext): string {
  const expr = target.find((part) => typeof part !== "string");
  const at = trailingArg(ctx.whereOf(expr));
  return `(__node, __cleanups, __leaves) => __bindPortal(__node, () => ${attrValue(target, ctx)}, ${ctx.body(body, "__cleanups, __leaves")}, __cleanups, __leaves${at})`;
}
