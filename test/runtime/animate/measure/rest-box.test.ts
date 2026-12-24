import { describe, expect, test } from "bun:test";
import { restBox } from "#runtime/animate/measure/rest-box.ts";

/** An element drawn `shift` px lower than its layout box, while its inline translate is set. */
function drawn(shift: number): HTMLElement {
  const el = document.createElement("div");
  el.getBoundingClientRect = () =>
    ({
      top: 100 + parseFloat(el.style.getPropertyValue("translate").split(" ")[1] ?? "0") || 100,
    }) as DOMRect;
  if (shift !== 0) el.style.setProperty("translate", `0px ${shift}px`);
  return el;
}

describe("restBox", () => {
  test("measures the box with the inline transform cleared", () => {
    const el = drawn(300);
    expect(el.getBoundingClientRect().top).toBe(400);
    expect(restBox(el).top).toBe(100);
  });

  test("restores the inline transform afterwards", () => {
    const el = drawn(300);
    restBox(el);
    expect(el.style.getPropertyValue("translate")).toBe("0px 300px");
  });

  test("an element with no inline transform is measured as it is", () => {
    const el = drawn(0);
    expect(restBox(el).top).toBe(100);
    expect(el.style.getPropertyValue("translate")).toBe("");
  });

  test("an SVG element is measured as it is, with no inline style to clear", () => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", "rect");
    el.getBoundingClientRect = () => ({ top: 42 }) as DOMRect;
    expect(restBox(el).top).toBe(42);
  });
});
