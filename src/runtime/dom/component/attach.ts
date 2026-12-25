import type { Component, Instance, Props } from "./component.ts";

export function attach(component: Component, target: Element, props?: Props): Instance {
  const instance = component(target, props);
  // The app is on screen, so the <OPTIONS embed /> component that index.html showed until now can go.
  document.querySelector("[data-lusia-embed]")?.remove();
  return instance;
}
