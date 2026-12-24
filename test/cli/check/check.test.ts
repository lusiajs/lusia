import { describe, expect, test } from "bun:test";
import { join } from "node:path";
import { parseCommand } from "#cli/args/args.ts";

const CLI = join(import.meta.dir, "../../../src/cli/index.ts");
const STRESS = join(import.meta.dir, "../../../examples/stress");

describe("lusia check command", () => {
  test("reads the folder and --quiet", async () => {
    expect(await parseCommand(["check", STRESS, "--quiet"], {})).toEqual({
      name: "check",
      dir: STRESS,
      quiet: true,
    });
  });

  test("the stress app has no type errors", async () => {
    const run = Bun.spawn(["bun", CLI, "check", STRESS], { stdout: "pipe", stderr: "pipe" });
    const output = await new Response(run.stdout).text();
    expect(output).toMatch(/^\d+ files checked, no type errors\.\n$/);
    expect(await run.exited).toBe(0);
  }, 60_000);
});
