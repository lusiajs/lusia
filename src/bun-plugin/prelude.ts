import type { CompileResult } from "#compiler/index.ts";

/** Puts `prelude` before the compiled code and moves its source map down by the lines added. */
export function withPrelude(result: CompileResult, prelude: string): CompileResult {
  if (prelude === "") return result;
  const map = JSON.parse(result.map) as { mappings: string };
  const addedLines = prelude.split("\n").length - 1;
  map.mappings = ";".repeat(addedLines) + map.mappings;
  return { ...result, code: prelude + result.code, map: JSON.stringify(map) };
}
