import { componentBindsOf, isBindName } from "../bind.ts";
import { componentCheck } from "../check/checks.ts";
import type { ComponentBinding } from "../types/component.ts";
import type { Expr } from "../types/expression.ts";
import type { Template } from "../types/template.ts";
import { readAttributes } from "./attributes.ts";
import { readComponentChildren } from "./children.ts";
import type { Cursor } from "./cursor.ts";
import type { ScanUntil } from "./scope.ts";

export const COMPONENT_TAG = "COMPONENT";

/** Reads `<Name ...>` or `<COMPONENT {current} ...>` with its children. The cursor must be just past the tag name. */
export function readComponent(
  c: Cursor,
  name: string,
  start: number,
  scanUntil: ScanUntil,
): ComponentBinding {
  const chosen = name === COMPONENT_TAG ? readChosen(c, start) : undefined;
  const { attrs, selfClosing } = readAttributes(c, name, start, componentCheck);
  const binding: ComponentBinding = {
    kind: "component",
    name,
    ...c.locate(start),
    props: attrs.filter((attr) => !isBindName(attr.name)),
    binds: componentBindsOf(attrs),
  };
  if (chosen) binding.chosen = chosen;
  if (!selfClosing) addChildren(c, binding, start, scanUntil);
  return binding;
}

function addChildren(
  c: Cursor,
  binding: ComponentBinding,
  start: number,
  scanUntil: ScanUntil,
): void {
  const parts = new Map<string, Template>();
  const children = readComponentChildren(c, binding.name, start, (close) =>
    scanUntil(close, parts),
  );
  if (children) binding.children = children;
  if (parts.size > 0) binding.parts = Object.fromEntries(parts);
}

function readChosen(c: Cursor, start: number): Expr {
  c.skipWhitespace();
  if (c.peek() !== "{") c.fail("L1066", {}, start);
  const chosen = c.readExpression();
  if (chosen.code.startsWith("...")) c.fail("L1066", {}, start);
  return chosen;
}
