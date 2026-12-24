import { describe, expect, test } from "bun:test";
import { formatSlowSpot, toSlowSpot } from "#cli/dev/slow-spot.ts";

describe("slow spots from the page", () => {
  test("are printed with their parts under them", () => {
    const spot = toSlowSpot({ title: "page change /guide  446 ms", lines: ["render  190 ms"] })!;
    expect(formatSlowSpot(spot, false)).toBe(
      "slow  page change /guide  446 ms\n        render  190 ms",
    );
  });

  test("text from the page cannot control the terminal, and other shapes are dropped", () => {
    expect(toSlowSpot({ title: "a\x1b[2Jb\n", lines: [] })).toEqual({ title: "a[2Jb", lines: [] });
    expect(toSlowSpot({ title: 1, lines: [] })).toBeNull();
    expect(toSlowSpot({ title: "a", lines: [1] })).toBeNull();
  });
});
