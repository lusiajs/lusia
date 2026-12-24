import { splitImports } from "#compiler/parse/imports.ts";
import { parse } from "#compiler/parse/sections.ts";
import { compileTemplate } from "#compiler/template/scan/scanner.ts";
import type { Template } from "#compiler/template/types/template.ts";
import { findPropsCall } from "../parse/props.ts";
import { writeTemplate } from "./markup-types.ts";
import { TypedCode, type CopiedSpan } from "./typed-code.ts";

export interface ComponentTypes {
  /** The component as a TypeScript module. Its default export has the type of the props. */
  text: string;
  spans: CopiedSpan[];
}

/** Turns a `.lusia` file into TypeScript that is only checked, never run. Throws when it does not parse. */
export function componentTypes(source: string, file: string): ComponentTypes {
  const { script, markup, markupLine, head } = parse(source, file);
  const { components } = splitImports(script, file);
  const code = new TypedCode(source);
  if (script) code.copy(script.from, script.from + script.content.length);
  code.add("\n;");
  const templates = [compileTemplate(markup, file, markupLine, components)];
  if (head) templates.push(compileTemplate(head.content, file, head.line, components));
  writeMarkup(code, templates);
  code.add(propsExport(script?.content ?? ""));
  return { text: code.toString(), spans: code.spans };
}

function writeMarkup(code: TypedCode, templates: Template[]): void {
  code.add("function __markup() {\n");
  for (const template of templates) writeTemplate(code, template);
  code.add("}\n");
}

function propsExport(script: string): string {
  const call = findPropsCall(script);
  const type = call ? "InstanceType<typeof __PropsClass>" : "{}";
  const names = call?.names.map((name) => JSON.stringify(name)).join(" | ") || "never";
  return [
    call ? `const __PropsClass = ${script.slice(call.classStart, call.classEnd)};` : "",
    `declare const __self: import("lusiajs").Component & { readonly __props: Pick<${type}, ${call ? names : "never"}> };`,
    "export default __self;",
    "",
  ].join("\n");
}
