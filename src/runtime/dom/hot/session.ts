export type Restore = Map<string, unknown>;

export interface Snapshot {
  id: string;
  /** The keys of the rows around the instance. */
  keys: readonly unknown[];
  values: Restore;
}

let pool: Snapshot[] | null = null;
/** A row over fresh objects has new keys after a swap. Each new object stands for one old row. */
const twins = new Map<unknown, unknown>();

/** True while a hot swap renders. Attach animations are skipped then. */
export function isSwapping(): boolean {
  return pool !== null;
}

/** `descendants` are the old child instances, in page order. */
export function beginSwap(descendants: Snapshot[]): void {
  pool = descendants;
}

export function endSwap(): void {
  pool = null;
  twins.clear();
}

/** The values of the old instance with this id in the same row. Each is handed out once. */
export function takeRestore(id: string, keys: readonly unknown[]): Restore | null {
  if (!pool) return null;
  const known = pool.findIndex((old) => old.id === id && sameKeys(old.keys, keys));
  if (known !== -1) return takeAt(pool, known);
  // Rows are created from the last to the first, so the last free old row is the twin.
  const twin = pool.findLast((old) => old.id === id && couldBeTwin(old.keys, keys));
  if (!twin) return null;
  rememberTwins(twin.keys, keys);
  return takeAt(
    pool,
    pool.findIndex((old) => old.id === id && sameKeys(old.keys, keys)),
  );
}

function takeAt(from: Snapshot[], index: number): Restore {
  return from.splice(index, 1)[0]!.values;
}

function rememberTwins(old: readonly unknown[], keys: readonly unknown[]): void {
  keys.forEach((key, depth) => {
    if (isObject(key)) twins.set(key, old[depth]);
  });
}

function sameKeys(old: readonly unknown[], keys: readonly unknown[]): boolean {
  return (
    old.length === keys.length &&
    keys.every((key, depth) => Object.is(old[depth], twins.has(key) ? twins.get(key) : key))
  );
}

function couldBeTwin(old: readonly unknown[], keys: readonly unknown[]): boolean {
  return (
    old.length === keys.length &&
    keys.every((key, depth) => {
      if (!isObject(key)) return Object.is(old[depth], key);
      if (twins.has(key)) return Object.is(old[depth], twins.get(key));
      return isObject(old[depth]) && !isClaimed(old[depth]);
    })
  );
}

function isClaimed(oldKey: unknown): boolean {
  return [...twins.values()].includes(oldKey);
}

function isObject(value: unknown): boolean {
  return typeof value === "object" && value !== null;
}
