import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { exportsOf, missingExportHint } from "#cli/build/export-hint.ts";

let workRoot: string;

beforeAll(async () => {
  workRoot = await mkdtemp(join(tmpdir(), "lusia-export-hint-"));
});

afterAll(async () => {
  await rm(workRoot, { recursive: true, force: true });
});

/** Writes the files into a fresh folder and returns it. */
async function folderWith(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(workRoot, "case-"));
  for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
  return dir;
}

describe("exportsOf", () => {
  test("gives the names a module exports directly", async () => {
    const dir = await folderWith({ "lib.ts": "export function formatName() {}\n" });
    expect(exportsOf("./lib.ts", dir)).toContain("formatName");
  });

  test("gives the names of a module that a star re-export pulls in", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * from "./inner.ts";\n',
      "inner.ts": "export function formatName() {}\n",
    });
    expect(exportsOf("./lib.ts", dir)).toContain("formatName");
  });

  test("follows a chain of star re-exports", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * from "./mid.ts";\n',
      "mid.ts": 'export * from "./inner.ts";\n',
      "inner.ts": "export const deepName = 1;\n",
    });
    expect(exportsOf("./lib.ts", dir)).toContain("deepName");
  });

  test("the hint for a missing name finds a name pulled in by a star re-export", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * from "./inner.ts";\n',
      "inner.ts": "export function formatName() {}\n",
    });
    expect(missingExportHint("formatNam", exportsOf("./lib.ts", dir))).toBe(
      'Did you mean "formatName"?',
    );
  });

  test("a star re-export inside a comment or a string is not followed", async () => {
    const dir = await folderWith({
      "lib.ts":
        '// export * from "./inner.ts";\nconst text = \'export * from "./inner.ts"\';\nexport const own = 1;\n',
      "inner.ts": "export function formatName() {}\n",
    });
    expect(exportsOf("./lib.ts", dir)).toEqual(["own"]);
  });

  test("default is not passed through a star re-export", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * from "./inner.ts";\n',
      "inner.ts": "export default 1;\nexport const named = 2;\n",
    });
    const names = exportsOf("./lib.ts", dir);
    expect(names).toContain("named");
    expect(names).not.toContain("default");
  });

  test("export * as name gives only that name", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * as ns from "./inner.ts";\n',
      "inner.ts": "export function formatName() {}\n",
    });
    expect(exportsOf("./lib.ts", dir)).toEqual(["ns"]);
  });

  test("cycles between star re-exports end, and keep both sides' names", async () => {
    const dir = await folderWith({
      "a.ts": 'export * from "./b.ts";\nexport const fromA = 1;\n',
      "b.ts": 'export * from "./a.ts";\nexport const fromB = 2;\n',
    });
    expect(exportsOf("./a.ts", dir).sort()).toEqual(["fromA", "fromB"]);
  });

  test("a star re-export of a missing module gives the module's own names only", async () => {
    const dir = await folderWith({
      "lib.ts": 'export * from "./missing.ts";\nexport const own = 1;\n',
    });
    expect(exportsOf("./lib.ts", dir)).toEqual(["own"]);
  });

  test("a missing module gives no names", async () => {
    const dir = await folderWith({});
    expect(exportsOf("./missing.ts", dir)).toEqual([]);
  });
});
