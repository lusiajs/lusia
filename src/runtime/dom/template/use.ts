import { runtimeError, withWhere } from "../../errors.ts";
import { isServerRender } from "../../ssr/flag.ts";
import { currentGuard, runGuarded } from "../../variable/guard.ts";
import { runAttach, type AttachHook } from "../component/lifecycle.ts";
import type { Cleanup } from "./bindings.ts";

/** `use={fn}` or `use={[fn, other]}`: each function gets the element once it is on the page. */
export function bindUse(el: Element, value: unknown, cleanups: Cleanup[], where?: string): void {
  if (isServerRender()) return;
  const hooks = withWhere(where, () => hooksOf(value));
  const ownCleanups: Cleanup[] = [];
  const guard = currentGuard();
  let removed = false;
  cleanups.push(() => {
    removed = true;
    for (const cleanup of ownCleanups) cleanup();
  });
  // The element is still in a fragment here. The whole render is placed before the next microtask.
  queueMicrotask(() => {
    if (!removed) runGuarded(guard, () => runAttach(hooks, el, ownCleanups));
  });
}

/** Skips null, undefined and false, so `use={[always, wide && other]}` works. */
function hooksOf(value: unknown): AttachHook[] {
  const list = (Array.isArray(value) ? value : [value]).filter(
    (item) => item != null && item !== false,
  );
  for (const item of list) {
    if (typeof item !== "function") throw runtimeError("L2094", { value: typeof item });
  }
  return list;
}
