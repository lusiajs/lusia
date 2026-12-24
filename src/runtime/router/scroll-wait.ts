import { stopOnUserInput } from "./scroll-input.ts";

/** How long a hash waits for a lazy element to mount before the page stops waiting. */
export const WAIT_LIMIT_MS = 10_000;

/** Calls `found` once an element with `id` mounts. Stops on user input, after WAIT_LIMIT_MS, or when the returned function runs. */
export function waitForTarget(id: string, found: (target: HTMLElement) => void): () => void {
  const controller = new AbortController();
  const observer = new MutationObserver(() => {
    const target = document.getElementById(id);
    if (!target) return;
    stop();
    found(target);
  });
  const timer = setTimeout(stop, WAIT_LIMIT_MS);
  observer.observe(document.body, { childList: true, subtree: true });
  stopOnUserInput(controller.signal, stop);

  function stop(): void {
    observer.disconnect();
    clearTimeout(timer);
    controller.abort();
  }
  return stop;
}
