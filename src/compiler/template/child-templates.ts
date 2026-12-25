import type { Binding, Template } from "./types/template.ts";

/** The templates inside one binding, such as the branches of an IF. */
export function childTemplates(binding: Binding): Template[] {
  switch (binding.kind) {
    case "if":
      return binding.branches.map((branch) => branch.body);
    case "each":
    case "for":
    case "portal":
      return [binding.body];
    case "try":
      return [binding.body, binding.caught];
    case "image":
      return present([binding.loading, binding.fallback]);
    case "component":
      return present([binding.children, ...Object.values(binding.parts ?? {})]);
    case "text":
    case "html":
    case "element":
    case "content":
      return [];
  }
}

function present(templates: (Template | undefined)[]): Template[] {
  return templates.filter((template) => template !== undefined);
}
