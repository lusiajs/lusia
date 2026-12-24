/** Takes an error thrown inside a TRY block. */
export type Guard = (error: unknown) => void;

let current: Guard | null = null;

export function currentGuard(): Guard | null {
  return current;
}

/** Runs `fn` so that everything it creates reports its later errors to `guard`. An error in `fn` itself is thrown. */
export function withGuard<T>(guard: Guard | null, fn: () => T): T {
  const previous = current;
  current = guard;
  try {
    return fn();
  } finally {
    current = previous;
  }
}

/** Like withGuard, and an error in `fn` goes to `guard` too. With no guard it is thrown. */
export function runGuarded(guard: Guard | null, fn: () => void): void {
  try {
    withGuard(guard, fn);
  } catch (error) {
    if (!guard) throw error;
    guard(error);
  }
}
