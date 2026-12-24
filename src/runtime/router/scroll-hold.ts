import { alignToTarget } from "./scroll-align.ts";
import { stopOnUserInput } from "./scroll-input.ts";

/** How long the target is kept in place while the page settles. */
export const HOLD_LIMIT_MS = 3000;

/** Keeps the target aligned as the page resizes. Stops on user input, after HOLD_LIMIT_MS, or when the returned function runs. */
export function holdTarget(target: HTMLElement): () => void {
  const controller = new AbortController();
  const observer = new ResizeObserver(() => alignToTarget(target));
  const timer = setTimeout(stop, HOLD_LIMIT_MS);
  observer.observe(document.body);
  stopOnUserInput(controller.signal, stop);
  alignToTarget(target);

  function stop(): void {
    observer.disconnect();
    clearTimeout(timer);
    controller.abort();
  }
  return stop;
}
