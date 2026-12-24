import { describe, expect, test } from "bun:test";
import { render, type Page } from "lusiajs/test";
import Counter from "./fixtures/Counter.lusia";
import Detaching from "./fixtures/Detaching.lusia";
import { detached } from "./fixtures/detached-log.ts";

describe("remove and automatic cleanup", () => {
  test("remove() detaches the component and removes the div", async () => {
    const page = await render(Counter);
    await page.remove();
    expect(page.root.isConnected).toBe(false);
    expect(page.root.childNodes.length).toBe(0);
  });

  test("onDetach runs on remove()", async () => {
    detached.length = 0;
    const page = await render(Detaching, { label: "Ada" });
    expect(detached).toEqual([]);
    await page.remove();
    expect(detached).toEqual(["Ada"]);
  });

  test("a second remove() does nothing", async () => {
    detached.length = 0;
    const page = await render(Detaching, { label: "Once" });
    await page.remove();
    await page.remove();
    expect(detached).toEqual(["Once"]);
  });

  let leftover: Page;
  test("a page opened in one test", async () => {
    detached.length = 0;
    leftover = await render(Detaching, { label: "Left" });
    expect(leftover.root.isConnected).toBe(true);
  });

  test("the page of the test before is removed, and its onDetach ran", () => {
    expect(leftover.root.isConnected).toBe(false);
    expect(detached).toEqual(["Left"]);
  });
});
