import type { AttrBinding, AttrPart, EventBinding } from "#compiler/template/types/attribute.ts";
import type { ComponentBinding } from "#compiler/template/types/component.ts";
import type { EachBinding } from "#compiler/template/types/each.ts";
import type { ElementBinding } from "#compiler/template/types/element.ts";
import type { Expr } from "#compiler/template/types/expression.ts";
import type { ForBinding } from "#compiler/template/types/for.ts";
import type { Binding, Branch, Template } from "#compiler/template/types/template.ts";
import { childTemplates } from "#compiler/template/child-templates.ts";
import { isSpread } from "#compiler/template/scan/attributes.ts";
import type { TypedCode } from "./typed-code.ts";

/** A name alone can be a variable. Its object is always true, so an ELSE after it must not narrow. */
const NAME_ONLY = /^[A-Za-z_$][\w$]*$/;

/** Writes the markup as nested TypeScript, so an IF narrows and an EACH item has its type. */
export function writeTemplate(code: TypedCode, template: Template): void {
  for (const binding of template.bindings) writeBinding(code, binding);
}

function writeBinding(code: TypedCode, binding: Binding): void {
  switch (binding.kind) {
    case "text":
    case "html":
      return writeStatement(code, binding.expr);
    case "element":
      return writeElement(code, binding);
    case "component":
      return writeComponent(code, binding);
    case "if":
      return writeBranches(code, binding.branches);
    case "each":
      return writeEach(code, binding);
    case "for":
      return writeFor(code, binding);
    case "try":
      writeBlock(code, binding.body);
      if (binding.error) code.add(`{ const ${binding.error.code}: any = null;`);
      else code.add("{");
      writeTemplate(code, binding.caught);
      code.add("}\n");
      return;
    case "portal":
      writeParts(code, binding.target);
      return writeBlock(code, binding.body);
    case "image":
    case "content":
      for (const child of childTemplates(binding)) writeBlock(code, child);
  }
}

function writeStatement(code: TypedCode, expr: Expr): void {
  code.add(";").expression(expr).add(";\n");
}

function writeBlock(code: TypedCode, template: Template): void {
  code.add("{\n");
  writeTemplate(code, template);
  code.add("}\n");
}

function writeBranches(code: TypedCode, [branch, ...rest]: Branch[]): void {
  if (!branch) return;
  if (!branch.test) return writeBlock(code, branch.body);
  code.add("if ").expression(branch.test);
  writeBlock(code, branch.body);
  if (rest.length === 0) return;
  code.add(NAME_ONLY.test(branch.test.code) ? "{" : "else {");
  writeBranches(code, rest);
  code.add("}\n");
}

function writeEach(code: TypedCode, { list, item, index, key, body }: EachBinding): void {
  code
    .add(`for (const ${item ?? "__item"} of __items(`)
    .expression(list)
    .add(")) {\n");
  if (index) code.add(`const ${index} = __index();\n`);
  if (key) writeStatement(code, key);
  writeTemplate(code, body);
  code.add("}\n");
}

function writeFor(code: TypedCode, { name, from, to, step, body }: ForBinding): void {
  code.add(`for (const ${name} of __range(`);
  for (const limit of [from, to, step]) {
    if (limit) code.expression(limit).add(",");
  }
  code.add(")) {\n");
  writeTemplate(code, body);
  code.add("}\n");
}

function writeElement(code: TypedCode, binding: ElementBinding): void {
  for (const attr of [...binding.attrs, ...(binding.spread ?? [])]) writeAttribute(code, attr);
  for (const event of binding.events) writeEvent(code, event);
  for (const bind of binding.binds) writeStatement(code, bind.expr);
  for (const { expr } of [...(binding.classes ?? []), ...(binding.styles ?? [])]) {
    writeStatement(code, expr);
  }
  if (binding.animate) code.add("__animate").expression(binding.animate).add(";\n");
  if (binding.use) code.add("__use").expression(binding.use).add(";\n");
  if (binding.text) writeParts(code, binding.text);
}

function writeAttribute(code: TypedCode, { name, parts }: AttrBinding): void {
  const expr = singleExpression(parts);
  if (expr && /^on[a-z]/.test(name)) writeEvent(code, { type: name.slice(2), listen: false, expr });
  else writeParts(code, parts);
}

/** `on:view` is written as ":view", since a plain "scroll" is the DOM event. */
function writeEvent(code: TypedCode, { type, listen, expr }: EventBinding): void {
  code
    .add(`__event<${JSON.stringify(listen ? `:${type}` : type)}>`)
    .expression(expr)
    .add(";\n");
}

function writeParts(code: TypedCode, parts: AttrPart[]): void {
  for (const part of parts) if (typeof part !== "string") writeStatement(code, part);
}

function writeComponent(code: TypedCode, binding: ComponentBinding): void {
  code.add(";__component(");
  if (binding.chosen) code.add("__read").expression(binding.chosen);
  else code.add(binding.name);
  code.add(", {");
  for (const prop of binding.props) writeProp(code, binding, prop);
  for (const { prop, attr, expr } of binding.binds) {
    code
      .addAt(JSON.stringify(prop), code.attributeOffset(attr, binding))
      .add(": ")
      .expression(expr)
      .add(",");
  }
  code.add("});\n");
  for (const child of childTemplates(binding)) writeBlock(code, child);
}

function writeProp(code: TypedCode, tag: ComponentBinding, attr: AttrBinding): void {
  const expr = singleExpression(attr.parts);
  if (isSpread(attr)) {
    code.add("...__object").expression(expr!).add(",");
    return;
  }
  const offset = code.attributeOffset(attr.name, tag);
  code.addAt(JSON.stringify(attr.name), offset).add(": ");
  if (expr) code.expression(expr);
  else if (attr.parts.length === 0) code.addAt("true", offset);
  else if (attr.parts.every((part) => typeof part === "string")) {
    code.addAt(JSON.stringify(attr.parts.join("")), offset);
  } else {
    code.add('""');
    for (const part of attr.parts) {
      if (typeof part !== "string") code.add(" + ").expression(part);
    }
  }
  code.add(",");
}

function singleExpression(parts: AttrPart[]): Expr | undefined {
  const [only] = parts;
  return parts.length === 1 && typeof only === "object" ? only : undefined;
}
