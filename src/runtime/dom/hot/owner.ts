import type { HotInstance } from "./instance.ts";

/** Where a component is created: the instance that renders it, and the keys of the rows around it. */
export interface Place {
  readonly instance: HotInstance | null;
  readonly keys: readonly unknown[];
}

const NO_PLACE: Place = { instance: null, keys: [] };

let current: Place = NO_PLACE;

export function currentPlace(): Place {
  return current;
}

export function inPlace<T>(place: Place, fn: () => T): T {
  const previous = current;
  current = place;
  try {
    return fn();
  } finally {
    current = previous;
  }
}

/** Blocks and lazy children render again later, so they keep the place they were made in. */
export function keepPlace<A extends unknown[], R>(render: (...args: A) => R): (...args: A) => R {
  const place = current;
  if (place.instance === null) return render;
  return (...args) => inPlace(place, () => render(...args));
}

/** Runs `render` for one row, so a hot swap can find the same row again. */
export function inRow<T>(key: unknown, render: () => T): T {
  if (current.instance === null) return render();
  return inPlace({ instance: current.instance, keys: [...current.keys, key] }, render);
}
