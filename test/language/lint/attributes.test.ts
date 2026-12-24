import { describe, expect, test } from "bun:test";
import { hasSpreadAttribute, tagAttributes } from "#language/lint/attributes.ts";

describe("tagAttributes", () => {
  test("reads the name, kind and text of each attribute", () => {
    const attributes = tagAttributes(`<a title="x y" alt='' data-n=3 hidden src={url}>`, 2);
    expect(attributes.map(({ name, value, text }) => [name, value, text])).toEqual([
      ["title", "static", "x y"],
      ["alt", "static", ""],
      ["data-n", "static", "3"],
      ["hidden", "none", undefined],
      ["src", "expression", undefined],
    ]);
  });

  test("a value given as an expression has no text", () => {
    const [alt] = tagAttributes(`<img alt={label}>`, 4);
    expect(alt).toMatchObject({ name: "alt", value: "expression", text: undefined });
  });
});

describe("hasSpreadAttribute", () => {
  test("finds a bare {...spread}", () => {
    expect(hasSpreadAttribute(`<p class="a" {...rest}>`, 2)).toBe(true);
  });

  test("an expression value that starts with ... is not a spread", () => {
    expect(hasSpreadAttribute(`<p items={...list}>`, 2)).toBe(false);
  });

  test("text that looks like a spread inside quotes is not a spread", () => {
    expect(hasSpreadAttribute(`<p title="{...}">`, 2)).toBe(false);
  });
});
