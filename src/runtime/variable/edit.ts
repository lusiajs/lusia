import { runtimeError } from "../errors.ts";

type Values = Record<PropertyKey, unknown>;

/** A copy that is being edited. The proxy the user writes to has this copy as its target. */
interface Draft {
  base: Values;
  copy: Values;
  parent: Draft | null;
  isEdited: boolean;
  /** Written during this edit, so it can hold other drafts. */
  isNew: boolean;
}

/** The value after `change`: an edited copy of an object, or what `change` returns for any other value. */
export function nextValue<T>(value: T, change: (value: T) => unknown): T {
  if (canEdit(value)) return edited(value, change as (value: Values) => unknown) as T;
  if (value instanceof Map || value instanceof Set) {
    const copy = copyCollection(value) as T;
    change(copy);
    return copy;
  }
  const next = change(value) as T;
  if (next === undefined && value instanceof Object) throw runtimeError("L2102");
  return next;
}

/** Runs `change` on a copy of `base`. Only the parts it writes to are new objects in the result. */
function edited(base: Values, change: (value: Values) => unknown): unknown {
  const drafts = new WeakMap<object, Draft>();
  let isOpen = true;

  const draftOf = (value: Values, parent: Draft | null, isNew: boolean): Values => {
    const copy = (Array.isArray(value) ? value.slice() : { ...value }) as Values;
    const draft: Draft = { base: value, copy, parent, isEdited: isNew, isNew };
    const proxy = new Proxy(copy, {
      get: (target, key) => {
        const item = target[key];
        if (!Object.hasOwn(target, key) || drafts.has(item as object)) return item;
        if (canEdit(item))
          return (target[key] = draftOf(item, draft, isNew || item !== value[key]));
        if (item instanceof Map || item instanceof Set) {
          markEdited(draft);
          return (target[key] = copyCollection(item));
        }
        return item;
      },
      set: (target, key, next) => {
        checkOpen(isOpen);
        if (Object.hasOwn(target, key) && Object.is(target[key], next)) return true;
        markEdited(draft);
        return Reflect.set(target, key, next);
      },
      deleteProperty: (target, key) => {
        checkOpen(isOpen);
        markEdited(draft);
        return Reflect.deleteProperty(target, key);
      },
    });
    drafts.set(proxy, draft);
    return proxy;
  };

  const seen = new Set<object>();
  const finished = (value: unknown): unknown => {
    const draft = drafts.get(value as object);
    if (draft && !draft.isEdited) return draft.base;
    const plain = draft ? draft.copy : value;
    if (!canEdit(plain) || seen.has(plain)) return plain;
    seen.add(plain);
    for (const key of Object.keys(plain)) {
      const item = plain[key];
      if (draft && !draft.isNew && item === draft.base[key]) continue;
      const next = finished(item);
      if (next !== item) plain[key] = next;
    }
    return plain;
  };

  const root = draftOf(base, null, false);
  try {
    change(root);
  } finally {
    isOpen = false;
  }
  return finished(root);
}

/** Plain objects and arrays. A class instance, such as a Date or an element, is kept as it is. */
function canEdit(value: unknown): value is Values {
  if (typeof value !== "object" || value === null) return false;
  if (Array.isArray(value)) return true;
  const prototype = Object.getPrototypeOf(value);
  return prototype === null || prototype === Object.prototype;
}

function markEdited(draft: Draft): void {
  for (let one: Draft | null = draft; one && !one.isEdited; one = one.parent) one.isEdited = true;
}

function copyCollection(value: Map<unknown, unknown> | Set<unknown>): object {
  return value instanceof Map ? new Map(value) : new Set(value);
}

function checkOpen(isOpen: boolean): void {
  if (!isOpen) throw runtimeError("L2101");
}
