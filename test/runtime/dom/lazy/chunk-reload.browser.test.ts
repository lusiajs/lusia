import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { fileURLToPath } from "node:url";

// A missing chunk is only visible in a real browser, so this runs in Chromium.
const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser, reason: "" }))
  .catch((error: Error) => ({ browser: null, reason: error.message.split("\n")[0] }));
const browser: Browser | null = launch.browser;
afterAll(() => browser?.close());

const suite = browser ? describe : describe.skip;
const ORIGIN = "http://chunks.test";

const INDEX_HTML = `<!doctype html><html><body><script type="module" src="${ORIGIN}/entry.js"></script></body></html>`;

// The entry and its chunks, bundled as the app would be. Served from memory by the test.
async function bundledFiles(): Promise<Map<string, string>> {
  const entry = fileURLToPath(new URL("./fixtures/chunk-entry.ts", import.meta.url));
  const build = await Bun.build({
    entrypoints: [entry],
    target: "browser",
    format: "esm",
    splitting: true,
    naming: { entry: "entry.js", chunk: "chunk-[name]-[hash].js" },
  });
  if (!build.success) throw new Error(build.logs.map(String).join("\n"));
  const files = new Map<string, string>();
  for (const output of build.outputs)
    files.set(output.path.replace(/^\.\//, ""), await output.text());
  return files;
}

interface Script {
  /** How many times the page document was requested: one per load, and one per reload. */
  pageLoads: () => number;
  chunkRequests: () => number;
}

// `failChunk` decides, per chunk request (1-based), whether the request fails.
async function openApp(
  failChunk: (request: number) => boolean,
): Promise<{ page: Page; script: Script }> {
  const files = await bundledFiles();
  let pageLoads = 0;
  let chunkRequests = 0;
  const page = await browser!.newPage();
  await page.route(`${ORIGIN}/**`, async (route: Route) => {
    const name = new URL(route.request().url()).pathname.replace(/^\//, "");
    if (name === "") {
      pageLoads++;
      return route.fulfill({ contentType: "text/html", body: INDEX_HTML });
    }
    if (name.startsWith("chunk-")) {
      chunkRequests++;
      if (failChunk(chunkRequests)) return route.abort("failed");
    }
    const body = files.get(name);
    if (body === undefined) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "text/javascript", body });
  });
  await page.goto(`${ORIGIN}/`);
  return { page, script: { pageLoads: () => pageLoads, chunkRequests: () => chunkRequests } };
}

suite("a failed chunk load in Chromium", () => {
  test("a chunk that fails once and then loads shows the page with no reload", async () => {
    const { page, script } = await openApp((request) => request === 1);
    await page.waitForFunction(() => document.body.hasAttribute("data-result"));
    expect(await page.getAttribute("body", "data-result")).toBe("page");
    expect(script.chunkRequests()).toBe(2);
    expect(script.pageLoads()).toBe(1);
    await page.close();
  });

  test("a chunk that keeps failing reloads the page once, then shows the error", async () => {
    const { page, script } = await openApp(() => true);
    await page.waitForFunction(() => document.body.hasAttribute("data-error"), null, {
      timeout: 15_000,
    });
    expect(await page.getAttribute("body", "data-error")).toContain("Failed to fetch");
    expect(script.pageLoads()).toBe(2);
    await new Promise((done) => setTimeout(done, 300));
    expect(script.pageLoads()).toBe(2);
    await page.close();
  });
});
