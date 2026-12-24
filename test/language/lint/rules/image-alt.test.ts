import { describe, expect, test } from "bun:test";
import { lintLusia } from "#language/lint/lint.ts";

const MESSAGE =
  'This image has no alt text. A screen reader cannot describe it. Add alt="...", or alt="" if it is only decoration.';

function imageAltIssues(source: string) {
  return lintLusia(source, () => undefined).filter((issue) => issue.code === "image-alt");
}

describe("image-alt", () => {
  test("warns on an img with no alt attribute", () => {
    const issues = imageAltIssues('<img src="a.png">');
    expect(
      issues.map((issue) => [issue.line, issue.column, issue.message, issue.severity]),
    ).toEqual([[1, 1, MESSAGE, "warning"]]);
  });

  test("warns on a self-closing img and points at the start of the tag", () => {
    const issues = imageAltIssues('<p>x</p>\n  <img src="a.png" />');
    expect(issues.map((issue) => [issue.line, issue.column])).toEqual([[2, 3]]);
  });

  test('alt="" passes, because it marks a decorative image', () => {
    expect(imageAltIssues('<img src="a.png" alt="">')).toEqual([]);
  });

  test("alt with text passes", () => {
    expect(imageAltIssues('<img src="a.png" alt="A cat">')).toEqual([]);
  });

  test("alt given as an expression counts as present", () => {
    expect(imageAltIssues("<img src={url} alt={label}>")).toEqual([]);
  });

  test('aria-hidden="true" skips the tag', () => {
    expect(imageAltIssues('<img src="a.png" aria-hidden="true">')).toEqual([]);
  });

  test("a tag with a {...spread} is skipped", () => {
    expect(imageAltIssues("<img {...props}>")).toEqual([]);
  });

  test("a component tag is skipped", () => {
    expect(imageAltIssues('<Img src="a.png" />')).toEqual([]);
  });

  test("an img inside an HTML comment is skipped", () => {
    expect(imageAltIssues('<!-- <img src="a.png"> -->')).toEqual([]);
  });

  test("an img inside script or style is not markup", () => {
    const source = `<script>\nconst html = '<img src="a.png">';\n</script>\n<style>\n.a { content: "<img>"; }\n</style>`;
    expect(imageAltIssues(source)).toEqual([]);
  });

  test("an img written inside an expression is skipped", () => {
    expect(imageAltIssues(`<p>{"<img src='a.png'>"}</p>`)).toEqual([]);
  });
});
