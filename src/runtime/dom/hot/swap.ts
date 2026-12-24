import { replaceStyle } from "../component/styles.ts";
import type { HotComponent } from "./define.ts";
import { type Definition, type HotInstance, replaceRendering } from "./instance.ts";
import { renderInstance } from "./render.ts";
import { beginSwap, endSwap, type Snapshot, type Restore } from "./session.ts";
import { definitionOf, liveInstances, setDefinition } from "./registry.ts";

// On a render error the old instance stays; instances already swapped keep the new code.
export function swapComponent(component: HotComponent): void {
  const previous = definitionOf(component.id);
  setDefinition(component.id, component.definition);
  try {
    for (const instance of liveInstances(component.id)) {
      if (instance.alive) swapInstance(instance, component.definition);
    }
  } catch (error) {
    if (previous) setDefinition(component.id, previous);
    throw error;
  }
  replaceStyle(component.id, component.definition.css);
}

/** A change to the style only: the markup and script stay as they are. */
export function swapStyle(id: string, css: string): void {
  const previous = definitionOf(id);
  if (previous) setDefinition(id, { ...previous, css });
  replaceStyle(id, css);
}

function swapInstance(instance: HotInstance, definition: Definition): void {
  beginSwap(descendantsOf(instance).sort(inPageOrder).map(snapshot));
  instance.restore = valuesOf(instance);
  try {
    replaceRendering(instance, renderInstance(instance, definition));
  } finally {
    endSwap();
  }
}

function descendantsOf(instance: HotInstance, out: HotInstance[] = []): HotInstance[] {
  for (const child of instance.children) {
    out.push(child);
    descendantsOf(child, out);
  }
  return out;
}

// Later branches are created out of order, so the page order is the one a new render repeats.
function inPageOrder(first: HotInstance, second: HotInstance): number {
  const position = first.start.compareDocumentPosition(second.start);
  return position & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
}

function snapshot(instance: HotInstance): Snapshot {
  return { id: instance.id, keys: instance.keys, values: valuesOf(instance) };
}

function valuesOf(instance: HotInstance): Restore {
  const values: Restore = new Map();
  for (const [name, variable] of instance.variables) values.set(name, variable.peek());
  return values;
}
