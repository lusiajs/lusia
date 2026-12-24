import { currentComponentCleanups } from "../dom/component/component.ts";
import { nextValue } from "./edit.ts";
import { batch, propagate, queueWatcher, track, untrack, type Source } from "./graph.ts";
import { REACTIVE } from "./reactive.ts";
import { runsAtStart } from "./update.ts";

export interface UpdateOptions {
  /** Run once right away, with `before` undefined. Default true. */
  onInit?: boolean;
}

export interface Variable<T> {
  value: T;
  get(): T;
  set(next: T): void;
  peek(): T;
  /** Edits an object or a list in place: `user.update((user) => { user.name = "Ada"; })`. For any other value, returns the next one. */
  update(change: (value: T) => unknown): void;
  onUpdate(fn: (now: T, before: T | undefined) => void, options?: UpdateOptions): () => void;
  readonly [REACTIVE]: true;
}

type Listener<T> = (now: T, before: T | undefined) => void;

export function createVariable<T>(initial: T): Variable<T> {
  let value = initial;
  const source: Source = { observers: new Set() };
  const listeners = new Set<Listener<T>>();

  function read(): T {
    track(source);
    return value;
  }

  function write(next: T): void {
    if (Object.is(next, value)) return;
    const before = value;
    value = next;
    batch(() => {
      propagate(source);
      for (const listener of listeners) queueWatcher(() => notify(listener, next, before));
    });
  }

  function update(change: (value: T) => unknown): void {
    write(nextValue(value, change));
  }

  function notify(listener: Listener<T>, next: T, before: T): void {
    if (listeners.has(listener)) batch(() => untrack(() => listener(next, before)));
  }

  function listen(fn: Listener<T>, options?: UpdateOptions): () => void {
    const listener: Listener<T> = (now, before) => fn(now, before);
    if (runsAtStart(options)) batch(() => untrack(() => fn(value, undefined)));
    listeners.add(listener);
    const stop = (): void => {
      listeners.delete(listener);
    };
    currentComponentCleanups()?.push(stop);
    return stop;
  }

  return {
    get value() {
      return read();
    },
    set value(next: T) {
      write(next);
    },
    get: read,
    set: write,
    peek: () => value,
    update,
    onUpdate: listen,
    [REACTIVE]: true,
  };
}
