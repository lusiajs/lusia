import { createSizeWatch } from "../../utils/size-watch.ts";

export const layoutSizes = createSizeWatch();

/** The element and its parent: a change in the parent's size can move the element. */
export function observeSize(el: HTMLElement): void {
  layoutSizes.add(el);
  layoutSizes.add(el.parentElement);
}

export function unobserveSize(el: HTMLElement): void {
  layoutSizes.remove(el);
  layoutSizes.remove(el.parentElement);
}
