import { describe, expect, test } from "bun:test";
import { api } from "#reference/api.ts";
import { apiDocsMarkdown } from "#integrations/vscode-support/markdown.ts";

const entryOf = (id: string) => {
  const entry = api.find((item) => item.id === id);
  if (!entry) throw new Error(`no entry ${id}`);
  return entry;
};

describe("hover markdown: options, parameters and defaults", () => {
  test("lists each option with its type and default", () => {
    const text = apiDocsMarkdown(entryOf("animate-options"));
    expect(text).toContain("Options:");
    expect(text).toContain("`amount: number = 0.15`");
  });

  test("keeps a union type whole in an option line", () => {
    const text = apiDocsMarkdown(entryOf("animate-options"));
    expect(text).toContain("`margin: number | string | { top?, right?, bottom?, left? } = 0px`");
  });

  test("lists each parameter by name", () => {
    const text = apiDocsMarkdown(entryOf("variable-watch"));
    expect(text).toContain("Parameters:");
    expect(text).toContain("`variables`");
    expect(text).toContain("`fn`");
  });

  test("marks the default member", () => {
    const text = apiDocsMarkdown(entryOf("on"));
    expect(text).toContain("`ON.ATTACH`");
    expect(text).toContain("(default)");
  });

  test("entries without the new fields render as before", () => {
    const text = apiDocsMarkdown(entryOf("layout"));
    expect(text).not.toContain("Options:");
    expect(text).not.toContain("Parameters:");
  });
});
