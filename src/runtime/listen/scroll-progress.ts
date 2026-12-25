import { runtimeError } from "../errors.ts";
import { createSizeWatch } from "../utils/size-watch.ts";

/** Options from when EVENT.SCROLL followed one element through the screen, as animate does. */
const ANIMATE_OPTIONS = ["start", "end", "follow", "part"];

/** Calls `fn` with how far the page or a box is scrolled: once at the start, then on each update. */
export function watchScrollProgress(
  target: EventTarget,
  fn: (progress: number) => void,
  options: object,
): () => void {
  const option = ANIMATE_OPTIONS.find((name) => name in options);
  if (option) throw runtimeError("L2103", { option });
  const isPage = !(target instanceof Element) || target === document.documentElement;
  const box = isPage ? document.documentElement : target;
  const source = isPage ? window : box;
  const sizes = createSizeWatch();
  let last = NaN;
  let frame = 0;

  const measure = (): void => {
    frame = 0;
    const progress = progressOf(box);
    if (progress === last || !box.isConnected) return;
    last = progress;
    fn(progress);
  };
  const schedule = (): void => {
    frame ||= requestAnimationFrame(measure);
  };

  source.addEventListener("scroll", schedule, { passive: true });
  window.addEventListener("resize", schedule);
  // The content sets how far a box can scroll, so its children are watched too.
  for (const el of [box, isPage ? document.body : null, ...box.children]) sizes.add(el);
  sizes.start(schedule);
  schedule();
  return () => {
    cancelAnimationFrame(frame);
    source.removeEventListener("scroll", schedule);
    window.removeEventListener("resize", schedule);
    sizes.stop();
  };
}

/** 0 at the top and 1 at the bottom. A box with nothing to scroll is at 0. */
function progressOf({ scrollTop, scrollHeight, clientHeight }: Element): number {
  const distance = scrollHeight - clientHeight;
  return distance <= 0 ? 0 : Math.min(1, Math.max(0, scrollTop / distance));
}
