import { expressionOf, formatStaticAttr, hasExpression, isSpread } from "./attributes.ts";
import { decodeEntities } from "./entities.ts";
import { USE } from "../check/checks.ts";
import { bindBinding, isBindName } from "../bind.ts";
import { CLASS, splitNamed } from "./named.ts";
import { eventType, isEventAttr, isListenName } from "../events.ts";
import type { AttrBinding, AttrPart, EventBinding } from "../types/attribute.ts";
import type { Expr } from "../types/expression.ts";
import type { ElementBinding } from "../types/element.ts";

const ANIMATE = "animate";

export interface CompiledElement {
  /** Static attributes as HTML, each with a leading space. */
  statics: string;
  /** Present only when the element has something to wire at attach. */
  binding?: ElementBinding;
}

/** Splits an element's attributes into static HTML and one binding for everything dynamic. */
export function compileElement(attrs: AttrBinding[], text?: AttrPart[]): CompiledElement {
  const { plain, classes, styles } = splitNamed(attrs);
  const binding: ElementBinding = { kind: "element", attrs: [], events: [], binds: [] };
  if (attrs.some(isSpread)) binding.spread = [];
  if (classes.length > 0) binding.classes = classes;
  if (styles.length > 0) binding.styles = styles;
  let statics = "";
  let dynamic = classes.length > 0 || styles.length > 0;
  for (const attr of classes.length > 0 ? withClass(plain) : plain) {
    if (addSpecial(binding, attr) || addToSpread(binding, attr) || addDynamic(binding, attr)) {
      dynamic = true;
    } else statics += ` ${formatStaticAttr(attr)}`;
  }
  if (text && hasExpression(text)) {
    binding.text = text;
    dynamic = true;
  }
  return dynamic ? { statics, binding } : { statics };
}

/** The attributes that keep their own binding, also in a tag with a `{...object}`. */
function addSpecial(binding: ElementBinding, attr: AttrBinding): boolean {
  if (!hasExpression(attr.parts)) return false;
  const expr = expressionOf(attr);
  if (attr.name === ANIMATE) binding.animate = expr;
  else if (attr.name === USE) binding.use = expr;
  else if (isBindName(attr.name)) binding.binds.push(bindBinding(attr.name, expr!));
  else return false;
  return true;
}

/** With a `{...object}`, the other attributes join it in one object, so the last one written wins. */
function addToSpread({ spread }: ElementBinding, attr: AttrBinding): boolean {
  if (!spread) return false;
  spread.push(withDecodedText(attr));
  return true;
}

/** A static attribute set by code needs its text decoded, since no HTML parser reads it. */
function withDecodedText(attr: AttrBinding): AttrBinding {
  const isStatic = attr.parts.length > 0 && !hasExpression(attr.parts);
  return isStatic ? { ...attr, parts: [decodeEntities(attr.parts.join(""))] } : attr;
}

/** `class:name` is written together with `class`, so the element needs one. An empty one goes first, so it never wins over a `{...object}`. */
function withClass(attrs: AttrBinding[]): AttrBinding[] {
  if (attrs.some((attr) => attr.name === CLASS)) return attrs;
  return [{ name: CLASS, parts: [""] }, ...attrs];
}

function addDynamic(binding: ElementBinding, attr: AttrBinding): boolean {
  if (attr.name === CLASS && binding.classes) {
    binding.attrs.push(withDecodedText(attr));
    return true;
  }
  if (!hasExpression(attr.parts)) return false;
  if (isEventAttr(attr)) binding.events.push(eventBinding(attr.name, expressionOf(attr)!));
  else binding.attrs.push(attr);
  return true;
}

function eventBinding(name: string, expr: Expr): EventBinding {
  return { type: eventType(name), listen: isListenName(name), expr };
}
