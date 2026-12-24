import { readFileSync } from "node:fs";
import { dirname } from "node:path";
import { maskSource } from "#integrations/vscode-support/script/text-scan.ts";
import { RENAMED_EXPORTS } from "./renamed-exports.ts";

const DEFAULT_HINT = "Check the name, or see reference/api.ts.";
const MIN_DISTANCE_LIMIT = 2;
const DISTANCE_DIVISOR = 3;
const STAR_EXPORT = /\bexport\s*\*\s*from\b/g;
const QUOTED = /^\s*(["'])([^"'\n]+)\1/;

export function missingExportHint(name: string, exportNames: string[]): string {
  const renamed = RENAMED_EXPORTS.get(name);
  if (renamed !== undefined) return renamed;
  const closest = closestName(name, exportNames);
  return closest === undefined ? DEFAULT_HINT : `Did you mean "${closest}"?`;
}

/** The names a module gives its importers. Returns [] when the module cannot be read. */
export function exportsOf(specifier: string, fromDir: string): string[] {
  const path = resolvePath(specifier, fromDir);
  return path === undefined ? [] : namesOf(path, new Set());
}

/** Names of a module and of the modules it re-exports with `export *`. `default` is not passed on. */
function namesOf(path: string, visited: Set<string>): string[] {
  visited.add(path);
  const source = readSource(path);
  if (source === undefined) return [];
  const names = new Set(new Bun.Transpiler({ loader: "ts" }).scan(source).exports);
  for (const specifier of starSpecifiers(source)) {
    const child = resolvePath(specifier, dirname(path));
    if (child === undefined || visited.has(child)) continue;
    for (const name of namesOf(child, visited)) if (name !== "default") names.add(name);
  }
  return [...names];
}

/** The module names of `export * from "..."`. Comments and strings are left out. */
function starSpecifiers(source: string): string[] {
  const specifiers: string[] = [];
  for (const match of maskSource(source).matchAll(STAR_EXPORT)) {
    const literal = QUOTED.exec(source.slice(match.index + match[0].length));
    if (literal) specifiers.push(literal[2]!);
  }
  return specifiers;
}

function resolvePath(specifier: string, fromDir: string): string | undefined {
  try {
    return Bun.resolveSync(specifier, fromDir);
  } catch {
    return undefined;
  }
}

function readSource(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

function closestName(name: string, candidates: string[]): string | undefined {
  const limit = Math.max(MIN_DISTANCE_LIMIT, Math.floor(name.length / DISTANCE_DIVISOR));
  let best: string | undefined;
  let bestDistance = limit + 1;
  for (const candidate of candidates) {
    const distance = editDistance(name.toLowerCase(), candidate.toLowerCase());
    if (distance < bestDistance) {
      best = candidate;
      bestDistance = distance;
    }
  }
  return best;
}

function editDistance(from: string, to: string): number {
  let previous = Array.from({ length: to.length + 1 }, (_, column) => column);
  for (let row = 1; row <= from.length; row++) {
    const current = [row];
    for (let column = 1; column <= to.length; column++) {
      const cost = from[row - 1] === to[column - 1] ? 0 : 1;
      current[column] = Math.min(
        previous[column]! + 1,
        current[column - 1]! + 1,
        previous[column - 1]! + cost,
      );
    }
    previous = current;
  }
  return previous[to.length]!;
}
