import { describe, expect, test } from "bun:test";
import { render, settle, type Page } from "lusiajs/test";
import Counter from "./fixtures/Counter.lusia";

describe("render", () => {
  test("attaches to a new div at the end of document.body", async () => {
    const page = await render(Counter);
    expect(page.root.parentElement).toBe(document.body);
    expect(page.root.querySelector(".count")).not.toBeNull();
  });

  test("text() joins runs of whitespace and trims", async () => {
    const page = await render(Counter);
    expect(page.text()).toBe("Count 0 Add");
  });

  test("passes plain props and getter props", async () => {
    const plain = await render(Counter, { start: 5 });
    expect(plain.text()).toBe("Count 5 Add");
    const getter = await render(Counter, { start: () => 7 });
    expect(getter.text()).toBe("Count 7 Add");
  });

  test("find() returns the first match and throws when none matches", async () => {
    const page: Page = await render(Counter);
    expect(page.find(".count").textContent).toBe("Count 0");
    expect(() => page.find("button.save")).toThrow('No element matches "button.save"');
  });

  test("findAll() returns every match in document order", async () => {
    const page = await render(Counter);
    expect(page.findAll("p, button").map((element) => element.tagName)).toEqual(["P", "BUTTON"]);
    expect(page.findAll(".nothing")).toEqual([]);
  });

  test("settle() resolves when nothing is loading", async () => {
    await expect(settle()).resolves.toBeUndefined();
  });
});
