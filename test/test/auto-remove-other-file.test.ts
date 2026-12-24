import { describe, expect, test } from "bun:test";
import { render, type Page } from "lusiajs/test";
import Counter from "./fixtures/Counter.lusia";

// A second file in the same run: its afterEach must come from the preload too.
describe("automatic cleanup in another file", () => {
  let leftover: Page;
  test("opens a page and leaves it open", async () => {
    leftover = await render(Counter);
    expect(leftover.root.isConnected).toBe(true);
  });

  test("the page from the test before is removed", () => {
    expect(leftover.root.isConnected).toBe(false);
  });
});
