import { describe, expect, test } from "bun:test";
import { cutLine, visibleLength } from "#cli/log/cut-line.ts";

describe("cutLine", () => {
  test("returns a line that fits as it is", () => {
    expect(cutLine("hello", 5)).toBe("hello");
  });

  test("cuts to the width and ends with an ellipsis", () => {
    expect(cutLine("hello world", 6)).toBe("hello…");
    expect(visibleLength(cutLine("hello world", 6))).toBe(6);
  });

  test("keeps the color codes before the cut and resets after it", () => {
    expect(cutLine("\x1b[31mhello world\x1b[0m", 6)).toBe("\x1b[31mhello…\x1b[0m");
  });

  test("does not count color codes as width", () => {
    expect(visibleLength("\x1b[31mhello\x1b[0m")).toBe(5);
    expect(cutLine("\x1b[31mhello\x1b[0m", 5)).toBe("\x1b[31mhello\x1b[0m");
  });

  test("width 1 is the ellipsis alone, and no width is empty", () => {
    expect(cutLine("hello", 1)).toBe("…");
    expect(cutLine("hello", 0)).toBe("");
  });

  test("an infinite width never cuts", () => {
    expect(cutLine("hello world", Infinity)).toBe("hello world");
  });
});
