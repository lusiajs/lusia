import { describe, expect, test } from "bun:test";
import { compile } from "../../../src/compiler/index.ts";
import { appFiles } from "../../../scripts/size/app-files.ts";
import { BASE_NAME, FEATURES } from "../../../scripts/size/features/index.ts";

describe("size features", () => {
  test("has the base app first, with a unique name for each feature", () => {
    expect(FEATURES[0]!.name).toBe(BASE_NAME);
    const names = FEATURES.map((feature) => feature.name);
    expect(new Set(names).size).toBe(names.length);
  });

  test("every .lusia source of every feature compiles", () => {
    for (const feature of FEATURES) {
      for (const [path, source] of Object.entries(appFiles(feature))) {
        if (!path.endsWith(".lusia")) continue;
        expect(() => compile(source, path), `${feature.name}: ${path}`).not.toThrow();
      }
    }
  });

  test("a routed app has no main.ts, and the others have one", () => {
    const routed = FEATURES.find((feature) => feature.routes !== undefined)!;
    expect(Object.keys(appFiles(routed))).not.toContain("src/main.ts");
    expect(Object.keys(appFiles(FEATURES[0]!))).toContain("src/main.ts");
  });
});
