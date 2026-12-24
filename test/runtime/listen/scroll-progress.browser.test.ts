import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { fileURLToPath } from "node:url";

// Scroll sizes need a real browser.
const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;
afterAll(() => browser?.close());

const RUNTIME = fileURLToPath(new URL("../../../src/runtime/index.ts", import.meta.url));

const PAGE = `<!doctype html><body style="margin:0">
<div id="box" style="height:100px;overflow:auto"><div id="inner" style="height:300px"></div></div>
<div id="tall" style="height:3000px"></div></body>`;

async function openPage(): Promise<Page> {
  const built = await Bun.build({ entrypoints: [RUNTIME], format: "esm" });
  const code = (await built.outputs[0]!.text()).replace(
    /export\s*\{([^}]*)\};?\s*$/,
    (_, names) => {
      const entries = names.split(",").map((name: string) => name.trim().split(" as "));
      const pairs = entries.map(([local, name]: string[]) => `${name ?? local}: ${local}`);
      return `window.lusia = { ${pairs.join(", ")} };`;
    },
  );
  const page = await browser!.newPage({ viewport: { width: 800, height: 600 } });
  await page.setContent(PAGE);
  await page.addScriptTag({ content: `(() => { ${code} })()` });
  await page.evaluate(`
    window.seen = { page: [], box: [] };
    const box = document.getElementById("box");
    const { listen, EVENT } = lusia;
    window.stops = [
      listen(window, EVENT.SCROLL, ({ progress }) => seen.page.push(progress)),
      listen(box, EVENT.SCROLL, ({ progress }) => seen.box.push(progress)),
    ];
  `);
  return page;
}

/** Runs the code, waits for two frames, then gives what was seen since the last call. */
async function seenAfter(page: Page, code: string): Promise<{ page: number[]; box: number[] }> {
  await page.evaluate(code);
  await page.waitForTimeout(100);
  return page.evaluate(`(() => { const now = seen; seen = { page: [], box: [] }; return now; })()`);
}

suite("EVENT.SCROLL on the page and on a box", () => {
  test("gives 0 to 1, once at the start and then on each update", async () => {
    const page = await openPage();
    expect(await seenAfter(page, "0")).toEqual({ page: [0], box: [0] });
    expect(await seenAfter(page, "box.scrollTop = 100")).toEqual({ page: [], box: [0.5] });
    expect(await seenAfter(page, "scrollTo(0, 1e6)")).toEqual({ page: [1], box: [] });
    // Taller content moves the end further away.
    expect(await seenAfter(page, "inner.style.height = '500px'")).toEqual({
      page: [],
      box: [0.25],
    });
    await page.setViewportSize({ width: 800, height: 400 });
    const resized = await seenAfter(page, "0");
    expect(resized.page[0]).toBeCloseTo(2500 / 2700, 2);
    expect(await seenAfter(page, "stops.forEach((stop) => stop()); scrollTo(0, 0)")).toEqual({
      page: [],
      box: [],
    });
  });

  test("the options that followed one element are an error", async () => {
    const page = await openPage();
    const call = `(() => { try { lusia.listen(box, lusia.EVENT.SCROLL, () => {}, { start: 0 }); } catch (error) { return error.message; } })()`;
    expect(await page.evaluate(call)).toBe("listen() with EVENT.SCROLL has no start option");
  });
});
