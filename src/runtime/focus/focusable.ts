const FOCUSABLE = [
  "a[href]",
  "button",
  "input",
  "select",
  "textarea",
  "summary",
  "iframe",
  "audio[controls]",
  "video[controls]",
  "[contenteditable]",
  "[tabindex]",
].join(",");

/** The elements in `area` that Tab can reach, in page order. */
export function focusableIn(area: HTMLElement): HTMLElement[] {
  return [...area.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(canTabTo);
}

/** The `autofocus` element, or the first field to type in, or the first element Tab can reach. */
export function firstField(area: HTMLElement): HTMLElement | undefined {
  const items = focusableIn(area);
  return (
    items.find((item) => item.hasAttribute("autofocus")) ??
    items.find((item) => item.matches("input,select,textarea")) ??
    items[0]
  );
}

function canTabTo(item: HTMLElement): boolean {
  if (item.tabIndex < 0 || item.matches(":disabled,[type=hidden],[contenteditable=false]")) {
    return false;
  }
  if (item.closest("[inert]")) return false;
  return item.checkVisibility?.({ visibilityProperty: true }) ?? true;
}
