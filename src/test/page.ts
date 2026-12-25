import type { Instance } from "#runtime/dom/component/component.ts";
import { fillField } from "./fill.ts";
import { findFirst, searchPage } from "./find.ts";
import { closePage, openPage, type OpenPage } from "./pages.ts";
import { loadMark } from "#runtime/dom/lazy/loading.ts";
import { settleSince } from "./settle.ts";

export interface Page {
  /** The div the component is attached to. */
  root: HTMLElement;
  /** The text of the page, with runs of whitespace joined and trimmed. Hidden elements count too. */
  text(): string;
  /** The first match. Throws when nothing matches. */
  find<T extends Element = Element>(selector: string): T;
  findAll<T extends Element = Element>(selector: string): T[];
  /** Clicks a selector or an element, then settles. */
  click(target: string | Element): Promise<void>;
  /** Fills a text field, a textarea or a select, then settles. Use click() for a checkbox. */
  type(target: string | Element, value: string): Promise<void>;
  /** Detaches the component, then removes the div. Pages still open are removed after each test. */
  remove(): Promise<void>;
}

export function createPage(root: HTMLElement, instance: Instance): Page {
  let removed = false;
  const open: OpenPage = { root, remove: () => page.remove() };
  const page: Page = {
    root,
    text: () => (root.textContent ?? "").replace(/\s+/g, " ").trim(),
    find: <T extends Element = Element>(selector: string) => findFirst(root, selector) as T,
    findAll: <T extends Element = Element>(selector: string) => searchPage(root, selector) as T[],
    async click(target) {
      const element = resolve(root, target);
      const mark = loadMark();
      (element as HTMLElement).click();
      await settleSince(mark);
    },
    async type(target, value) {
      const element = resolve(root, target);
      const mark = loadMark();
      fillField(element, value);
      await settleSince(mark);
    },
    async remove() {
      if (removed) return;
      removed = true;
      closePage(open);
      await instance.detach();
      root.remove();
    },
  };
  openPage(open);
  return page;
}

function resolve(root: Element, target: string | Element): Element {
  return typeof target === "string" ? findFirst(root, target) : target;
}
