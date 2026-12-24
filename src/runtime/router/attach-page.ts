import { attach } from "../dom/component/attach.ts";
import type { Component, Instance, Props } from "../dom/component/component.ts";

/** True while the target holds HTML built on the server. */
export function holdsServerHtml(target: Element): boolean {
  return target.childNodes.length > 0 && document.documentElement.hasAttribute("data-lusia-ssr");
}

/** A page built on the server is in the target. Its replacement is swapped in at once, so the two never show together. */
export function attachPage(component: Component, target: Element, props?: Props): Instance {
  if (!holdsServerHtml(target)) {
    return attach(component, target, props);
  }
  const staging = document.createElement("div");
  const old = new Set<Node>(target.childNodes);
  const instance = attach(component, staging, props);
  // A PORTAL may already have placed nodes in the target, and those stay.
  const added = [...target.childNodes].filter((node) => !old.has(node));
  target.replaceChildren(...staging.childNodes, ...added);
  return { root: target, detach: instance.detach };
}
