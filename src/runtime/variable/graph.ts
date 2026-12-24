import { currentGuard, runGuarded } from "./guard.ts";

export interface Source {
  observers: Set<Observer>;
}

export interface Observer {
  sources: Set<Source>;
  /** Called synchronously when a source changes; must not read variables or computed variables. */
  markDirty(): void;
}

let current: Observer | null = null;
let batchDepth = 0;
const queuedWatchers = new Set<() => void>();

export function track(source: Source): void {
  if (!current) return;
  source.observers.add(current);
  current.sources.add(source);
}

export function clearSources(observer: Observer): void {
  for (const source of observer.sources) source.observers.delete(observer);
  observer.sources.clear();
}

export function withObserver<T>(observer: Observer | null, fn: () => T): T {
  const previous = current;
  current = observer;
  try {
    return fn();
  } finally {
    current = previous;
  }
}

export function queueWatcher(run: () => void): void {
  queuedWatchers.add(run);
}

function runQueuedWatchers(): void {
  for (const run of queuedWatchers) {
    queuedWatchers.delete(run);
    run();
  }
}

// Phase 1 marks the whole graph dirty; phase 2 runs watchers, so no one sees a half-updated graph.
export function propagate(source: Source): void {
  for (const observer of source.observers) observer.markDirty();
  if (batchDepth === 0) runQueuedWatchers();
}

export function batch<T>(fn: () => T): T {
  batchDepth++;
  try {
    return fn();
  } finally {
    batchDepth--;
    if (batchDepth === 0) runQueuedWatchers();
  }
}

export function untrack<T>(fn: () => T): T {
  return withObserver(null, fn);
}

/** An error in a later run goes to the TRY block the watch was made in. The first run throws to its caller. */
export function watch(fn: () => void): () => void {
  let stopped = false;
  const guard = currentGuard();
  const read = (): void => {
    clearSources(observer);
    withObserver(observer, fn);
  };
  const run = (): void => {
    if (stopped) return;
    if (guard) runGuarded(guard, read);
    else read();
  };
  const observer: Observer = {
    sources: new Set(),
    markDirty: () => queuedWatchers.add(run),
  };
  const stop = (): void => {
    stopped = true;
    queuedWatchers.delete(run);
    clearSources(observer);
  };
  try {
    read();
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}
