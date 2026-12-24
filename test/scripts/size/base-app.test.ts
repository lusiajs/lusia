import { expect, test } from "bun:test";
import { rm } from "node:fs/promises";
import { join } from "node:path";
import { COMPILE_CODES } from "#compiler/errors/codes/compile.ts";
import { FEATURES, BASE_NAME } from "../../../scripts/size/features/index.ts";
import { measureFeatures } from "../../../scripts/size/measure.ts";

const WORK_ROOT = join(import.meta.dir, "../../../node_modules/.cache/lusia-base-app");
const BUILD_MS = 30_000;

// One wrong import in the runtime can put a whole feature into every app.
test(
  "a small app does not carry code it does not use",
  async () => {
    try {
      await measureFeatures(
        FEATURES.filter((feature) => feature.name === BASE_NAME),
        WORK_ROOT,
      );
      const files = await Array.fromAsync(new Bun.Glob("**/dist/*.js").scan(WORK_ROOT));
      const texts = await Promise.all(files.map((file) => Bun.file(join(WORK_ROOT, file)).text()));
      const code = texts.join("\n");
      expect(code.length).toBeGreaterThan(1000);
      const compilerMessage = COMPILE_CODES.L1001.hint;
      const routerEvent = "popstate";
      const animationKey = "translateY";
      for (const text of [compilerMessage, routerEvent, animationKey]) {
        expect(code).not.toContain(text);
      }
    } finally {
      await rm(WORK_ROOT, { recursive: true, force: true });
    }
  },
  BUILD_MS,
);
