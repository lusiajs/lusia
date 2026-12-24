import { createVariable, type Variable } from "./create.ts";

const globals = new Map<string, Variable<unknown>>();

function globalNamed(name: string): Variable<unknown> {
  let found = globals.get(name);
  if (!found) {
    found = createVariable<unknown>(undefined);
    globals.set(name, found);
  }
  return found;
}

export function setGlobal<T>(name: string, value: T): void {
  globalNamed(name).value = value;
}

/** Undefined until the name is set. A read in markup updates when the name is set again. */
export function getGlobal<T = unknown>(name: string): T | undefined {
  return globalNamed(name).value as T | undefined;
}
