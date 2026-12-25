import type { ImageBinding } from "../types/image.ts";
import type { Template } from "../types/template.ts";
import type { TryBinding } from "../types/try.ts";
import type { GenContext } from "./context.ts";

const PARAMS = "__cleanups, __leaves";
const DEFAULT_ERROR = "__error";

export function tryBinder({ body, error, caught }: TryBinding, ctx: GenContext): string {
  const renderCatch = ctx.body(caught, `${error?.code ?? DEFAULT_ERROR}, ${PARAMS}`);
  return `(__node, __cleanups, __leaves) => __bindTry(__node, ${ctx.body(body, PARAMS)}, ${renderCatch}, __cleanups, __leaves)`;
}

export function imageBinder({ loading, fallback }: ImageBinding, ctx: GenContext): string {
  const part = (template: Template | undefined): string =>
    template ? ctx.body(template, PARAMS) : "undefined";
  return `(__node, __cleanups, __leaves) => __bindImage(__node, ${part(loading)}, ${part(fallback)}, __cleanups, __leaves)`;
}
