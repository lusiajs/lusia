import { attach } from "#runtime/dom/component/attach.ts";
import type { Component, Instance, Props } from "#runtime/dom/component/component.ts";
import { createPage, type Page } from "./page.ts";
import { loadMark } from "#runtime/dom/lazy/loading.ts";
import { settleSince } from "./settle.ts";

/**
 * Attaches the component to a new div at the end of document.body, then waits for the lazy loads it started.
 * A prop can be a plain value or a getter function, as attach() takes.
 */
export async function render(component: Component, props?: Record<string, unknown>): Promise<Page> {
  const root = document.body.appendChild(document.createElement("div"));
  const mark = loadMark();
  let instance: Instance;
  try {
    instance = attach(component, root, getterProps(props));
  } catch (error) {
    root.remove();
    throw error;
  }
  const page = createPage(root, instance);
  await settleSince(mark);
  return page;
}

function getterProps(props: Record<string, unknown> = {}): Props {
  const getters: Props = {};
  for (const [name, value] of Object.entries(props)) {
    getters[name] = typeof value === "function" ? (value as () => unknown) : () => value;
  }
  return getters;
}
