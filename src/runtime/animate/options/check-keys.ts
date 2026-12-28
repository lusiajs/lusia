import { runtimeError } from "../../errors.ts";
import { keyList, SPELLING_HINT, unknownKeyValues } from "./keys.ts";

/** Throws unless options is an object whose keys are all in allowed. Returns it typed as T. */
export function checkKeys<T extends object>(options: unknown, allowed: readonly string[]): T {
  if (typeof options !== "object" || options === null) {
    throw runtimeError("L2011", { keys: keyList(allowed), value: String(options) });
  }
  for (const key of Object.keys(options)) {
    if (!allowed.includes(key)) {
      const values = unknownKeyValues(key, allowed, SPELLING_HINT);
      throw runtimeError("L2012", values, key);
    }
  }
  return options as T;
}
