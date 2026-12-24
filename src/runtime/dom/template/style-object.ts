import { unwrap } from "../../variable/reactive.ts";
import { watch } from "../../variable/graph.ts";
import { cssName } from "../../utils/css-name.ts";
import { setAttribute, type Cleanup } from "./bindings.ts";

/** Keeps `style={value}` in sync. A text sets the whole attribute, an object only its own properties. */
export function bindStyle(el: Element, read: () => unknown, cleanups: Cleanup[]): void {
  const setStyle = styleSetter(el);
  cleanups.push(watch(() => setStyle(read())));
}

/** Remembers the properties the last object set, so the ones that are gone are removed. */
export function styleSetter(el: Element): (value: unknown) => void {
  let shown = new Set<string>();
  let isText = false;
  return (value) => {
    const isObject = value !== null && typeof value === "object";
    if (isText && (isObject || value == null)) setAttribute(el, "style", null);
    isText = !isObject && value != null;
    if (!isText) return setProperties((value ?? {}) as Record<string, unknown>);
    setAttribute(el, "style", value);
    shown = new Set();
  };

  function setProperties(values: Record<string, unknown>): void {
    const { style } = el as HTMLElement;
    const next = new Set<string>();
    for (const key of Object.keys(values)) {
      const value = unwrap(values[key]);
      if (value == null || value === false) continue;
      const name = cssName(key);
      next.add(name);
      style.setProperty(name, String(value));
    }
    for (const name of shown) if (!next.has(name)) style.removeProperty(name);
    shown = next;
  }
}
