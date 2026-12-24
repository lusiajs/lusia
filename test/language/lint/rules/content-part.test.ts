import { describe, expect, test } from "bun:test";
import { lintLusia } from "#language/lint/lint.ts";

const CARD = '<header><CONTENT id="header" /></header><CONTENT />';

function messages(markup: string): string[] {
  const source = `<script>\nimport Card from "./Card.lusia";\n</script>\n${markup}`;
  const child = { path: "Card", source: CARD, childSource: () => undefined };
  return lintLusia(
    source,
    () => undefined,
    {},
    () => ({ ...child, resolveClassType: undefined }),
  )
    .filter((issue) => issue.code === "content-part")
    .map((issue) => issue.message);
}

describe("content-part", () => {
  test("warns when the component has no CONTENT with that id", () => {
    expect(messages('<Card><CONTENT_PART id="footer">x</CONTENT_PART></Card>')).toEqual([
      'This part is not shown. Card has no <CONTENT id="footer" />.',
    ]);
  });

  test("passes a part the component places", () => {
    expect(messages('<Card><br><CONTENT_PART id="header">x</CONTENT_PART></Card>')).toEqual([]);
  });
});
