import { afterEach, afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser } from "playwright";
import { cp, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";
import { catchError } from "../../compiler/catch-error.ts";
import { parse } from "#compiler/parse/sections.ts";

const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const FIXTURE = join(import.meta.dir, "fixtures/embed-app");
const ORIGIN = "http://embed.test";
const TEST_MS = 30_000;
const folders: string[] = [];

afterEach(async () => {
  for (const folder of folders.splice(0)) await rm(folder, { recursive: true, force: true });
});
afterAll(() => browser?.close());

async function temporary(): Promise<string> {
  const folder = await mkdtemp(join(tmpdir(), "lusia-embed-"));
  folders.push(folder);
  return folder;
}

async function build(ssr: boolean, dir = FIXTURE): Promise<{ code: number; outdir: string }> {
  const outdir = join(await temporary(), "dist");
  const code = await runBuild({
    dir,
    outdir,
    minify: true,
    cache: cacheOf({}, true),
    routes: { "/": "src/Home.lusia", "/about": "src/About.lusia" },
    ssr,
    lazy: { mode: "smart", prefetch: "idle" },
    quiet: true,
  });
  return { code, outdir };
}

describe("OPTIONS embed", () => {
  test(
    "is in every html file of an app without server pages",
    async () => {
      const { outdir } = await build(false);
      for (const file of ["index.html", "about/index.html"]) {
        const html = await readFile(join(outdir, file), "utf8");
        expect(html).toMatch(/<body class="page"><div data-lusia-embed><style>.*rgb\(1, ?2, ?3\)/s);
        expect(html).toMatch(/<p class="[^"]*loader">Loading<\/p>/);
      }
    },
    TEST_MS,
  );

  test(
    "is left out when pages are built on the server",
    async () => {
      const { outdir } = await build(true);
      const html = await readFile(join(outdir, "index.html"), "utf8");
      expect(html).toContain("Home");
      expect(html).not.toContain("data-lusia-embed");
    },
    TEST_MS,
  );

  test(
    "two components with it stop the build",
    async () => {
      const dir = await temporary();
      await cp(FIXTURE, dir, { recursive: true });
      await writeFile(join(dir, "src/Other.lusia"), "<OPTIONS embed />\n<p>x</p>");
      expect((await build(false, dir)).code).toBe(1);
    },
    TEST_MS,
  );

  test("is a hint that is written once, with no children", () => {
    const codeOf = (source: string) => catchError(() => parse(source, "A.lusia")).code;
    expect(parse("<OPTIONS embed />\n<p>x</p>", "A.lusia")).toMatchObject({
      options: { embed: true },
      markup: "<p>x</p>",
    });
    expect(codeOf("<OPTIONS embed /><OPTIONS embed />")).toBe("L1040");
    expect(codeOf("<OPTIONS embed>x</OPTIONS>")).toBe("L1041");
    expect(codeOf("<p><OPTIONS embed /></p>")).toBe("L1038");
  });

  (browser ? test : test.skip)(
    "shows while the JavaScript loads, and goes when the app appears",
    async () => {
      const { outdir } = await build(false);
      const page = await browser!.newPage();
      let sendScripts = () => {};
      const scriptsWait = new Promise<void>((done) => (sendScripts = done));
      await page.route(`${ORIGIN}/**`, async (route) => {
        const name = new URL(route.request().url()).pathname.slice(1);
        if (name.endsWith(".js")) await scriptsWait;
        await route.fulfill({ path: join(outdir, name || "index.html") });
      });
      await page.goto(ORIGIN, { waitUntil: "commit" });
      const loader = page.locator(".loader");
      await loader.waitFor();
      expect(await loader.evaluate((element) => getComputedStyle(element).color)).toBe(
        "rgb(1, 2, 3)",
      );
      sendScripts();
      await page.locator("h1", { hasText: "Home" }).waitFor();
      expect(await loader.count()).toBe(0);
      expect(await page.locator("body > *:not(script)").count()).toBe(1);
    },
    TEST_MS,
  );
});
