import { describe, expect, test } from "bun:test";
import { rowsThatStay } from "#runtime/dom/blocks/stay.ts";

function stays(...places: number[]): number[] {
  return [...rowsThatStay(Int32Array.from(places))];
}

describe("rowsThatStay", () => {
  test("rows in order all stay, with new and removed rows between them", () => {
    expect(stays()).toEqual([]);
    expect(stays(0, 1, 2)).toEqual([1, 1, 1]);
    expect(stays(0, -1, 4, 7)).toEqual([1, 0, 1, 1]);
  });

  test("a swap moves only the two rows", () => {
    expect(stays(0, 4, 2, 3, 1, 5)).toEqual([1, 0, 1, 1, 0, 1]);
  });

  test("a row moved to the end or the start moves alone", () => {
    expect(stays(1, 2, 3, 0)).toEqual([1, 1, 1, 0]);
    expect(stays(3, 0, 1, 2)).toEqual([0, 1, 1, 1]);
  });

  test("a reversed list keeps one row", () => {
    expect(stays(3, 2, 1, 0).filter(Boolean)).toHaveLength(1);
  });

  test("rows with no known place never stay", () => {
    expect(stays(-1, -1)).toEqual([0, 0]);
    expect(stays(2, -1, 0, 1)).toEqual([0, 0, 1, 1]);
  });
});
