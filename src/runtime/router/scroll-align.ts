/** Puts the target at the top of the view, below a fixed or sticky header that covers the top edge. */
export function alignToTarget(target: HTMLElement): void {
  target.scrollIntoView({ block: "start", behavior: "instant" });
  if (hasCssOffset(target)) return;
  const header = coveringHeaderBottom();
  if (header > 0) window.scrollBy({ top: -header, behavior: "instant" });
}

// scrollIntoView already honours scroll-margin-top and scroll-padding-top, so a set value is trusted.
function hasCssOffset(target: HTMLElement): boolean {
  const margin = parseFloat(getComputedStyle(target).scrollMarginTop);
  const padding = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  return margin > 0 || padding > 0;
}

// Reads the bottom edge of the fixed or sticky element that sits on the top edge, middle of the view.
function coveringHeaderBottom(): number {
  let bottom = 0;
  for (const element of document.elementsFromPoint(window.innerWidth / 2, 0)) {
    const { position } = getComputedStyle(element);
    if (position === "fixed" || position === "sticky") {
      bottom = Math.max(bottom, element.getBoundingClientRect().bottom);
    }
  }
  return bottom;
}
