/** One ResizeObserver for many elements. An element that is added twice is watched once, until both are removed. */
export interface SizeWatch {
  start(onResize: () => void): void;
  stop(): void;
  add(el: Element | null): void;
  remove(el: Element | null): void;
}

export function createSizeWatch(): SizeWatch {
  const counts = new Map<Element, number>();
  let observer: ResizeObserver | undefined;
  return {
    start(onResize) {
      observer = new ResizeObserver(onResize);
      for (const el of counts.keys()) observer.observe(el);
    },
    stop() {
      observer?.disconnect();
      observer = undefined;
      counts.clear();
    },
    add(el) {
      if (el === null) return;
      const count = counts.get(el) ?? 0;
      counts.set(el, count + 1);
      if (count === 0) observer?.observe(el);
    },
    remove(el) {
      if (el === null) return;
      const count = (counts.get(el) ?? 0) - 1;
      if (count > 0) {
        counts.set(el, count);
        return;
      }
      counts.delete(el);
      observer?.unobserve(el);
    },
  };
}
