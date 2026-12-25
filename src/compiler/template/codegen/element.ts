import { markedCode } from "#compiler/sourcemap/marker.ts";
import { isSpread } from "../scan/attributes.ts";
import { CLASS, STYLE } from "../scan/named.ts";
import { ownClassNames } from "../../style/scope-classes.ts";
import { trailingArg, type GenContext } from "./context.ts";
import type {
  AttrBinding,
  AttrPart,
  BindBinding,
  EventBinding,
  NamedExpr,
} from "../types/attribute.ts";
import type { ElementBinding } from "../types/element.ts";
import type { Expr } from "../types/expression.ts";

export function attrValue(parts: AttrPart[], ctx: GenContext, toText = "__toText"): string {
  if (parts.length === 0) return "true";
  const single = parts.length === 1 ? parts[0] : undefined;
  if (typeof single === "object") return ctx.read(single);
  const pieces = parts.map((part) =>
    typeof part === "string" ? JSON.stringify(part) : `${toText}(${ctx.read(part)})`,
  );
  return pieces.join(" + ");
}

const CLASS_TEXT = "__classText";

/** `{ "active": isOn }`, read again when a value updates. */
function namedObject(named: NamedExpr[], ctx: GenContext): string {
  const entries = named.map(({ name, expr }) => `${JSON.stringify(name)}: ${ctx.read(expr)}`);
  return `{ ${entries.join(", ")} }`;
}

/** A dynamic class is set whole, so it keeps the inherited tree classes the template gave the element. */
function classValue(parts: AttrPart[], classes: NamedExpr[] | undefined, ctx: GenContext): string {
  const text = attrValue(parts, ctx, CLASS_TEXT);
  const value = classes ? `[${text}, ${namedObject(classes, ctx)}]` : text;
  return `__withInheritedClasses(${value}, __host.inherited)`;
}

function attrCall(
  { name, parts }: AttrBinding,
  { classes }: ElementBinding,
  ctx: GenContext,
): string {
  if (name === STYLE && parts.length === 1) {
    return `__bindStyle(__node as Element, () => ${attrValue(parts, ctx)}, __cleanups);`;
  }
  const value = name === CLASS ? classValue(parts, classes, ctx) : attrValue(parts, ctx);
  return `__attr(__node as Element, ${JSON.stringify(name)}, () => ${value}, __cleanups);`;
}

function stylesCall(styles: NamedExpr[], ctx: GenContext): string {
  return `__bindStyle(__node as Element, () => (${namedObject(styles, ctx)}), __cleanups);`;
}

/** The whole text of a title or textarea, kept in sync like an attribute. */
function textCall(parts: AttrPart[], ctx: GenContext): string {
  return `__bindTextContent(__node as Element, () => ${attrValue(parts, ctx)}, __cleanups);`;
}

/** One object for all the attributes, built in the order they are written, so later ones win. */
function spreadCall(
  spread: AttrBinding[],
  { classes: names = [], styles = [] }: ElementBinding,
  ctx: GenContext,
): string {
  const entries = spread.map((attr) => {
    const value = attrValue(attr.parts, ctx, attr.name === CLASS ? CLASS_TEXT : undefined);
    return isSpread(attr) ? `...(${value} as object)` : `${JSON.stringify(attr.name)}: ${value}`;
  });
  const classes = `__joinClasses(${JSON.stringify(ownClassNames(ctx.scopes))}, __host.inherited)`;
  const hasNamed = names.length > 0 || styles.length > 0;
  const named = hasNamed
    ? `, () => ({ classes: ${namedObject(names, ctx)}, styles: ${namedObject(styles, ctx)} })`
    : "";
  return `__bindSpread(__node as Element, () => ({ ${entries.join(", ")} }), ${classes}, __cleanups${named});`;
}

function useCall(expr: Expr, ctx: GenContext): string {
  return `__bindUse(__node as Element, (${markedCode(expr)}), __cleanups${trailingArg(ctx.whereOf(expr))});`;
}

function eventCall({ type, listen, expr }: EventBinding): string {
  const call = listen ? "__listenEvent" : "__listen";
  return `${call}(__node as Element, ${JSON.stringify(type)}, (${markedCode(expr)}), __cleanups);`;
}

function bindCall(bind: BindBinding, ctx: GenContext): string {
  const target = `(${ctx.target(bind.expr)})`;
  const at = trailingArg(ctx.whereOf(bind.expr));
  if (bind.kind === "input")
    return `__bindInput(__node as HTMLElement, ${target}, __cleanups${at});`;
  if (bind.kind === "prop") {
    return `__bindProp(__node as HTMLElement, ${JSON.stringify(bind.prop)}, ${target}, __cleanups${at});`;
  }
  return `__bindElement(__node as Element, ${target}, __cleanups${at});`;
}

function animateCall(expr: Expr, ctx: GenContext): string {
  const at = ctx.whereOf(expr);
  const keys = ctx.animateKeyWheres(expr);
  const locations = keys === undefined ? trailingArg(at) : `, ${at ?? "undefined"}, ${keys}`;
  return `__animate(__node as HTMLElement, () => (${markedCode(expr)}), __cleanups, __leaves${locations});`;
}

export function elementBinder(binding: ElementBinding, ctx: GenContext): string {
  const calls = [
    ...binding.attrs.map((attr) => attrCall(attr, binding, ctx)),
    ...binding.events.map(eventCall),
    ...binding.binds.map((bind) => bindCall(bind, ctx)),
  ];
  if (binding.spread) calls.unshift(spreadCall(binding.spread, binding, ctx));
  else if (binding.styles) calls.push(stylesCall(binding.styles, ctx));
  if (binding.text !== undefined) calls.push(textCall(binding.text, ctx));
  if (binding.animate !== undefined) calls.push(animateCall(binding.animate, ctx));
  if (binding.use !== undefined) calls.push(useCall(binding.use, ctx));
  return `(__node, __cleanups, __leaves) => {\n  ${calls.join("\n  ")}\n}`;
}
