import { describe, expect, test } from "bun:test";
import { render } from "lusiajs/test";
import Counter from "./fixtures/Counter.lusia";

describe("click", () => {
  test("a selector click updates a variable, then the page shows it", async () => {
    const page = await render(Counter);
    await page.click(".add");
    expect(page.find(".count").textContent).toBe("Count 1");
    await page.click(".add");
    expect(page.text()).toBe("Count 2 Add");
  });

  test("an element click works too", async () => {
    const page = await render(Counter);
    await page.click(page.find("button"));
    expect(page.text()).toBe("Count 1 Add");
  });

  test("a click on a missing selector throws the error", async () => {
    const page = await render(Counter);
    await expect(page.click(".missing")).rejects.toThrow('No element matches ".missing"');
  });
});
