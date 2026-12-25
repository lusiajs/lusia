import type { GenContext } from "./context.ts";
import { componentBinder, contentBinder } from "./component.ts";
import { portalBinder } from "./portal.ts";
import { elementBinder } from "./element.ts";
import { eachBinder, forBinder, ifBinder } from "./blocks.ts";
import { imageBinder, tryBinder } from "./guards.ts";
import { ownClassNames } from "../../style/scope-classes.ts";
import type { HtmlBinding } from "../types/html.ts";
import type { TextBinding } from "../types/text.ts";
import type { Binding } from "../types/template.ts";

function textBinder({ expr }: TextBinding, ctx: GenContext): string {
  return `(__node, __cleanups) => __bindText(__node, () => ${ctx.read(expr)}, __cleanups)`;
}

/** Inserted markup gets the component's own scope classes and the inherited tree classes. */
function htmlBinder({ expr }: HtmlBinding, ctx: GenContext): string {
  const classes = `__joinClasses(${JSON.stringify(ownClassNames(ctx.scopes))}, __host.inherited)`;
  return `(__node, __cleanups) => __bindHtml(__node, () => ${ctx.read(expr)}, __cleanups, ${classes})`;
}

function binderOf(binding: Binding, ctx: GenContext): string {
  switch (binding.kind) {
    case "text":
      return textBinder(binding, ctx);
    case "html":
      return htmlBinder(binding, ctx);
    case "element":
      return elementBinder(binding, ctx);
    case "component":
      return componentBinder(binding, ctx);
    case "content":
      return contentBinder(binding);
    case "if":
      return ifBinder(binding, ctx);
    case "each":
      return eachBinder(binding, ctx);
    case "for":
      return forBinder(binding, ctx);
    case "try":
      return tryBinder(binding, ctx);
    case "portal":
      return portalBinder(binding, ctx);
    case "image":
      return imageBinder(binding, ctx);
  }
}

/** One binder per binding, in document order, as the body of an array literal. */
export function bindersOf(bindings: Binding[], ctx: GenContext): string {
  return bindings.map((binding) => binderOf(binding, ctx)).join(",\n");
}
