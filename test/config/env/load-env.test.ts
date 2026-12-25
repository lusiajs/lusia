import { afterAll, beforeEach, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isEnvFileName, loadEnvFrom } from "#config/env/load-env.ts";

let root: string;
let folder: string;

beforeEach(async () => {
  root ??= await mkdtemp(join(tmpdir(), "lusia-env-"));
  folder = await mkdtemp(join(root, "app-"));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

async function writeEnv(files: Record<string, string>): Promise<void> {
  await Promise.all(
    Object.entries(files).map(([name, text]) => writeFile(join(folder, name), text)),
  );
}

describe("loadEnvFrom", () => {
  test("later files win: .env, .env.local, .env.[mode], .env.[mode].local", async () => {
    await writeEnv({
      ".env": "LUSIA_PUBLIC_LEVEL=base\nLUSIA_PUBLIC_ONLY_BASE=1\n",
      ".env.local": "LUSIA_PUBLIC_LEVEL=local\n",
      ".env.staging": "LUSIA_PUBLIC_LEVEL=staging\n",
      ".env.staging.local": "LUSIA_PUBLIC_LEVEL=staging-local\n",
    });
    const env = loadEnvFrom(folder, "staging", {});
    expect(env.LUSIA_PUBLIC_LEVEL).toBe("staging-local");
    expect(env.LUSIA_PUBLIC_ONLY_BASE).toBe("1");
  });

  test("the mode file wins over .env.local", async () => {
    await writeEnv({
      ".env": "LUSIA_PUBLIC_MODE_TEST=base\n",
      ".env.local": "LUSIA_PUBLIC_MODE_TEST=local\n",
      ".env.production": "LUSIA_PUBLIC_MODE_TEST=prod\n",
    });
    expect(loadEnvFrom(folder, "production", {}).LUSIA_PUBLIC_MODE_TEST).toBe("prod");
    expect(loadEnvFrom(folder, "dev", {}).LUSIA_PUBLIC_MODE_TEST).toBe("local");
  });

  test("a shell value wins over every file", async () => {
    await writeEnv({ ".env": "LUSIA_PUBLIC_SHELL_WINS=file\n" });
    const env = loadEnvFrom(folder, "dev", { LUSIA_PUBLIC_SHELL_WINS: "shell" });
    expect(env.LUSIA_PUBLIC_SHELL_WINS).toBe("shell");
  });

  test("expands ${NAME} with values from an earlier file", async () => {
    await writeEnv({
      ".env": "LUSIA_PUBLIC_HOST=example.org\n",
      ".env.dev": "LUSIA_PUBLIC_URL=https://${LUSIA_PUBLIC_HOST}\n",
    });
    expect(loadEnvFrom(folder, "dev", {}).LUSIA_PUBLIC_URL).toBe("https://example.org");
  });

  test("gives only names with the prefix, LUSIA_PUBLIC_ by default", async () => {
    await writeEnv({ ".env": "LUSIA_PUBLIC_OK=yes\nSECRET_TOKEN=nope\n" });
    expect(loadEnvFrom(folder, "dev", { OTHER_PUBLIC: "no" })).toEqual({ LUSIA_PUBLIC_OK: "yes" });
  });

  test("a custom prefix replaces the default one", async () => {
    await writeEnv({ ".env": "PUB_A=1\nLUSIA_PUBLIC_B=2\n" });
    expect(loadEnvFrom(folder, "dev", {}, "PUB_")).toEqual({ PUB_A: "1" });
  });

  test("a missing file is skipped", () => {
    expect(loadEnvFrom(folder, "dev", {})).toEqual({});
  });
});

describe("isEnvFileName", () => {
  test("matches the env file names Bun and Vite read", () => {
    for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) {
      expect(isEnvFileName(name)).toBe(true);
    }
    for (const name of ["env.ts", ".envrc", "index.html", ".gitignore"]) {
      expect(isEnvFileName(name)).toBe(false);
    }
  });
});
