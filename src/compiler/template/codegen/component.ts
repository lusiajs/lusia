import { attrValue } from "./element.ts";
import { trailingArg, type GenContext } from "./context.ts";
import { isSpread } from "../scan/attributes.ts";
import type { AttrBinding } from "../types/attribute.ts";
import type { ComponentBinding } from "../types/component.ts";
import type { ContentBinding } from "../types/content.ts";

const PARAMS = "__cleanups, __leaves";

/** Props are getters. A bind also reads its variable, so the prop shows the value. */
function propsObject({ props, binds }: ComponentBinding, ctx: GenContext): string {
  const bindEntries = binds.map(
    ({ prop, expr }) => `${JSON.stringify(prop)}: () => ${ctx.read(expr)}`,
  );
  if (!props.some(isSpread)) {
    return `{ ${[...props.map((attr) => propEntry(attr, ctx)), ...bindEntries].join(", ")} }`;
  }
  const sources = props.map((attr) =>
    isSpread(attr) ? `() => ${attrValue(attr.parts, ctx)}` : `{ ${propEntry(attr, ctx)} }`,
  );
  return `__spreadProps([${[...sources, `{ ${bindEntries.join(", ")} }`].join(", ")}])`;
}

function propEntry({ name, parts }: AttrBinding, ctx: GenContext): string {
  return `${JSON.stringify(name)}: () => ${attrValue(parts, ctx)}`;
}

/** The variables a component can write back to. Each one is checked as writable when it is bound. */
function boundObject({ binds }: ComponentBinding, ctx: GenContext): string {
  const entries = binds.map(({ prop, attr, expr }) => {
    const at = trailingArg(ctx.whereOf(expr));
    return `${JSON.stringify(prop)}: __writableTarget((${ctx.target(expr)}), ${JSON.stringify(attr)}${at})`;
  });
  return `{ ${entries.join(", ")} }`;
}

/** The children, when given, are slots: renders in the parent's scope that the component places with CONTENT. */
function slotsOf({ children, parts }: ComponentBinding, ctx: GenContext): string {
  const content = children && `content: ${ctx.body(children, PARAMS)}`;
  const named = Object.entries(parts ?? {}).map(
    ([id, part]) => `${JSON.stringify(id)}: ${ctx.body(part, PARAMS)}`,
  );
  const entries = [content, named.length > 0 && `parts: { ${named.join(", ")} }`].filter(Boolean);
  return entries.length === 0 ? "undefined" : `{ ${entries.join(", ")} }`;
}

/** The child inherits this component's tree classes, so its elements match the tree rules here. */
export function componentBinder(binding: ComponentBinding, ctx: GenContext): string {
  const { name, chosen } = binding;
  const inherited = `__joinClasses(__host.inherited, ${JSON.stringify(ctx.scopes.tree)})`;
  const call = chosen
    ? `__bindChosen(__node, () => ${ctx.read(chosen)}`
    : `__bindComponent(__node, ${name}`;
  const at = chosen ? trailingArg(ctx.whereOf(chosen)) : "";
  return `(__node, __cleanups, __leaves) => ${call}, ${propsObject(binding, ctx)}, ${boundObject(binding, ctx)}, __cleanups, __leaves, ${slotsOf(binding, ctx)}, ${inherited}${at})`;
}

export function contentBinder({ id }: ContentBinding): string {
  const slot = id === undefined ? "__host.content" : `__host.parts?.[${JSON.stringify(id)}]`;
  return `(__node, __cleanups, __leaves) => __bindContent(__node, ${slot}, __cleanups, __leaves)`;
}
