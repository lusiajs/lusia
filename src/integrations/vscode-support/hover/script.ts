import { findEnum, findScriptApi } from "../api-lookup.ts";
import type { ApiEntry } from "#reference/api.ts";
import type { HoverResult } from "../hover.ts";
import { importedSymbolAt, type SymbolLookup } from "../script/imported-symbols.ts";
import { scriptSource } from "#language/parse/sections.ts";
import { dottedNameAt, wordAt } from "#language/parse/word.ts";
import { lusiaBindings, lusiaNameOf, type LusiaBindings } from "./lusia-bindings.ts";

const WORD_CHAR = /[\w$]/;

export function scriptHover(
  text: string,
  offset: number,
  symbolsOf?: SymbolLookup,
): HoverResult | undefined {
  const script = scriptSource(text);
  const bindings = lusiaBindings(script);
  const dotted = dottedNameAt(text, offset);
  if (dotted?.name.includes(".")) {
    const dottedHover = lusiaDottedHover(dotted, bindings);
    if (dottedHover) return dottedHover;
  }
  const word = wordAt(text, offset);
  if (word === "" || isMemberName(text, offset)) return undefined;
  const entry = lusiaWordEntry(word, bindings);
  if (entry) return { kind: "api", entry };
  if (!symbolsOf) return undefined;
  const imported = importedSymbolAt(script, word, symbolsOf);
  return imported ? { kind: "symbol", symbol: imported.symbol, local: imported.local } : undefined;
}

function lusiaDottedHover(
  dotted: { name: string; start: number; end: number },
  bindings: LusiaBindings,
): HoverResult | undefined {
  const name = lusiaNameOf(dotted.name, bindings);
  if (name === undefined) return undefined;
  const root = name.split(".")[0] ?? "";
  const entry = findScriptApi(name) ?? findEnum(root);
  return entry ? withRange({ kind: "api", entry }, dotted.start, dotted.end) : undefined;
}

function lusiaWordEntry(word: string, bindings: LusiaBindings): ApiEntry | undefined {
  const name = lusiaNameOf(word, bindings);
  return name === undefined ? undefined : findScriptApi(name);
}

/** True when the word under the cursor follows a dot, so it is a member of another value. */
function isMemberName(text: string, offset: number): boolean {
  let start = offset;
  while (start > 0 && WORD_CHAR.test(text.charAt(start - 1))) start--;
  return text.charAt(start - 1) === "." && text.charAt(start - 2) !== ".";
}

function withRange(result: HoverResult, start: number, end: number): HoverResult {
  return { ...result, range: { start, end } };
}
