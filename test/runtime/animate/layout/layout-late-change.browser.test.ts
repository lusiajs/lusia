import { afterAll, expect, test } from "bun:test";
import { browser, openPage } from "../fixtures/browser-page.ts";

afterAll(() => browser?.close());

const LIST = `
  <style>body { margin: 0 } .row { height: 40px }</style>
  <div id="list"><div class="row" id="gone"></div><div class="row" id="stays"></div></div>`;

// A leave animation removes its row inside an animation frame, after the page's own frame code may have run.
test.skipIf(!browser)("a row removed inside a frame never shows its new place first", async () => {
  const page = await openPage(LIST);
  try {
    const tops = await page.evaluate(async () => {
      const { lusiaAnimate, lusiaOn } = window as any;
      const stays = document.getElementById("stays")!;
      lusiaAnimate(stays, () => ({ on: lusiaOn.MOVE, duration: 200 }), [], []);
      await new Promise((resolve) => setTimeout(resolve, 100));

      const painted: number[] = [];
      const afterPaint = new MessageChannel();
      afterPaint.port1.onmessage = () => painted.push(stays.getBoundingClientRect().top);
      let frames = 0;
      await new Promise<void>((done) => {
        const frame = () => {
          if (++frames === 3) document.getElementById("gone")!.remove();
          afterPaint.port2.postMessage(null);
          if (frames < 40) requestAnimationFrame(frame);
          else setTimeout(done, 50);
        };
        requestAnimationFrame(frame);
      });
      return painted;
    });
    expect(tops[0]).toBe(40);
    expect(tops.at(-1)).toBe(0);
    for (let i = 1; i < tops.length; i++) expect(tops[i]!).toBeLessThanOrEqual(tops[i - 1]! + 0.01);
  } finally {
    await page.close();
  }
});
