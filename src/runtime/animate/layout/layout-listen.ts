import { layoutSizes } from "./layout-sizes.ts";

const LISTEN_OPTIONS = { passive: true, capture: true };
const LAYOUT_ATTRIBUTES = ["class", "hidden"];
let mutations: MutationObserver | undefined;
let paint: ResizeObserver | undefined;

/** `beforePaint` also runs in the frame of a page change, for a change made after that frame's own callbacks. */
export function startListening(onChange: () => void, beforePaint: () => void): void {
  document.addEventListener("scroll", onChange, LISTEN_OPTIONS);
  window.addEventListener("resize", onChange, LISTEN_OPTIONS);
  paint = new ResizeObserver(() => {
    paint?.disconnect();
    beforePaint();
  });
  mutations = new MutationObserver(() => {
    onChange();
    // A new observation always reports once, between the layout and the paint.
    paint?.observe(document.documentElement);
  });
  // Inline styles are not watched: the engine writes them every frame, and each write would read the layout.
  mutations.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: LAYOUT_ATTRIBUTES,
  });
  layoutSizes.start(onChange);
}

export function stopListening(onChange: () => void): void {
  document.removeEventListener("scroll", onChange, LISTEN_OPTIONS);
  window.removeEventListener("resize", onChange, LISTEN_OPTIONS);
  mutations?.disconnect();
  mutations = undefined;
  paint?.disconnect();
  paint = undefined;
  layoutSizes.stop();
}
