import { afterEach, expect, test } from "bun:test";
import {
  onComponentTime,
  timeComponent,
  type ComponentTime,
} from "#runtime/dom/hot/component-time.ts";

afterEach(() => onComponentTime(null));

function wait(ms: number): void {
  const end = performance.now() + ms;
  while (performance.now() < end);
}

test("a component's own time leaves out its children, also when one throws", () => {
  const times: ComponentTime[] = [];
  onComponentTime((time) => times.push(time));
  timeComponent("Page", () => {
    wait(5);
    timeComponent("Row", () => wait(10));
    try {
      timeComponent("Broken", () => {
        wait(10);
        throw new Error("x");
      });
    } catch {}
  });
  expect(times.map(({ file, isRoot }) => [file, isRoot])).toEqual([
    ["Row", false],
    ["Broken", false],
    ["Page", true],
  ]);
  const page = times[2]!;
  expect(page.total).toBeGreaterThanOrEqual(25);
  expect(page.own).toBeLessThan(page.total - 19);
});
