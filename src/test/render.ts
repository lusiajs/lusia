import { attach } from "#runtime/dom/component/attach.ts";
import type { Component, Instance, Props } from "#runtime/dom/component/component.ts";
import { unwrap } from "#runtime/variable/reactive.ts";
import { createPage, type Page } from "./page.ts";
import { loadMark } from "#runtime/dom/lazy/loading.ts";
import { settleSince } from "./settle.ts";

/**
 * Attaches the component to a new div at the end of document.body, then waits for the lazy loads it started.
 * A prop is a plain value, or a variable that the test can update later.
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
  return Object.fromEntries(
    Object.entries(props).map(([name, value]) => [name, () => unwrap(value)]),
  );
}
