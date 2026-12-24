import { listItems, objectEntries, type Entry } from "./literals.ts";
import type { ScriptRange } from "./script-range.ts";

const LISTEN_CALL = /(?<![\w$.])listen\s*\(/g;
const SCROLL_EVENT = "EVENT.SCROLL";
const EVENT_ARGUMENT = 1;
const OPTIONS_ARGUMENT = 3;
const REMOVED_OPTIONS = new Set(["start", "end", "follow", "part"]);

/** The options that `listen(target, EVENT.SCROLL, fn, { ... })` calls in the script no longer take. */
export function removedScrollOptions(source: string, script: ScriptRange): Entry[] {
  const text = source.slice(script.from, script.to);
  return [...text.matchAll(LISTEN_CALL)].flatMap((match) => {
    const open = script.from + match.index + match[0].length - 1;
    return optionEntries(source, open).filter(({ key }) => REMOVED_OPTIONS.has(key));
  });
}

function optionEntries(source: string, open: number): Entry[] {
  const args = listItems(source, open);
  const event = args[EVENT_ARGUMENT];
  const options = args[OPTIONS_ARGUMENT];
  if (event === undefined || options === undefined) return [];
  if (source.slice(event.from, event.to) !== SCROLL_EVENT) return [];
  if (source.charAt(options.from) !== "{") return [];
  return objectEntries(source, options.from);
}
