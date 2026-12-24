import { describe, expect, test } from "bun:test";
import { isRootEnvFile } from "#cli/dev/watch.ts";

describe("isRootEnvFile", () => {
  test("the env files of the app folder are watched", () => {
    expect(isRootEnvFile(".env")).toBe(true);
    expect(isRootEnvFile(".env.local")).toBe(true);
    expect(isRootEnvFile(".env.staging.local")).toBe(true);
  });

  test("other files and env files in sub folders are not", () => {
    expect(isRootEnvFile("src/.env")).toBe(false);
    expect(isRootEnvFile("src/App.lusia")).toBe(false);
    expect(isRootEnvFile(".gitignore")).toBe(false);
  });
});
