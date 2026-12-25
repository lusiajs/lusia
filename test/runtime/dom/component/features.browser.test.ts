import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";

// Focus, clipping and a page made on the server need a real browser.
const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;

const ORIGIN = "http://features.test";
const FIXTURE = fileURLToPath(new URL("./fixtures/features-app", import.meta.url));
const TEST_MS = 30_000;
let outdir = "";

beforeAll(async () => {
  if (!browser) return;
  outdir = await mkdtemp(join(tmpdir(), "lusia-features-"));
  const code = await runBuild({
    dir: FIXTURE,
    outdir,
    minify: true,
    cache: cacheOf({}, true),
    routes: { "/": "src/Home.lusia" },
    ssr: true,
    lazy: { mode: "smart", prefetch: "idle" },
    quiet: true,
  });
  if (code !== 0) throw new Error("the features app did not build");
}, TEST_MS);

afterAll(async () => {
  await browser?.close();
  if (outdir !== "") await rm(outdir, { recursive: true, force: true });
});

async function openApp(): Promise<{ page: Page; errors: string[] }> {
  const page = await browser!.newPage();
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${ORIGIN}/**`, async (route) => {
    const path = new URL(route.request().url()).pathname;
    const file = path === "/" ? "index.html" : path.slice(1);
    const body = await readFile(join(outdir, file)).catch(() => null);
    if (!body) return route.fulfill({ status: 404 });
    const types: Record<string, string> = { js: "text/javascript", css: "text/css" };
    return route.fulfill({ body, contentType: types[file.split(".").at(-1)!] ?? "text/html" });
  });
  await page.goto(ORIGIN);
  return { page, errors };
}

suite("component features in a browser", () => {
  test(
    "a page made on the server starts with its popup, focus and tab",
    async () => {
      const html = await readFile(join(outdir, "index.html"), "utf8");
      expect(html).toContain("<h1");
      expect(html).toContain("First Tab");
      expect(html).not.toContain("Saved");

      const { page, errors } = await openApp();
      const popup = page.locator("body > .popup");
      await popup.waitFor();
      expect(await page.locator(".card").count()).toBe(1);
      expect(await page.evaluate(() => document.activeElement?.localName)).toBe("input");

      // Outside the 300px card that hides its overflow, with this component's scoped style.
      const { left, color } = await popup.evaluate((element) => ({
        left: element.getBoundingClientRect().left,
        color: getComputedStyle(element).color,
      }));
      expect(left).toBeGreaterThan(300);
      expect(color).toBe("rgb(1, 2, 3)");

      await page.click("#next");
      expect(await page.locator(".tab").allTextContents()).toEqual(["Second Tab"]);
      await popup.click();
      expect(await popup.count()).toBe(0);
      expect(errors).toEqual([]);
    },
    TEST_MS,
  );

  test(
    "OPTIONS, LOADING, FALLBACK, class:name and style:name work in a built app",
    async () => {
      const html = await readFile(join(outdir, "index.html"), "utf8");
      expect(html).toContain("Preparing");
      expect(html).not.toContain("Preview");

      const { page, errors } = await openApp();
      await page.locator(".missing").waitFor();
      expect(await page.locator(".waiting").count()).toBe(0);
      const look = () =>
        page.locator("#widen").evaluate((element) => {
          const { color, padding } = getComputedStyle(element);
          return { color, padding, isHalf: element.classList.contains("w-1/2") };
        });
      expect(await look()).toMatchObject({ padding: "2px", isHalf: false });
      await page.click("#widen");
      expect(await look()).toEqual({ color: "rgb(4, 5, 6)", padding: "8px", isHalf: true });
      expect(errors).toEqual([]);
    },
    TEST_MS,
  );
});
