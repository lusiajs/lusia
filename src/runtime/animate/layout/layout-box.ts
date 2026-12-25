import type { LayoutMode } from "../modes/layout-mode.ts";

/** A box in viewport pixels. Reused in place, so the frame loop allocates nothing. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface Slide {
  x: number;
  y: number;
}

/** The padding and border around the content, so a written size lands on the measured box. */
export interface Edges {
  /** Along the inline axis, for `width`. */
  x: number;
  /** Along the block axis, for `height`. */
  y: number;
  /** True when `width` and `height` include them. */
  borderBox: boolean;
}

export function newBox(): Box {
  return { left: 0, top: 0, width: 0, height: 0 };
}

export function newSlide(): Slide {
  return { x: 0, y: 0 };
}

export function copyBox(to: Box, from: Box): void {
  to.left = from.left;
  to.top = from.top;
  to.width = from.width;
  to.height = from.height;
}

// A mode that does not follow place or size jumps to the target there.
export function followMode(visual: Box, to: Box, mode: LayoutMode): void {
  if (!mode.place) {
    visual.left = to.left;
    visual.top = to.top;
  }
  if (!mode.size) {
    visual.width = to.width;
    visual.height = to.height;
  }
}

export function slideFor(visual: Box, to: Box, out: Slide): void {
  out.x = visual.left - to.left;
  out.y = visual.top - to.top;
}

export function layoutPlace(rect: Box, slide: Slide, out: Box): void {
  out.left = rect.left - slide.x;
  out.top = rect.top - slide.y;
}

export function readEdges(el: HTMLElement, out: Edges): void {
  const style = getComputedStyle(el);
  out.borderBox = style.boxSizing === "border-box";
  out.x =
    px(style.paddingLeft) +
    px(style.paddingRight) +
    px(style.borderLeftWidth) +
    px(style.borderRightWidth);
  out.y =
    px(style.paddingTop) +
    px(style.paddingBottom) +
    px(style.borderTopWidth) +
    px(style.borderBottomWidth);
}

// A content-box width leaves out the padding and border.
export function cssWidth(edges: Edges, width: number): number {
  return edges.borderBox ? width : Math.max(0, width - edges.x);
}

// A content-box height leaves out the padding and border.
export function cssHeight(edges: Edges, height: number): number {
  return edges.borderBox ? height : Math.max(0, height - edges.y);
}

function px(text: string): number {
  const value = parseFloat(text);
  return Number.isNaN(value) ? 0 : value;
}
