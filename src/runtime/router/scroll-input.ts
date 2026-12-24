// Real reader input. Scroll events are left out: the page's own scrolls also fire them.
export const USER_INPUT = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

/** Calls `stop` on the first user input, until `signal` aborts. */
export function stopOnUserInput(signal: AbortSignal, stop: () => void): void {
  for (const type of USER_INPUT) {
    window.addEventListener(type, stop, { once: true, passive: true, signal });
  }
}
