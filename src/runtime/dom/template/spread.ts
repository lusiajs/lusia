import { bindListen } from "../../listen/bind-listen.ts";
import { runtimeError } from "../../errors.ts";
import { watch } from "../../variable/graph.ts";
import { unwrap } from "../../variable/reactive.ts";
import { bindEvent, setAttribute, type Cleanup } from "./bindings.ts";
import { styleSetter } from "./style-object.ts";
import { classText, withInheritedClasses } from "./classes.ts";

type Handler = (event: unknown) => void;

const EVENT = /^on:?[a-z]/;
const LISTEN_PREFIX = "on:";
/** These need the compiler, so they only work when written on the tag. */
const TAG_ONLY = /^(?:animate|use|bind-.*)$/;

/** The `class:name` and `style:name` attributes of the tag. They add to what the object gives. */
interface NamedValues {
  classes: Record<string, unknown>;
  styles: Record<string, unknown>;
}

/** Keeps the attributes and `on` events of an element equal to the keys of one object. */
export function bindSpread(
  el: Element,
  read: () => Record<string, unknown>,
  classes: string,
  cleanups: Cleanup[],
  readNamed?: () => NamedValues,
): void {
  const handlers = new Map<string, Handler | undefined>();
  const setStyle = styleSetter(el);
  const setNamedStyles = styleSetter(el);
  let shown: Record<string, unknown> = {};

  const setKey = (name: string, value: unknown): void => {
    if (EVENT.test(name) && (typeof value === "function" || handlers.has(name))) {
      if (!handlers.has(name)) listenOnce(name);
      handlers.set(name, typeof value === "function" ? (value as Handler) : undefined);
    } else if (name === "style") {
      setStyle(value);
    } else if (typeof value !== "function") {
      setAttribute(el, name, name === "class" ? withInheritedClasses(value, classes) : value);
    }
  };

  // One listener per event: it calls the newest handler, so an update does not add another.
  const listenOnce = (name: string): void => {
    const call: Handler = (event) => handlers.get(name)?.(event);
    if (name.startsWith(LISTEN_PREFIX)) {
      bindListen(el, name.slice(LISTEN_PREFIX.length), call, cleanups);
    } else bindEvent(el, name.slice("on".length), call, cleanups);
  };

  cleanups.push(
    watch(() => {
      const next = valuesOf(read());
      const named = readNamed?.();
      if (named) next.class = classText([next.class, named.classes]);
      for (const name in shown) if (!(name in next)) setKey(name, undefined);
      for (const name in next) {
        if (!(name in shown) || next[name] !== shown[name]) setKey(name, next[name]);
      }
      shown = next;
      // Last, because a style text from the object replaces every property.
      if (named) setNamedStyles(named.styles);
    }),
  );
}

/** The class key is always there, so the element keeps its scope classes. */
function valuesOf(source: Record<string, unknown>): Record<string, unknown> {
  const values: Record<string, unknown> = { class: undefined };
  for (const name of Object.keys(source)) {
    if (TAG_ONLY.test(name)) throw runtimeError("L2095", { name });
    values[name] = unwrap(source[name]);
  }
  return values;
}
