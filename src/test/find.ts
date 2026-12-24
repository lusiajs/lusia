import { lusiaError } from "#compiler/errors/create.ts";
import { openRoots } from "./pages.ts";

/** The page's own elements first, then the body outside every other open page. */
export function searchPage(root: Element, selector: string): Element[] {
  const inside = [...root.querySelectorAll(selector)];
  const others = openRoots().filter((other) => other !== root);
  const shared = [...document.body.querySelectorAll(selector)].filter(
    (element) => !root.contains(element) && !others.some((other) => other.contains(element)),
  );
  return [...inside, ...shared];
}

export function findFirst(root: Element, selector: string): Element {
  const [first] = searchPage(root, selector);
  if (first === undefined) throw lusiaError("L2097", { selector });
  return first;
}
