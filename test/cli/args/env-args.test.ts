import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseCommand } from "#cli/args/args.ts";

let folder: string;

beforeAll(async () => {
  folder = await mkdtemp(join(tmpdir(), "lusia-args-env-"));
  await writeFile(
    join(folder, ".env"),
    "LUSIA_PUBLIC_BASE=base\nLUSIA_PUBLIC_SHELL=file\nHIDDEN=x\n",
  );
  await writeFile(join(folder, ".env.production"), "LUSIA_PUBLIC_MODE=production\n");
  await writeFile(join(folder, ".env.staging"), "LUSIA_PUBLIC_MODE=staging\n");
});

afterAll(async () => {
  await rm(folder, { recursive: true, force: true });
});

describe("build and dev env", () => {
  test("build reads production mode by default", async () => {
    const command = await parseCommand(["build", folder], {});
    expect(command.name === "build" && command.mode).toBe("production");
    expect(command.name === "build" && command.env).toEqual({
      LUSIA_PUBLIC_BASE: "base",
      LUSIA_PUBLIC_SHELL: "file",
      LUSIA_PUBLIC_MODE: "production",
    });
  });

  test("dev reads dev mode by default, with no production file", async () => {
    const command = await parseCommand(["dev", folder], {});
    expect(command.name === "dev" && command.mode).toBe("dev");
    expect(command.name === "dev" && command.env).toEqual({
      LUSIA_PUBLIC_BASE: "base",
      LUSIA_PUBLIC_SHELL: "file",
    });
  });

  test("--mode picks that mode's file", async () => {
    const command = await parseCommand(["build", folder, "--mode", "staging"], {});
    expect(command.name === "build" && command.env.LUSIA_PUBLIC_MODE).toBe("staging");
  });

  test("--mode works with dev", async () => {
    const command = await parseCommand(["dev", folder, "--mode=staging"], {});
    expect(command.name === "dev" && command.mode).toBe("staging");
  });

  test("--mode must be a plain name, not a path", async () => {
    await expect(parseCommand(["build", folder, "--mode", "../x"], {})).rejects.toThrow(
      "--mode takes a name",
    );
    await expect(parseCommand(["dev", folder, "--mode", ""], {})).rejects.toThrow(
      "--mode takes a name",
    );
  });

  test("a shell value wins over the file", async () => {
    const command = await parseCommand(["build", folder], { LUSIA_PUBLIC_SHELL: "shell" });
    expect(command.name === "build" && command.env.LUSIA_PUBLIC_SHELL).toBe("shell");
  });

  test("names without the public prefix are not in the command env", async () => {
    const command = await parseCommand(["build", folder], { HIDDEN_SHELL: "y" });
    expect(command.name === "build" && "HIDDEN" in command.env).toBe(false);
    expect(command.name === "build" && "HIDDEN_SHELL" in command.env).toBe(false);
  });
});
