import { listItems, objectEntries } from "./literals.ts";
import { oldScrollForms, type OldScrollForm } from "./scroll-form.ts";
import type { ScriptRange } from "./script-range.ts";

const LISTEN_CALL = /(?<![\w$.])listen\s*\(/g;
const SCROLL_EVENT = "EVENT.SCROLL";
const EVENT_ARGUMENT = 1;
const OPTIONS_ARGUMENT = 3;

/** The old start and end forms in `listen(target, EVENT.SCROLL, fn, { ... })` calls in the script. */
export function oldScrollFormsInListen(source: string, script: ScriptRange): OldScrollForm[] {
  const text = source.slice(script.from, script.to);
  return [...text.matchAll(LISTEN_CALL)].flatMap((match) => {
    const open = script.from + match.index + match[0].length - 1;
    return listenScrollForms(source, open);
  });
}

function listenScrollForms(source: string, open: number): OldScrollForm[] {
  const args = listItems(source, open);
  const event = args[EVENT_ARGUMENT];
  const options = args[OPTIONS_ARGUMENT];
  if (event === undefined || options === undefined) return [];
  if (source.slice(event.from, event.to) !== SCROLL_EVENT) return [];
  if (source.charAt(options.from) !== "{") return [];
  return oldScrollForms(source, objectEntries(source, options.from));
}
