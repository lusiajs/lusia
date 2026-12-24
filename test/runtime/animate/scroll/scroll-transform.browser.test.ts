import { describe, expect, test } from "bun:test";
import type { Page } from "playwright";
import { browser, openPage } from "../fixtures/browser-page.ts";

const suite = browser ? describe : describe.skip;

// Two items side by side at the same page height. Only `#moved` translates itself, far down the page.
const STAGE = `
  <style>
    body { margin: 0; }
    #spacer { height: 600px; }
    #stage { display: flex; gap: 40px; height: 100px; }
    .item { width: 200px; height: 100px; background: #888; }
    #tail { height: 3000px; }
  </style>
  <div id="spacer"></div>
  <div id="stage"><div id="still" class="item"></div><div id="moved" class="item"></div></div>
  <div id="tail"></div>`;

const POSITIONS = [0, 300, 600, 900, 1200, 600, 300];

/** Scrolls to each position, waits for the frames that follow, and reads both items' progress. */
async function progressAt(page: Page) {
  return await page.evaluate(async (positions: number[]) => {
    const twoFrames = () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      );
    const still = document.getElementById("still")!;
    const moved = document.getElementById("moved")!;
    (window as any).lusiaAnimate(still, () => value(), [], []);
    (window as any).lusiaAnimate(moved, () => movedValue(), [], []);
    const samples: Array<{ y: number; still: number; moved: number; translate: string }> = [];
    for (const y of positions) {
      window.scrollTo(0, y);
      await twoFrames();
      samples.push({
        y,
        still: Number(still.style.opacity),
        moved: Number(moved.style.opacity),
        translate: moved.style.translate,
      });
    }
    return samples;

    function value() {
      return {
        on: (window as any).lusiaOn.SCROLL,
        play: { 0: { opacity: 0 }, 1: { opacity: 1 } },
      };
    }
    function movedValue() {
      return {
        on: (window as any).lusiaOn.SCROLL,
        play: {
          0: { opacity: 0, translate: "0px 0px" },
          1: { opacity: 1, translate: "0px 500px" },
        },
      };
    }
  }, POSITIONS);
}

suite("ON.SCROLL progress ignores the item's own transform", () => {
  test("an item that translates itself shows the same progress as an untouched sibling", async () => {
    const page = await openPage(STAGE);
    try {
      const samples = await progressAt(page);
      const middle = samples.filter((sample) => sample.still > 0.1 && sample.still < 0.9);
      expect(middle.length).toBeGreaterThanOrEqual(2);
      expect(samples.some((sample) => sample.translate !== "")).toBe(true);
      for (const sample of samples) {
        expect(sample.moved).toBeCloseTo(sample.still, 2);
      }
    } finally {
      await page.close();
    }
  });

  test("the same scroll position always gives the same progress", async () => {
    const page = await openPage(STAGE);
    try {
      const samples = await progressAt(page);
      const first = samples.find((sample) => sample.y === 600)!;
      const again = samples.filter((sample) => sample.y === 600)[1]!;
      expect(again.moved).toBeCloseTo(first.moved, 5);
      expect(again.still).toBeCloseTo(first.still, 5);
    } finally {
      await page.close();
    }
  });
});
