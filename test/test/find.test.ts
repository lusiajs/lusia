import { describe, expect, test } from "bun:test";
import { render } from "lusiajs/test";
import Counter from "./fixtures/Counter.lusia";
import Form from "./fixtures/Form.lusia";
import Portal from "./fixtures/Portal.lusia";

describe("find across the page and the body", () => {
  test("finds the content of a PORTAL target body", async () => {
    const page = await render(Portal);
    const popup = page.find(".popup");
    expect(popup.parentElement).toBe(document.body);
    expect(page.findAll(".popup")).toEqual([popup]);
    expect(page.find(".inline").parentElement).toBe(page.root);
  });

  test("a page does not find the elements of another open page", async () => {
    const first = await render(Form);
    const second = await render(Counter);
    expect(() => first.find(".add")).toThrow('No element matches ".add"');
    expect(first.findAll(".add")).toEqual([]);
    expect(second.find(".count").textContent).toBe("Count 0");
  });
});
