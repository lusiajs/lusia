import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";

// The loading and error pages run in a real browser: slow chunks, failed chunks and a render error.
const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser, reason: "" }))
  .catch((error: Error) => ({ browser: null, reason: error.message.split("\n")[0] }));
const browser: Browser | null = launch.browser;

const suite = browser ? describe : describe.skip;
const ORIGIN = "http://fallback.test";
const FIXTURE = fileURLToPath(new URL("./fixtures/fallback-app", import.meta.url));
const SLOW_CHUNK_MS = 500;
// Each test waits on the page for up to 15 s, so it needs more than Bun's default 5 s.
const TEST_MS = 30_000;
let workRoot = "";
let outdir = "";

beforeAll(async () => {
  if (!browser) return;
  workRoot = await mkdtemp(join(tmpdir(), "lusia-fallback-"));
  outdir = join(workRoot, "app");
  const code = await runBuild({
    dir: FIXTURE,
    outdir,
    minify: false,
    cache: cacheOf({}, true),
    routes: {
      "/": "src/pages/Home.lusia",
      "/slow": "src/pages/Slow.lusia",
      "/broken": "src/pages/Broken.lusia",
      "/throws": "src/pages/Throws.lusia",
    },
    fallbacks: { loadingPage: "src/pages/Loading.lusia", errorPage: "src/pages/Error.lusia" },
    ssr: false,
    lazy: { mode: "smart", prefetch: "idle" },
    quiet: true,
  });
  if (code !== 0) throw new Error("the fallback app did not build");
});

afterAll(async () => {
  await browser?.close();
  if (workRoot !== "") await rm(workRoot, { recursive: true, force: true });
});

interface Control {
  // While true, the chunk of the broken page fails to load.
  breakChunks: boolean;
  // While true, the chunk of the slow page takes SLOW_CHUNK_MS to arrive.
  slowChunks: boolean;
  // Document requests so far: the first load, and each reload.
  pageLoads: () => number;
}

// A chunk is found by the text of its page, since the names change with each build.
async function openApp(): Promise<{ page: Page; control: Control }> {
  let loads = 0;
  const control: Control = {
    breakChunks: false,
    slowChunks: false,
    pageLoads: () => loads,
  };
  const page = await browser!.newPage();
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const path = new URL(route.request().url()).pathname;
    if (route.request().resourceType() === "document") loads++;
    const file = await resolveFile(outdir, path);
    if (file === undefined) return route.fulfill({ status: 404, body: "" });
    const body = await readFile(file, "utf8");
    if (file.endsWith(".js") && control.breakChunks && body.includes("broken page"))
      return route.abort("failed");
    if (file.endsWith(".js") && control.slowChunks && body.includes("slow page"))
      await new Promise((done) => setTimeout(done, SLOW_CHUNK_MS));
    const contentType = file.endsWith(".js") ? "text/javascript" : "text/html";
    return route.fulfill({ contentType, body });
  });
  await page.goto(`${ORIGIN}/`);
  await page.waitForFunction(() => document.body.textContent?.includes("home page") ?? false);
  return { page, control };
}

async function waitUntil(check: () => boolean, timeoutMs = 15_000): Promise<void> {
  const deadline = Date.now() + timeoutMs;
  while (!check()) {
    if (Date.now() > deadline) throw new Error("timed out waiting for the condition");
    await new Promise((done) => setTimeout(done, 50));
  }
}

async function resolveFile(folder: string, path: string): Promise<string | undefined> {
  const candidates =
    path === "/"
      ? [join(folder, "index.html")]
      : [join(folder, path), join(folder, path, "index.html")];
  for (const candidate of candidates) {
    if (await Bun.file(candidate).exists()) return candidate;
  }
  return undefined;
}

suite("loading and error pages in Chromium", () => {
  test(
    "a slow page shows the loading page, then the page",
    async () => {
      const { page, control } = await openApp();
      control.slowChunks = true;
      await page.click('a[href="/slow"]');
      await page.waitForFunction(
        () => document.body.textContent?.includes("loading page") ?? false,
        null,
        {
          timeout: 5_000,
        },
      );
      await page.waitForFunction(
        () => document.body.textContent?.includes("slow page") ?? false,
        null,
        {
          timeout: 5_000,
        },
      );
      expect(await page.textContent("body")).not.toContain("loading page");
      expect(new URL(page.url()).pathname).toBe("/slow");
      await page.close();
    },
    TEST_MS,
  );

  test(
    "a page that throws while it is created shows the error page",
    async () => {
      const { page } = await openApp();
      await page.click('a[href="/throws"]');
      await page.waitForFunction(
        () => document.body.textContent?.includes("error page") ?? false,
        null,
        {
          timeout: 5_000,
        },
      );
      expect(await page.textContent("body")).toContain("page broke");
      await page.close();
    },
    TEST_MS,
  );

  test(
    "a chunk that keeps failing reloads once, then shows the error page, and Try again loads it",
    async () => {
      const { page, control } = await openApp();
      control.breakChunks = true;
      await page.click('a[href="/broken"]');
      // The reload lands on /broken, and the chunk fails again without a second reload.
      await waitUntil(() => control.pageLoads() === 2);
      await page.waitForFunction(
        () => document.body.textContent?.includes("error page") ?? false,
        null,
        {
          timeout: 15_000,
        },
      );
      control.breakChunks = false;
      await page.click("button");
      await page.waitForFunction(
        () => document.body.textContent?.includes("broken page") ?? false,
        null,
        {
          timeout: 5_000,
        },
      );
      expect(control.pageLoads()).toBe(2);
      await page.close();
    },
    TEST_MS,
  );

  test("the loading and error pages are not written as routes", async () => {
    expect(await Bun.file(join(outdir, "loading", "index.html")).exists()).toBe(false);
    expect(await Bun.file(join(outdir, "error", "index.html")).exists()).toBe(false);
    expect(await Bun.file(join(outdir, "slow", "index.html")).exists()).toBe(true);
  });

  test(
    "a failed prefetch never shows the error page",
    async () => {
      const { page, control } = await openApp();
      control.breakChunks = true;
      await page.hover('a[href="/broken"]');
      await new Promise((done) => setTimeout(done, 400));
      expect(await page.textContent("body")).toContain("home page");
      expect(await page.textContent("body")).not.toContain("error page");
      expect(control.pageLoads()).toBe(1);
      await page.close();
    },
    TEST_MS,
  );
});
