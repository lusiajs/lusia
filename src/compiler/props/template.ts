import { lusiaError } from "../errors/create.ts";
import type { AttrBinding, AttrPart } from "../template/types/attribute.ts";
import type { ComponentBinding } from "../template/types/component.ts";
import type { ElementBinding } from "../template/types/element.ts";
import type { Expr } from "../template/types/expression.ts";
import type { Binding, Template } from "../template/types/template.ts";
import { childTemplates } from "../template/child-templates.ts";
import { rewriteExpression, type PropRule } from "./rewrite.ts";

export function rewriteTemplateProps(
  template: Template,
  names: ReadonlySet<string>,
  file: string,
): void {
  if (names.size === 0) return;
  const walker = { rule: { names, target: "__props" }, file };
  walkTemplate(template, walker);
}

interface Walker {
  rule: PropRule;
  file: string;
}

function walkTemplate(template: Template, walker: Walker): void {
  for (const binding of template.bindings) {
    walkBinding(binding, walker);
    for (const child of childTemplates(binding)) walkTemplate(child, walker);
  }
}

/** Rewrites the binding's own expressions. The templates inside it are walked by the caller. */
function walkBinding(binding: Binding, walker: Walker): void {
  switch (binding.kind) {
    case "text":
    case "html":
      return rewriteExpr(binding.expr, walker);
    case "element":
      return walkElement(binding, walker);
    case "component":
      return walkComponent(binding, walker);
    case "if":
      return rewriteAll(
        binding.branches.map((branch) => branch.test),
        walker,
      );
    case "each":
      checkLocalName(binding.item, binding.list, walker);
      checkLocalName(binding.index, binding.list, walker);
      return rewriteAll([binding.list, binding.key], walker);
    case "for":
      checkLocalName(binding.name, binding.to, walker);
      return rewriteAll([binding.from, binding.to, binding.step], walker);
    case "try":
      if (binding.error) checkLocalName(binding.error.code, binding.error, walker);
      return;
    case "portal":
      return rewriteParts(binding.target, walker);
    case "image":
    case "content":
      return;
  }
}

function rewriteAll(exprs: (Expr | undefined)[], walker: Walker): void {
  for (const expr of exprs) if (expr) rewriteExpr(expr, walker);
}

function walkElement(binding: ElementBinding, walker: Walker): void {
  for (const attr of binding.attrs) rewriteParts(attr.parts, walker);
  if (binding.text) rewriteParts(binding.text, walker);
  for (const event of binding.events) rewriteExpr(event.expr, walker);
  for (const bind of binding.binds) rewriteExpr(bind.expr, walker);
  for (const attr of binding.spread ?? []) rewriteParts(attr.parts, walker);
  for (const { expr } of binding.classes ?? []) rewriteExpr(expr, walker);
  for (const { expr } of binding.styles ?? []) rewriteExpr(expr, walker);
  if (binding.use) rewriteExpr(binding.use, walker);
  if (binding.animate) rewriteExpr(binding.animate, walker);
}

function walkComponent(binding: ComponentBinding, walker: Walker): void {
  if (binding.chosen) rewriteExpr(binding.chosen, walker);
  for (const attr of binding.props) rewriteParts(attr.parts, walker);
  for (const bind of binding.binds) rewriteExpr(bind.expr, walker);
}

function rewriteParts(parts: AttrPart[], walker: Walker): void {
  for (const part of parts) {
    if (typeof part !== "string") rewriteExpr(part, walker);
  }
}

function rewriteExpr(expr: Expr, { rule }: Walker): void {
  expr.code = rewriteExpression(expr.code, rule);
}

function checkLocalName(name: string | undefined, at: Expr, { rule, file }: Walker): void {
  if (name === undefined || !rule.names.has(name)) return;
  throw lusiaError("L1056", { name }, { file, line: at.line, column: at.column });
}
