import { describe, expect, test } from "bun:test";
import type { Page } from "playwright";
import { browser, openPage } from "../fixtures/browser-page.ts";

const suite = browser ? describe : describe.skip;

// A 16px root font makes 5rem exactly 80px. #top sits inside that 80px, #low sits below it.
const PAGE = `
  <style>
    html { font-size: 16px; }
    body { margin: 0; }
    #top { position: absolute; top: 0; left: 0; width: 100px; height: 40px; opacity: 0; }
    #low { position: absolute; top: 200px; left: 0; width: 100px; height: 40px; opacity: 0; }
  </style>
  <div id="top"></div>
  <div id="low"></div>`;

suite("view margin in a real browser", () => {
  test("a rem margin of 5rem leaves the box inside the top 80px out and the lower box in", async () => {
    const page = await openPage(PAGE);
    const result = await page.evaluate(async () => {
      const play = { 0: { opacity: 0 }, 1: { opacity: 1 } };
      const options = { margin: { top: "5rem" }, amount: 0 };
      const on = (window as any).lusiaOn.VIEW;
      const animate = (window as any).lusiaAnimate;
      animate(document.getElementById("top"), () => ({ play, on, duration: 50, options }), [], []);
      animate(document.getElementById("low"), () => ({ play, on, duration: 50, options }), [], []);
      await new Promise((resolve) => setTimeout(resolve, 500));
      return {
        top: Number(getComputedStyle(document.getElementById("top")!).opacity),
        low: Number(getComputedStyle(document.getElementById("low")!).opacity),
      };
    });
    expect(result).toEqual({ top: 0, low: 1 });
    await page.close();
  });

  test("a rem side does not throw in the browser", async () => {
    const page = await openPage(PAGE);
    const error = await page.evaluate(() => {
      try {
        (window as any).lusiaAnimate(
          document.getElementById("low"),
          () => ({
            play: { 0: { opacity: 0 }, 1: { opacity: 1 } },
            on: (window as any).lusiaOn.VIEW,
            options: { margin: { top: "5rem" } },
          }),
          [],
          [],
        );
        return null;
      } catch (caught) {
        return String(caught);
      }
    });
    expect(error).toBeNull();
    await page.close();
  });
});
