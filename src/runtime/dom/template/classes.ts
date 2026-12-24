import { unwrap } from "../../variable/reactive.ts";
import { TREE_CLASS_PATTERN } from "../../markers.ts";

/** Two space-separated class lists in one, skipping an empty list. */
export function joinClasses(first: string, second: string): string {
  if (first === "") return second;
  if (second === "") return first;
  return `${first} ${second}`;
}

/** A dynamic class value with the inherited tree classes added. Without inherited classes it is returned as is. */
export function withInheritedClasses(value: unknown, inherited: string): unknown {
  if (typeof value !== "object" && inherited === "") return value;
  return joinClasses(classText(value), inherited);
}

/** The classes of a text, a list, or an object that keeps each key whose value is true. */
export function classText(value: unknown): string {
  const plain = unwrap(value);
  if (plain == null || typeof plain === "boolean") return "";
  if (Array.isArray(plain)) return plain.map(classText).filter(Boolean).join(" ");
  if (typeof plain !== "object") return String(plain);
  const values = plain as Record<string, unknown>;
  return Object.keys(values)
    .filter((name) => unwrap(values[name]))
    .join(" ");
}

/** The tree classes an element carries. A component mounted into it inherits them. */
export function treeClassesOf(target: Node): string {
  if (target.nodeType !== Node.ELEMENT_NODE) return "";
  return [...(target as Element).classList]
    .filter((name) => TREE_CLASS_PATTERN.test(name))
    .join(" ");
}

/** Adds each class to every element under `root`. */
export function addClasses(root: DocumentFragment, classes: string): void {
  if (classes === "") return;
  const names = classes.split(" ");
  for (const el of root.querySelectorAll("*")) el.classList.add(...names);
}
