import type { LusiaImport } from "../parse/imports.ts";
import type { Binding, Template } from "../template/types/template.ts";
import { namesToSplit } from "./plan.ts";
import type { LazyOptions } from "./options.ts";

export interface PathBlock {
  pattern: string;
  exact: boolean;
  components: string[];
}

const PATH_EQUAL = /^\s*PATH\s*===?\s*"([^"]*)"\s*$/;
const PATH_MATCH = /^\s*PATH\.match\(\s*"([^"]*)"\s*\)\s*$/;
const IMPORT_LINE =
  'import { registerPagePrefetch as __registerPagePrefetch } from "lusiajs/internal";';

function pathTest(code: string): Pick<PathBlock, "pattern" | "exact"> | undefined {
  const equal = PATH_EQUAL.exec(code);
  if (equal) return { pattern: equal[1]!, exact: true };
  const match = PATH_MATCH.exec(code);
  if (match) return { pattern: match[1]!, exact: false };
  return undefined;
}

function childTemplates(binding: Binding): Template[] {
  switch (binding.kind) {
    case "if":
      return binding.branches.map((branch) => branch.body);
    case "each":
    case "for":
      return [binding.body];
    case "component":
      return binding.children ? [binding.children] : [];
    default:
      return [];
  }
}

function componentNames(template: Template): string[] {
  return template.bindings.flatMap((binding) => [
    ...(binding.kind === "component" ? [binding.name] : []),
    ...childTemplates(binding).flatMap(componentNames),
  ]);
}

function collectBlocks(template: Template, blocks: PathBlock[]): void {
  for (const binding of template.bindings) {
    if (binding.kind === "if") {
      for (const branch of binding.branches) {
        const test = branch.test && pathTest(branch.test.code);
        if (test) blocks.push({ ...test, components: componentNames(branch.body) });
      }
    }
    for (const child of childTemplates(binding)) collectBlocks(child, blocks);
  }
}

/** Each `PATH == "page"` or `PATH.match("pattern")` block, with the component names in it. */
export function pathBlocks(template: Template): PathBlock[] {
  const blocks: PathBlock[] = [];
  collectBlocks(template, blocks);
  return blocks;
}

/** The split imports' specifiers, by name. Empty when lazy is off or prefetch is "none". */
export function splitSpecifiers(
  lazy: LazyOptions | undefined,
  imports: LusiaImport[],
  markup: string,
  script: string,
): Map<string, string> {
  if (!lazy || lazy.prefetch === "none") return new Map();
  const split = namesToSplit(lazy, imports, markup, script);
  return new Map(
    imports.filter((item) => split.has(item.name)).map((item) => [item.name, item.specifier]),
  );
}

/** The module code that starts each PATH block's split chunks on hover or focus. Empty when there is none. */
export function pagePrefetchCode(templates: Template[], specifiers: Map<string, string>): string {
  const lines: string[] = [];
  for (const template of templates) {
    for (const block of pathBlocks(template)) {
      const wanted = [...new Set(block.components)].flatMap((name) => specifiers.get(name) ?? []);
      if (wanted.length === 0) continue;
      const loads = wanted.map(
        (specifier) => `${JSON.stringify(specifier)}: () => import(${JSON.stringify(specifier)})`,
      );
      lines.push(
        `__registerPagePrefetch(${JSON.stringify(block.pattern)}, ${block.exact}, { ${loads.join(", ")} });`,
      );
    }
  }
  if (lines.length === 0) return "";
  return [IMPORT_LINE, ...lines].join("\n");
}
