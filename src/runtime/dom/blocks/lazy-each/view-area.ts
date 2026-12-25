export interface Area {
  top: number;
  bottom: number;
}

const SCROLLS = /auto|scroll|overlay/;

/** The box that scrolls the list: the nearest ancestor with its own scroll, or the page. */
export function scrollBoxOf(el: Element): Element {
  for (let box = el.parentElement; box && box !== document.body; box = box.parentElement) {
    if (SCROLLS.test(getComputedStyle(box).overflowY)) return box;
  }
  return document.scrollingElement ?? document.documentElement;
}

/** The part of the screen that shows the box. */
export function visibleArea(box: Element): Area {
  if (box === document.scrollingElement || box === document.documentElement) {
    return { top: 0, bottom: window.innerHeight };
  }
  const { top, bottom } = box.getBoundingClientRect();
  return { top, bottom };
}
