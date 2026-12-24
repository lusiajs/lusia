import { decodePart } from "./pattern.ts";
import { USER_INPUT } from "./scroll-input.ts";
import { holdTarget } from "./scroll-hold.ts";
import { waitForTarget } from "./scroll-wait.ts";

let stopCurrent: (() => void) | undefined;
// Set by a popstate: the browser restores the scroll position, so the hash must not move it.
let traversing = false;

/** Notes back and forward moves. Called by startRoutes, so an app without routes has no listeners. */
export function watchTraversal(): void {
  window.addEventListener("popstate", () => (traversing = true), { capture: true });
  for (const type of USER_INPUT) {
    window.addEventListener(type, () => (traversing = false), { capture: true, passive: true });
  }
}

/** Stops the wait or hold left by the last hash scroll. */
export function cancelHashScroll(): void {
  stopCurrent?.();
  stopCurrent = undefined;
}

/** Scrolls to the element named by the hash. A missing element waits for lazy content to mount. With no hash, goes to the top. */
export function scrollToHash(): void {
  cancelHashScroll();
  if (traversing) {
    traversing = false;
    return;
  }
  const id = decodePart(location.hash.slice(1));
  const target = id === "" ? null : document.getElementById(id);
  if (target) {
    stopCurrent = holdTarget(target);
    return;
  }
  window.scrollTo(0, 0);
  if (id !== "") {
    stopCurrent = waitForTarget(id, (found) => (stopCurrent = holdTarget(found)));
  }
}
