import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { fileURLToPath } from "node:url";

// An element that is detached and attached again starts its glide from its new place, not the page corner.
const launch = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .then((browser) => ({ browser, reason: "" }))
  .catch((error: Error) => ({ browser: null, reason: error.message.split("\n")[0] }));
const browser: Browser | null = launch.browser;
afterAll(() => browser?.close());

const suite = browser ? describe : describe.skip;

async function bundledRuntime(): Promise<string> {
  const entry = fileURLToPath(new URL("../fixtures/limits-entry.ts", import.meta.url));
  const build = await Bun.build({ entrypoints: [entry], format: "iife", target: "browser" });
  if (!build.success) throw new Error(build.logs.map(String).join("\n"));
  return await build.outputs[0]!.text();
}

async function openPage(markup: string): Promise<Page> {
  const page = await browser!.newPage();
  await page.setContent(`<!doctype html><html><body>${markup}</body></html>`);
  await page.addScriptTag({ content: await bundledRuntime() });
  return page;
}

const LIST = `
  <style>
    body { margin: 0; }
    #spacer { height: 100px; }
    #list { position: relative; width: 300px; }
    .row { height: 40px; }
  </style>
  <div id="spacer"></div>
  <div id="list">
    <div class="row" id="r0"></div>
    <div class="row" id="r1"></div>
    <div class="row" id="r2"></div>
    <div class="row" id="r3"></div>
  </div>`;

suite("ON.MOVE element detached and attached again", () => {
  test("starts at its new place, without a glide in from the page corner", async () => {
    const page = await openPage(LIST);
    try {
      const tops = await page.evaluate(async () => {
        const list = document.getElementById("list")!;
        const row = document.getElementById("r0")!;
        (window as any).lusiaAnimate(
          row,
          () => ({ on: (window as any).lusiaOn.MOVE, duration: 300 }),
          [],
          [],
        );
        await new Promise((resolve) => setTimeout(resolve, 100));
        row.remove();
        await new Promise((resolve) => setTimeout(resolve, 300));
        list.appendChild(row);
        const samples: number[] = [];
        const loop = () => {
          samples.push(row.getBoundingClientRect().top);
          if (samples.length < 40) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
        await new Promise((resolve) => setTimeout(resolve, 600));
        return samples;
      });
      // Before the fix the row glided in from the page corner (y near 0).
      for (const top of tops) expect(Math.round(top)).toBe(220);
    } finally {
      await page.close();
    }
  });
});
