import type { ImportStatement, LusiaImport } from "../parse/imports.ts";
import type { LazyOptions, LazyPrefetch } from "./options.ts";
import { onlyInFlow, usedInScript } from "./uses.ts";

export function importsWithSplits(
  statements: ImportStatement[],
  markup: string,
  script: string,
  lazy: LazyOptions | undefined,
): string {
  if (!lazy) return statements.map((statement) => statement.text).join("\n");
  const imports = statements.flatMap((statement) => (statement.lusia ? [statement.lusia] : []));
  const split = namesToSplit(lazy, imports, markup, script);
  return statements
    .map((statement) => {
      const item = statement.lusia;
      if (!item || !split.has(item.name)) return statement.text;
      const hasLoading = lazy.childOf(item.specifier).loading;
      return splitImportCode(item, hasLoading, lazy.prefetch);
    })
    .join("\n");
}

/** The names of the imports to split, under the mode's rule. `<OPTIONS lazy={false} />` files and self imports are never split. */
export function namesToSplit(
  lazy: LazyOptions,
  imports: LusiaImport[],
  markup: string,
  script: string,
): Set<string> {
  const names = new Set<string>();
  if (lazy.mode === "off") return names;
  for (const item of imports) {
    const child = lazy.childOf(item.specifier);
    // A module cannot load itself lazily: the bundler leaves the self import undefined.
    if (child.nolazy || child.self) continue;
    const flowOnly = onlyInFlow(markup, item.name) && !usedInScript(script, item.name);
    if (lazy.mode === "all" || flowOnly) names.add(item.name);
  }
  return names;
}

/** The code that replaces `import Name from "./Name.lusia"`: a lazy component, with its fallback when the file has one. */
export function splitImportCode(
  item: LusiaImport,
  hasLoading: boolean,
  prefetch: LazyPrefetch,
): string {
  const load = `() => import(${JSON.stringify(item.specifier)})`;
  const mode = JSON.stringify(prefetch);
  if (!hasLoading) return `const ${item.name} = __lazyComponent(${load}, undefined, ${mode});`;
  const fallback = `__${item.name}Fallback`;
  const fallbackImport = `import ${fallback} from ${JSON.stringify(`${item.specifier}?fallback`)};`;
  return `${fallbackImport}\nconst ${item.name} = __lazyComponent(${load}, ${fallback}, ${mode});`;
}
