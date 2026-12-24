import { goTo } from "./location.ts";

function hasModifier(event: MouseEvent): boolean {
  return event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

/** A same-origin link that is not opened in a new tab or downloaded. Clicks and hovers both use it. */
export function isPlainSameOriginLink(link: HTMLAnchorElement): boolean {
  if (link.target || link.hasAttribute("download")) return false;
  return link.origin === location.origin;
}

// Only plain left clicks on a same-origin link. Other clicks keep the browser's own behaviour.
function linkToFollow(event: MouseEvent): HTMLAnchorElement | undefined {
  if (event.defaultPrevented || event.button !== 0 || hasModifier(event)) return undefined;
  if (!(event.target instanceof Element)) return undefined;
  const link = event.target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return undefined;
  if (!isPlainSameOriginLink(link)) return undefined;
  return link;
}

export function followLinks(): void {
  document.addEventListener("click", (event) => {
    const link = linkToFollow(event);
    if (!link) return;
    event.preventDefault();
    goTo(link.href);
  });
}
