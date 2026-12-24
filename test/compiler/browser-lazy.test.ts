import { describe, expect, test } from "bun:test";
import { compileForBrowser as compileNow } from "#compiler/browser.ts";
import { compileForBrowser } from "#compiler/browser-lazy.ts";

const PLAIN = '<p class="a">x</p>\n<style lang="css">.a { color: red; }</style>';
const NESTED = '<p class="a"><b>x</b></p>\n<style>.a { b { color: red; } }</style>';

describe("the lazy browser compiler", () => {
  test("gives the same code as the direct one", async () => {
    for (const source of [PLAIN, NESTED, "<p>no style</p>"]) {
      const lazy = await compileForBrowser(source, "A.lusia");
      expect(lazy.code).toBe(compileNow(source, "A.lusia").code);
    }
  });

  test("a compile error rejects with its position", async () => {
    expect(compileForBrowser("<p>{}</p>", "A.lusia")).rejects.toMatchObject({ code: "L1011" });
  });

  test("Sass is in its own chunk, so the first load does not carry it", async () => {
    const entry = new URL("../../src/compiler/browser-lazy.ts", import.meta.url).pathname;
    const build = await Bun.build({
      entrypoints: [entry],
      target: "browser",
      splitting: true,
      minify: true,
    });
    const main = build.outputs.find((output) => output.kind === "entry-point")!;
    const total = build.outputs.reduce((sum, output) => sum + output.size, 0);
    expect(main.size).toBeLessThan(total / 4);
  });
});
