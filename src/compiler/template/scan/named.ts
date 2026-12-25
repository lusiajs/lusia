import { groupEnd } from "#compiler/hot/group.ts";
import type { AttrBinding, NamedExpr } from "../types/attribute.ts";
import type { Expr } from "../types/expression.ts";
import { expressionOf, type Fail } from "./attributes.ts";

export const CLASS = "class";
export const STYLE = "style";
export const CLASS_PREFIX = "class:";
export const STYLE_PREFIX = "style:";

interface SplitAttributes {
  /** The attributes that are not `class:name` or `style:name`. */
  plain: AttrBinding[];
  classes: NamedExpr[];
  styles: NamedExpr[];
}

export function isNamed(name: string): boolean {
  return name.startsWith(CLASS_PREFIX) || name.startsWith(STYLE_PREFIX);
}

export function splitNamed(attrs: AttrBinding[]): SplitAttributes {
  return {
    plain: attrs.filter(({ name }) => !isNamed(name)),
    classes: namedWith(CLASS_PREFIX, attrs),
    styles: namedWith(STYLE_PREFIX, attrs),
  };
}

function namedWith(prefix: string, attrs: AttrBinding[]): NamedExpr[] {
  return attrs
    .filter(({ name }) => name.startsWith(prefix))
    .map((attr) => ({ name: attr.name.slice(prefix.length), expr: expressionOf(attr)! }));
}

/** Checks `class`, `style`, `class:name` and `style:name` on an element. */
export function checkClassAndStyle(attr: AttrBinding, previous: AttrBinding[], fail: Fail): void {
  const { name } = attr;
  if (isNamed(name)) checkNamed(attr, previous, fail);
  if (name === CLASS && expressionsOf(attr).some(isObjectOrList)) fail("L1075");
  if (name === STYLE && expressionsOf(attr).some(isObjectOrList)) fail("L1076");
  const all = [...previous, attr];
  const hasStyleName = all.some((other) => other.name.startsWith(STYLE_PREFIX));
  const hasStyleText = all.some((other) => other.name === STYLE && expressionsOf(other).length > 0);
  if (hasStyleName && hasStyleText) fail("L1077");
}

function checkNamed(attr: AttrBinding, previous: AttrBinding[], fail: Fail): void {
  const { name } = attr;
  const hasName = name !== CLASS_PREFIX && name !== STYLE_PREFIX;
  if (!hasName || expressionOf(attr) === undefined) fail("L1073", { attr: name });
  if (previous.some((other) => other.name === name)) fail("L1021", { attr: name });
}

function expressionsOf({ parts }: AttrBinding): Expr[] {
  return parts.filter((part) => typeof part !== "string");
}

/** True for `{ a: b }` and `[a, b]`, but not for `[a, b].join(" ")`. */
function isObjectOrList({ code }: Expr): boolean {
  return /^[{[]/.test(code) && groupEnd(code, 0) === code.length;
}
