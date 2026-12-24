import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseEnviron, restoreEnvironment, startupEnvironment } from "#cli/args/shell-env.ts";

let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "lusia-shell-"));
  await writeFile(join(folder, ".env"), "FILE_ONLY=from-file\nSAME=from-file\n");
  await writeFile(join(folder, ".env.production"), "PRODUCTION_ONLY=yes\n");
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("parseEnviron", () => {
  test("reads NUL-separated entries and keeps = inside a value", () => {
    expect(parseEnviron("A=1\0B=x=y\0\0")).toEqual({ A: "1", B: "x=y" });
  });
});

describe("startupEnvironment", () => {
  test("uses the process's own starting environment when it can be read", () => {
    const env = startupEnvironment({
      processEnv: { FILE_ONLY: "from-file", SHELL: "1" },
      cwd: folder,
      procEnviron: { SHELL: "1" },
    });
    expect(env).toEqual({ SHELL: "1" });
  });

  test("with --no-env-file, every value in process.env is a shell value", () => {
    const env = startupEnvironment({
      processEnv: { FILE_ONLY: "from-file", SHELL: "1" },
      cwd: folder,
      noEnvFile: true,
    });
    expect(env).toEqual({ FILE_ONLY: "from-file", SHELL: "1" });
  });

  test("without either, drops the values Bun read from the current folder", () => {
    const env = startupEnvironment({
      processEnv: { FILE_ONLY: "from-file", SAME: "from-file", SHELL: "1", PRODUCTION_ONLY: "yes" },
      cwd: folder,
    });
    expect(env).toEqual({ SHELL: "1" });
  });

  test("keeps a shell value that differs from the file value", () => {
    const env = startupEnvironment({
      processEnv: { SAME: "from-shell" },
      cwd: folder,
    });
    expect(env).toEqual({ SAME: "from-shell" });
  });
});

describe("restoreEnvironment", () => {
  test("deletes the names that are not in the shell environment", () => {
    const target: Record<string, string | undefined> = { FILE_ONLY: "from-file", SHELL: "1" };
    restoreEnvironment({ SHELL: "1" }, target);
    expect(target).toEqual({ SHELL: "1" });
  });
});
