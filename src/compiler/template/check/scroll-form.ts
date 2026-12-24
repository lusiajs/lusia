import { skipSpace, type Entry } from "./literals.ts";

/** A start or end written in the old form instead of the pair form. `offset` is the key's offset. */
export interface OldScrollForm {
  offset: number;
  key: string;
}

const SCROLL_KEYS = ["start", "end"];
const OLD_VALUE = /-?\d|SCROLL_AT\b|\{/y;

/** The start and end entries of a SCROLL options object that use the old form. */
export function oldScrollForms(source: string, entries: Entry[]): OldScrollForm[] {
  return entries.flatMap((entry) => {
    if (!SCROLL_KEYS.includes(entry.key) || entry.valueOffset === undefined) return [];
    OLD_VALUE.lastIndex = skipSpace(source, entry.valueOffset);
    return OLD_VALUE.test(source) ? [{ offset: entry.keyOffset, key: entry.key }] : [];
  });
}
