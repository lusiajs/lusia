const TRANSFORM_PROPERTIES = ["translate", "scale", "rotate", "transform"] as const;

/** The inline transforms an element had when they were cleared. Reused, so a frame allocates nothing. */
export type SavedTransforms = string[];

/** Clears the inline transforms. Returns false when there were none, so nothing needs restoring. */
export function clearTransforms(el: Element, saved: SavedTransforms): boolean {
  if (!isStyled(el)) return false;
  let found = false;
  for (let index = 0; index < TRANSFORM_PROPERTIES.length; index++) {
    const value = el.style.getPropertyValue(TRANSFORM_PROPERTIES[index]!);
    saved[index] = value;
    if (value === "") continue;
    el.style.removeProperty(TRANSFORM_PROPERTIES[index]!);
    found = true;
  }
  return found;
}

export function restoreTransforms(el: Element, saved: SavedTransforms): void {
  if (!isStyled(el)) return;
  for (let index = 0; index < TRANSFORM_PROPERTIES.length; index++) {
    if (saved[index]) el.style.setProperty(TRANSFORM_PROPERTIES[index]!, saved[index]!);
  }
}

/** The box the element has with no inline transform. Clearing and restoring is synchronous, so nothing paints. */
export function restBox(el: Element): DOMRect {
  const saved: SavedTransforms = [];
  if (!clearTransforms(el, saved)) return el.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  restoreTransforms(el, saved);
  return box;
}

function isStyled(el: Element): el is HTMLElement | SVGElement {
  return el instanceof HTMLElement || el instanceof SVGElement;
}
