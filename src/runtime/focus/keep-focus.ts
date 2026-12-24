import { firstField, focusableIn } from "./focusable.ts";

/** The open areas, newest last. Only the newest one keeps Tab, so a popup can open from a popup. */
const areas: HTMLElement[] = [];

/** Moves focus into `area` and keeps Tab inside it. The returned function stops that and gives focus back. */
export function keepFocus(area: HTMLElement): () => void {
  const before = document.activeElement;
  areas.push(area);
  if (areas.length === 1) document.addEventListener("keydown", keepTabInside, true);
  if (!area.contains(before)) focusFirst(area);

  let stopped = false;
  return () => {
    if (stopped) return;
    stopped = true;
    areas.splice(areas.lastIndexOf(area), 1);
    if (areas.length === 0) document.removeEventListener("keydown", keepTabInside, true);
    if (focusIsFree(area)) (before as HTMLElement | null)?.focus?.({ preventScroll: true });
  };
}

/** False when the user already moved focus to another place on the page. */
function focusIsFree(area: HTMLElement): boolean {
  const active = document.activeElement;
  return active === null || active === document.body || area.contains(active);
}

function focusFirst(area: HTMLElement): void {
  const target = firstField(area);
  if (!target && !area.hasAttribute("tabindex")) area.tabIndex = -1;
  (target ?? area).focus({ preventScroll: true });
}

function keepTabInside(event: KeyboardEvent): void {
  if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey) return;
  const area = areas.at(-1)!;
  const items = focusableIn(area);
  const active = document.activeElement;
  const edge = event.shiftKey ? items[0] : items.at(-1);
  const isInside = area.contains(active) && active !== area;
  if (isInside && active !== edge) return;
  event.preventDefault();
  (event.shiftKey ? items.at(-1) : items[0])?.focus();
}
