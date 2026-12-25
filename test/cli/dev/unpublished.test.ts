import { describe, expect, test } from "bun:test";
import { addUnpublished, NOTHING_UNPUBLISHED } from "#cli/dev/unpublished.ts";

describe("addUnpublished", () => {
  test("merges changed files and drops duplicates", () => {
    const merged = addUnpublished(
      { files: ["src/A.lusia", "src/B.lusia"], changes: [], reload: false },
      { files: ["src/B.lusia"], changes: [], reload: false },
    );
    expect(merged.files).toEqual(["src/A.lusia", "src/B.lusia"]);
  });

  test("keeps a code update over a later style update of the same file", () => {
    const merged = addUnpublished(
      { files: [], changes: [{ path: "src/A.lusia", kind: "code" }], reload: false },
      {
        files: [],
        changes: [{ path: "src/A.lusia", kind: "style", id: "a1", css: ".a{}" }],
        reload: false,
      },
    );
    expect(merged.changes).toEqual([{ path: "src/A.lusia", kind: "code" }]);
  });

  test("a later style update replaces an earlier style update of the same file", () => {
    const merged = addUnpublished(
      {
        files: [],
        changes: [{ path: "src/A.lusia", kind: "style", id: "a1", css: ".old{}" }],
        reload: false,
      },
      {
        files: [],
        changes: [{ path: "src/A.lusia", kind: "style", id: "a1", css: ".new{}" }],
        reload: false,
      },
    );
    expect(merged.changes).toEqual([
      { path: "src/A.lusia", kind: "style", id: "a1", css: ".new{}" },
    ]);
  });

  test("a code update replaces an earlier style update of the same file", () => {
    const merged = addUnpublished(
      {
        files: [],
        changes: [{ path: "src/A.lusia", kind: "style", id: "a1", css: ".a{}" }],
        reload: false,
      },
      { files: [], changes: [{ path: "src/A.lusia", kind: "code" }], reload: false },
    );
    expect(merged.changes).toEqual([{ path: "src/A.lusia", kind: "code" }]);
  });

  test("a reload request stays until it is cleared", () => {
    const merged = addUnpublished({ files: [], changes: [], reload: true }, NOTHING_UNPUBLISHED);
    expect(merged.reload).toBe(true);
  });
});
