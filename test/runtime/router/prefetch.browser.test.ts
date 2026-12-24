import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";
import type { LazyPrefetch } from "#compiler/lazy/options.ts";

// Hover and focus preloads are timed by the browser, so this runs in Chromium.
const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser, reason: "" }))
  .catch((error: Error) => ({ browser: null, reason: error.message.split("\n")[0] }));
const browser: Browser | null = launch.browser;
afterAll(async () => {
  await browser?.close();
  if (workRoot !== "") await rm(workRoot, { recursive: true, force: true });
});

const suite = browser ? describe : describe.skip;
const ORIGIN = "http://prefetch.test";
const FIXTURES = fileURLToPath(new URL("./fixtures", import.meta.url));
const WAIT_MS = 300;
let workRoot = "";

interface Built {
  outdir: string;
}

async function buildApp(
  name: string,
  options: { routes?: Record<string, string>; prefetch: LazyPrefetch },
): Promise<Built> {
  if (workRoot === "") workRoot = await mkdtemp(join(tmpdir(), "lusia-prefetch-"));
  const outdir = join(workRoot, `${name}-${options.prefetch}`);
  const code = await runBuild({
    dir: join(FIXTURES, name),
    outdir,
    minify: false,
    cache: cacheOf({}, true),
    routes: options.routes,
    ssr: false,
    lazy: { mode: "smart", prefetch: options.prefetch },
    quiet: true,
  });
  if (code !== 0) throw new Error(`build of ${name} failed`);
  return { outdir };
}

// Serves the build from disk and counts the chunk files the browser asks for.
async function openBuilt(built: Built): Promise<{ page: Page; chunks: () => number }> {
  const page = await browser!.newPage();
  let chunks = 0;
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    const name = path.split("/").pop() ?? "";
    if (name.startsWith("chunk-")) chunks++;
    const file = await resolveFile(built.outdir, path);
    if (file === undefined) return route.fulfill({ status: 404, body: "" });
    const contentType = file.endsWith(".js") ? "text/javascript" : "text/html";
    return route.fulfill({ contentType, body: await readFile(file, "utf8") });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForLoadState("load");
  return { page, chunks: () => chunks };
}

async function resolveFile(outdir: string, path: string): Promise<string | undefined> {
  const candidates =
    path === "/"
      ? [join(outdir, "index.html")]
      : [join(outdir, path), join(outdir, path, "index.html")];
  for (const candidate of candidates) {
    if (await Bun.file(candidate).exists()) return candidate;
  }
  return undefined;
}

const settle = () => new Promise((done) => setTimeout(done, WAIT_MS));

suite("route link preloads in Chromium", () => {
  test("hovering a link to a route loads that page once, and the click reuses it", async () => {
    const built = await buildApp("prefetch-routes", {
      routes: { "/": "src/pages/Home.lusia", "/guide": "src/pages/Guide.lusia" },
      prefetch: "view",
    });
    const { page, chunks } = await openBuilt(built);
    await page.waitForFunction(() => document.body.textContent?.includes("Home page"));
    const before = chunks();
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before + 1);
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before + 1);
    await page.click("a[href='/guide']");
    await page.waitForFunction(() => document.body.textContent?.includes("Guide page"));
    expect(chunks()).toBe(before + 1);
    await page.close();
  });

  test("lazy.prefetch none turns route preload off", async () => {
    const built = await buildApp("prefetch-routes", {
      routes: { "/": "src/pages/Home.lusia", "/guide": "src/pages/Guide.lusia" },
      prefetch: "none",
    });
    const { page, chunks } = await openBuilt(built);
    await page.waitForFunction(() => document.body.textContent?.includes("Home page"));
    const before = chunks();
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before);
    await page.close();
  });
});

suite("PATH block preloads in Chromium", () => {
  test("hovering a link whose page has a PATH block loads its lazy component once", async () => {
    const built = await buildApp("prefetch-pages", { prefetch: "view" });
    const { page, chunks } = await openBuilt(built);
    await page.waitForFunction(() => document.querySelector("a[href='/guide']") !== null);
    const before = chunks();
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before + 1);
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before + 1);
    await page.close();
  });

  test("focusing the link with the keyboard loads the same component", async () => {
    const built = await buildApp("prefetch-pages", { prefetch: "view" });
    const { page, chunks } = await openBuilt(built);
    await page.waitForFunction(() => document.querySelector("a[href='/guide']") !== null);
    const before = chunks();
    await page.focus("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before + 1);
    await page.close();
  });

  test("lazy.prefetch none turns PATH block preload off", async () => {
    const built = await buildApp("prefetch-pages", { prefetch: "none" });
    const { page, chunks } = await openBuilt(built);
    await page.waitForFunction(() => document.querySelector("a[href='/guide']") !== null);
    const before = chunks();
    await page.hover("a[href='/guide']");
    await settle();
    expect(chunks()).toBe(before);
    await page.close();
  });
});
