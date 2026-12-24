import { parseScriptImports } from "../script/import-declarations.ts";

const LUSIA_PACKAGE = "lusiajs";

export interface LusiaBindings {
  /** Local name to the name it has in lusiajs, such as `on` to `listen`. */
  named: Map<string, string>;
  /** Local names of `import * as name from "lusiajs"`. */
  namespaces: Set<string>;
}

export function lusiaBindings(script: string): LusiaBindings {
  const bindings: LusiaBindings = { named: new Map(), namespaces: new Set() };
  for (const statement of parseScriptImports(script)) {
    if (statement.specifier !== LUSIA_PACKAGE) continue;
    for (const name of statement.names) bindings.named.set(name.local, name.imported);
    if (statement.namespaceName) bindings.namespaces.add(statement.namespaceName);
  }
  return bindings;
}

/** The lusiajs name a local name or dotted name refers to, or undefined when it is not from lusiajs. */
export function lusiaNameOf(name: string, bindings: LusiaBindings): string | undefined {
  const [root, ...rest] = name.split(".");
  if (root === undefined) return undefined;
  if (bindings.namespaces.has(root)) return rest.length > 0 ? rest.join(".") : undefined;
  const imported = bindings.named.get(root);
  return imported === undefined ? undefined : [imported, ...rest].join(".");
}
