import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { lusia } from "#bun-plugin/index.ts";

const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser }))
  .catch(() => ({ browser: null }));
const browser: Browser | null = launch.browser;
const suite = browser ? describe : describe.skip;

const SOURCE = `<script>
  import { variable } from "lusiajs";
  const url = variable("/slow-a.svg");
  window.setUrl = (next) => (url.value = next);
</script>
<div style="height: 10px"></div>
<img id="main" src={url} alt="Cat" width="40" height="40">
  <LOADING>
    <p class="wait">Loading</p>
  </LOADING>
  <FALLBACK>
    <p class="bad">Not found</p>
  </FALLBACK>
</img>
<div style="height: 5000px"></div>
<img id="far" src="/far.svg" loading="lazy" width="40" height="40">
  <LOADING><p class="far-wait">Loading</p></LOADING>
</img>
<img id="plain" src="/missing.svg" alt="plain">
  <LOADING><p class="plain-wait">Loading</p></LOADING>
</img>`;
const SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40"/></svg>';

let dir: string;
let script: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "lusia-image-"));
  await writeFile(join(dir, "App.lusia"), SOURCE);
  await writeFile(
    join(dir, "main.ts"),
    'import { attach } from "lusiajs";\nimport App from "./App.lusia";\nattach(App, document.body);\n',
  );
  const build = await Bun.build({
    entrypoints: [join(dir, "main.ts")],
    format: "iife",
    target: "browser",
    plugins: [
      {
        name: "runtime",
        setup(builder) {
          builder.onResolve({ filter: /^lusiajs(\/internal)?$/ }, ({ path }) => ({
            path: Bun.resolveSync(
              path.endsWith("internal") ? "#runtime/internal.ts" : "#runtime/index.ts",
              import.meta.dir,
            ),
          }));
        },
      },
      lusia({}),
    ],
  });
  script = await build.outputs[0]!.text();
});

afterAll(async () => {
  await browser?.close();
  await rm(dir, { recursive: true, force: true });
});

async function openPage(): Promise<{ page: Page; requests: string[]; release: () => void }> {
  const requests: string[] = [];
  let release = (): void => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  const page = await browser!.newPage();
  await page.route("http://app.test/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/")
      return route.fulfill({ contentType: "text/html", body: "<!doctype html><body></body>" });
    requests.push(path);
    if (path.startsWith("/slow")) await held;
    if (path.startsWith("/missing")) return route.fulfill({ status: 404, body: "" });
    return route.fulfill({ contentType: "image/svg+xml", body: SVG });
  });
  await page.goto("http://app.test/");
  await page.addScriptTag({ content: script });
  return { page, requests, release };
}

suite("an img with LOADING and FALLBACK", () => {
  test("waits, loads, starts again for a new src, and shows CATCH when it fails", async () => {
    const { page, release } = await openPage();
    try {
      expect(await page.locator(".wait").count()).toBe(1);
      expect(await page.locator("#main").isVisible()).toBe(false);
      release();
      await page.locator("#main").waitFor({ state: "visible" });
      expect(await page.locator(".wait").count()).toBe(0);

      await page.evaluate(() => (window as any).setUrl("/missing-b.svg"));
      await page.locator(".bad").waitFor();
      expect(await page.locator("#main").isVisible()).toBe(false);

      await page.evaluate(() => (window as any).setUrl("/good-c.svg"));
      await page.locator("#main").waitFor({ state: "visible" });
      expect(await page.locator(".bad, .wait").count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  test("a lazy image still waits for the screen, then loads", async () => {
    const { page, requests, release } = await openPage();
    try {
      release();
      await page.waitForTimeout(300);
      expect(requests).not.toContain("/far.svg");
      await page.locator(".far-wait").scrollIntoViewIfNeeded();
      await page.locator("#far").waitFor({ state: "visible" });
      expect(await page.locator(".far-wait").count()).toBe(0);
    } finally {
      await page.close();
    }
  });

  test("with no CATCH a failed image shows as the browser shows it", async () => {
    const { page } = await openPage();
    try {
      await page.locator(".plain-wait").waitFor({ state: "detached" });
      expect(await page.locator("#plain").isVisible()).toBe(true);
    } finally {
      await page.close();
    }
  });
});
