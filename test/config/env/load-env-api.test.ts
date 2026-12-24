import { afterAll, afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadEnv } from "#config/index.ts";

let folder: string;

beforeEach(async () => {
  folder = await mkdtemp(join(tmpdir(), "lusia-load-env-"));
  await writeFile(
    join(folder, ".env"),
    "LUSIA_PUBLIC_API_FILE=file\nLUSIA_PUBLIC_API_SHELL=file\n",
  );
  await writeFile(join(folder, ".env.staging"), "LUSIA_PUBLIC_API_MODE=staging\nOTHER_API=1\n");
  process.env.LUSIA_PUBLIC_API_SHELL = "shell";
});

afterEach(() => {
  delete process.env.LUSIA_PUBLIC_API_SHELL;
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true }).catch(() => {});
});

describe("loadEnv", () => {
  test("gives the public values for a mode, with the shell's values on top", () => {
    const env = loadEnv("staging", folder);
    expect(env.LUSIA_PUBLIC_API_FILE).toBe("file");
    expect(env.LUSIA_PUBLIC_API_SHELL).toBe("shell");
    expect(env.LUSIA_PUBLIC_API_MODE).toBe("staging");
    expect("OTHER_API" in env).toBe(false);
  });

  test("a prefix replaces the default one", () => {
    expect(loadEnv("staging", folder, "OTHER_")).toEqual({ OTHER_API: "1" });
  });
});
