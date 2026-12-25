import { describe, expect, test } from "bun:test";
import { variable } from "lusiajs";
import { bindEach } from "#runtime/dom/blocks/each.ts";
import type { Cleanup } from "#runtime/dom/template/bindings.ts";

function mountList(start: string[], failOn?: { key: string }) {
  const parent = document.createElement("ul");
  const marker = document.createComment("");
  parent.append(marker);
  const items = variable(start);
  const cleanups: Cleanup[] = [];
  bindEach(
    marker,
    {
      read: () => items.value,
      indexed: false,
      render: (item) => {
        if (failOn && item.peek() === failOn.key) throw new Error("render failed");
        const fragment = document.createDocumentFragment();
        const row = document.createElement("li");
        row.textContent = String(item.peek());
        fragment.append(row);
        return fragment;
      },
    },
    cleanups,
    [],
  );
  return { parent, items, texts: () => [...parent.children].map((row) => row.textContent) };
}

function countMoves(parent: Node, run: () => void): number {
  const insertBefore = parent.insertBefore.bind(parent);
  let moved = 0;
  parent.insertBefore = ((node: Node, anchor: Node | null) => {
    if (node instanceof HTMLElement) moved++;
    return insertBefore(node, anchor);
  }) as typeof parent.insertBefore;
  run();
  parent.insertBefore = insertBefore;
  return moved;
}

const names = Array.from({ length: 100 }, (_, index) => `row${index}`);

describe("EACH moves only the rows that are out of order", () => {
  test("swapping two rows moves two rows", () => {
    const { parent, items, texts } = mountList(names);
    const next = [...names];
    [next[1], next[98]] = [next[98]!, next[1]!];
    expect(countMoves(parent, () => (items.value = next))).toBe(2);
    expect(texts()).toEqual(next);
  });

  test("random orders with added and removed rows always give the right list", () => {
    let seed = 7;
    const random = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;
    const { items, texts } = mountList([]);
    for (let round = 0; round < 200; round++) {
      const next = names.slice(0, 20).filter(() => random() > 0.3);
      next.sort(() => random() - 0.5);
      items.value = next;
      expect(texts()).toEqual(next);
    }
  });

  test("a render that throws half way does not mix up the next update", () => {
    const failOn = { key: "x" };
    const { items, texts } = mountList(["a", "b", "c", "d"], failOn);
    expect(() => (items.value = ["d", "x", "b", "a", "c"])).toThrow("render failed");
    items.value = ["c", "a", "d", "b"];
    expect(texts()).toEqual(["c", "a", "d", "b"]);
  });
});
