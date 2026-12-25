import { KeyScan, type UnknownKey } from "./key-scan.ts";
import type { OldScrollForm } from "./scroll-form.ts";
import type { ScriptRange } from "./script-range.ts";

/** Finds the keys the runtime rejects. A name is followed into the script's `const`. */
export function unknownKeysAt(source: string, start: number, script: ScriptRange): UnknownKey[] {
  return new KeyScan(source, script).value(start, 0);
}

/** Finds the old start and end forms of the SCROLL animate items at `start`. */
export function oldScrollFormsAt(
  source: string,
  start: number,
  script: ScriptRange,
): OldScrollForm[] {
  const scan = new KeyScan(source, script);
  scan.value(start, 0);
  return scan.scrollForms();
}
