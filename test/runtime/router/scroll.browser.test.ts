import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { fileURLToPath } from "node:url";

// Hash scrolling needs real layout, so these run in Chromium with a sticky or fixed header.
const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser, reason: "" }))
  .catch((error: Error) => ({ browser: null, reason: error.message.split("\n")[0] }));
const browser: Browser | null = launch.browser;
afterAll(() => browser?.close());

const suite = browser ? describe : describe.skip;
const ORIGIN = "http://lusia.test";
const HEADER_HEIGHT = 60;

async function bundledScroll(): Promise<string> {
  const entry = fileURLToPath(new URL("./fixtures/scroll-entry.ts", import.meta.url));
  const build = await Bun.build({ entrypoints: [entry], format: "iife", target: "browser" });
  if (!build.success) throw new Error(build.logs.map(String).join("\n"));
  return await build.outputs[0]!.text();
}

const SCROLL_JS = await bundledScroll();

const FIXED_HEADER = `<header id="bar" style="position:fixed;top:0;left:0;right:0;height:${HEADER_HEIGHT}px;background:#222"></header>`;
const STICKY_HEADER = `<header id="bar" style="position:sticky;top:0;height:${HEADER_HEIGHT}px;background:#222"></header>`;
const TARGET = `<h2 id="target" style="margin:0;height:40px">Target</h2>`;

function spacer(height: number): string {
  return `<div style="height:${height}px"></div>`;
}

/** A page with `body`, served for any path, with the scroll bundle inline. */
async function openPage(body: string, extra = ""): Promise<Page> {
  const html = `<!doctype html><html><head><meta charset="utf-8"><style>html{overflow-anchor:none}</style></head><body>${body}<script>${SCROLL_JS}${extra}</script></body></html>`;
  const page = await browser!.newPage({ viewport: { width: 800, height: 600 } });
  await page.route(`${ORIGIN}/**`, (route) =>
    route.fulfill({ contentType: "text/html", body: html }),
  );
  await page.goto(`${ORIGIN}/`);
  return page;
}

async function landOn(page: Page, hash: string): Promise<void> {
  await page.evaluate((next) => {
    history.replaceState(null, "", next);
    (window as any).lusiaScroll.scrollToHash();
  }, hash);
}

function targetTop(page: Page): Promise<number> {
  return page.evaluate(() => document.getElementById("target")!.getBoundingClientRect().top);
}

function wait(page: Page, ms: number): Promise<void> {
  return page.evaluate((time) => new Promise<void>((done) => setTimeout(done, time)), ms);
}

suite("hash scrolling in Chromium", () => {
  test("lands on a target below the fold under a fixed header", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await landOn(page, "#target");
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("measures a sticky header that covers the top of the page", async () => {
    const page = await openPage(`${STICKY_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await landOn(page, "#target");
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("trusts a CSS scroll-padding-top over measuring the header", async () => {
    const page = await openPage(
      `<style>html{scroll-padding-top:200px}</style>${spacer(2000)}${TARGET}${spacer(2000)}`,
    );
    await landOn(page, "#target");
    expect(await targetTop(page)).toBeCloseTo(200, -1);
    await page.close();
  });

  test("waits for a target that mounts 300ms later", async () => {
    const page = await openPage(
      `${FIXED_HEADER}${spacer(2000)}<div id="slot"></div>${spacer(2000)}`,
    );
    await page.evaluate(
      (markup) =>
        setTimeout(
          () => document.getElementById("slot")!.insertAdjacentHTML("beforeend", markup),
          300,
        ),
      TARGET,
    );
    await landOn(page, "#target");
    await wait(page, 600);
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("keeps the target under the header while content above it grows", async () => {
    const page = await openPage(
      `${FIXED_HEADER}${spacer(1000)}${spacer(1000)}${TARGET}${spacer(2000)}`,
    );
    await landOn(page, "#target");
    await page.evaluate(() => {
      document
        .querySelector("div")!
        .after(Object.assign(document.createElement("div"), { style: "height:400px" }));
    });
    await wait(page, 300);
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("keeps the target in place when an image above it loads late", async () => {
    const svg = encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"></svg>',
    );
    const page = await openPage(
      `${FIXED_HEADER}${spacer(1500)}<img id="pic" style="display:block;width:300px">${spacer(1000)}${TARGET}${spacer(2000)}`,
    );
    await landOn(page, "#target");
    await page.evaluate((src) => {
      document.getElementById("pic")!.setAttribute("src", src);
    }, `data:image/svg+xml,${svg}`);
    await wait(page, 300);
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("a key press during the hold stops it", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await landOn(page, "#target");
    await page.keyboard.press("ArrowDown");
    await wait(page, 300);
    const before = await targetTop(page);
    await page.evaluate(() => {
      document.body.prepend(
        Object.assign(document.createElement("div"), { style: "height:400px" }),
      );
    });
    await wait(page, 300);
    expect(await targetTop(page)).toBeCloseTo(before + 400, -1);
    await page.close();
  });

  test("a wheel during the wait stops the wait", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${spacer(2000)}`);
    await page.mouse.move(400, 300);
    await landOn(page, "#target");
    await page.mouse.wheel(0, 100);
    await wait(page, 100);
    const scrolled = await page.evaluate(() => window.scrollY);
    await page.evaluate((markup) => document.body.insertAdjacentHTML("beforeend", markup), TARGET);
    await wait(page, 300);
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(scrolled, -1);
    await page.close();
  });

  test("a new hash cancels the wait for the old one", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(4000)}`);
    await landOn(page, "#never");
    await landOn(page, "#target");
    await wait(page, 50);
    const landed = await page.evaluate(() => window.scrollY);
    await page.evaluate(() => {
      const never = document.createElement("div");
      never.id = "never";
      never.style.height = "10px";
      document.body.append(never);
    });
    await wait(page, 300);
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(landed, -1);
    await page.close();
  });

  test("lands at once under scroll-behavior smooth", async () => {
    const page = await openPage(
      `<style>html{scroll-behavior:smooth}</style>${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`,
    );
    const top = await page.evaluate(() => {
      history.replaceState(null, "", "#target");
      (window as any).lusiaScroll.scrollToHash();
      return document.getElementById("target")!.getBoundingClientRect().top;
    });
    expect(top).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("lands at once with prefers-reduced-motion", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await page.emulateMedia({ reducedMotion: "reduce" });
    const top = await page.evaluate(() => {
      history.replaceState(null, "", "#target");
      (window as any).lusiaScroll.scrollToHash();
      return document.getElementById("target")!.getBoundingClientRect().top;
    });
    expect(top).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });

  test("back to a page with no hash keeps the position the browser restored", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await page.evaluate(() => {
      history.replaceState(null, "", "/first");
      window.scrollTo(0, 900);
      history.pushState(null, "", "/second#target");
      (window as any).lusiaScroll.scrollToHash();
    });
    await page.evaluate(() => history.back());
    await wait(page, 300);
    expect(await page.evaluate(() => window.scrollY)).toBeCloseTo(900, -1);
    await page.close();
  });

  test("a scroll with no user input does not stop the hold", async () => {
    const page = await openPage(`${FIXED_HEADER}${spacer(2000)}${TARGET}${spacer(2000)}`);
    await landOn(page, "#target");
    await page.evaluate(() => window.scrollTo(0, window.scrollY + 1));
    await page.evaluate(() => {
      document.body.prepend(
        Object.assign(document.createElement("div"), { style: "height:200px" }),
      );
    });
    await wait(page, 300);
    expect(await targetTop(page)).toBeCloseTo(HEADER_HEIGHT, -1);
    await page.close();
  });
});
