import { describe, expect, test } from "bun:test";
import { render } from "lusiajs/test";
import Form from "./fixtures/Form.lusia";

describe("type", () => {
  test("fills an input and the bound variable follows", async () => {
    const page = await render(Form);
    await page.type("input.name", "Ada");
    expect(page.find<HTMLInputElement>("input.name").value).toBe("Ada");
    expect(page.find(".name-out").textContent).toBe("Ada");
  });

  test("fills a textarea with bind-value", async () => {
    const page = await render(Form);
    await page.type("textarea.note", "Hello");
    expect(page.find(".note-out").textContent).toBe("Hello");
  });

  test("picks a select option by its value", async () => {
    const page = await render(Form);
    await page.type("select.color", "blue");
    expect(page.find<HTMLSelectElement>("select.color").value).toBe("blue");
    expect(page.find(".color-out").textContent).toBe("blue");
  });

  test("a select with no such option throws a clear error", async () => {
    const page = await render(Form);
    await expect(page.type("select.color", "green")).rejects.toThrow(
      'The select has no option with the value "green"',
    );
  });

  test("a checkbox is changed with click, and type() refuses it", async () => {
    const page = await render(Form);
    await page.click(".agree");
    expect(page.find(".agree-out").textContent).toBe("true");
    await expect(page.type(".agree", "yes")).rejects.toThrow("page.type() cannot fill a checkbox");
  });

  test("a div cannot be typed into", async () => {
    const page = await render(Form);
    await expect(page.type(".name-out", "x")).rejects.toThrow("page.type() cannot fill a <p>");
  });
});
