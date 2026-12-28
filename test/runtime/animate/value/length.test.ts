import { describe, expect, test } from "bun:test";
import { isLength, readLength } from "#runtime/animate/value/length.ts";

describe("readLength", () => {
  test("a number is px", () => {
    expect(readLength(80)).toEqual({ value: 80, unit: "px" });
    expect(readLength(-2.5)).toEqual({ value: -2.5, unit: "px" });
  });

  test("a string is a number with a unit", () => {
    expect(readLength("10%")).toEqual({ value: 10, unit: "%" });
    expect(readLength("-5rem")).toEqual({ value: -5, unit: "rem" });
    expect(readLength(".5vh")).toEqual({ value: 0.5, unit: "vh" });
  });

  test("a bare zero is allowed, a bare number is not", () => {
    expect(readLength("0")).toEqual({ value: 0, unit: "px" });
    expect(readLength("10")).toBeUndefined();
  });

  test("the unit is read without case", () => {
    expect(readLength("5REM")).toEqual({ value: 5, unit: "rem" });
  });

  test("every listed unit is accepted", () => {
    expect(readLength("1svmin")).toEqual({ value: 1, unit: "svmin" });
    expect(readLength("1cqmax")).toEqual({ value: 1, unit: "cqmax" });
  });

  test("an unknown unit, a bad number or a non-finite number is not a length", () => {
    expect(readLength("5furlong")).toBeUndefined();
    expect(readLength("1e3px")).toBeUndefined();
    expect(readLength("abc")).toBeUndefined();
    expect(readLength(Number.NaN)).toBeUndefined();
    expect(readLength(Number.POSITIVE_INFINITY)).toBeUndefined();
  });

  test("surrounding spaces are ignored", () => {
    expect(readLength("  4rem ")).toEqual({ value: 4, unit: "rem" });
  });
});

describe("isLength", () => {
  test("knows the length units without case", () => {
    expect(isLength("PX")).toBe(true);
    expect(isLength("furlong")).toBe(false);
  });
});
