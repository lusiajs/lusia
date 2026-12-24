import { describe, expect, test } from "bun:test";
import { browser, openPage } from "../fixtures/browser-page.ts";

const suite = browser ? describe : describe.skip;

// Rows sit far down the page, so a glide from the page corner would be seen as a row drawn in the hero.
const LIST = `
  <style>
    body { margin: 0; }
    #spacer { height: 3000px; }
    #list { position: relative; width: 300px; }
    .row { height: 40px; }
  </style>
  <div id="spacer"></div>
  <div id="list"></div>`;

/** Each frame, every row's drawn top against its slot in the list, which the transforms do not move. */
async function sampleRows(page: Awaited<ReturnType<typeof openPage>>, action: string) {
  return await page.evaluate(async (actionText: string) => {
    const list = document.getElementById("list")!;
    const rows = () => Array.from(list.querySelectorAll<HTMLElement>(".row"));
    const slotTop = (row: HTMLElement) => list.getBoundingClientRect().top + row.offsetTop;
    const value = { on: (window as any).lusiaOn.MOVE, duration: 300 };
    const frames: Array<{ worst: number; moving: number }> = [];

    const sample = () => {
      let worst = 0;
      let moving = 0;
      for (const row of rows()) {
        const drift = Math.abs(row.getBoundingClientRect().top - slotTop(row));
        worst = Math.max(worst, drift);
        if (row.style.translate !== "") moving++;
      }
      frames.push({ worst, moving });
    };

    let running = true;
    const tick = () => {
      sample();
      if (running) requestAnimationFrame(tick);
    };

    if (actionText === "add") {
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < 50; i++) {
        const row = document.createElement("div");
        row.className = "row";
        row.textContent = `row ${i}`;
        (window as any).lusiaAnimate(row, () => value, [], []);
        fragment.appendChild(row);
      }
      requestAnimationFrame(tick);
      list.appendChild(fragment);
      await new Promise((resolve) => setTimeout(resolve, 600));
    } else {
      requestAnimationFrame(tick);
      [...rows()].reverse().forEach((row) => list.appendChild(row));
      await new Promise((resolve) => setTimeout(resolve, 600));
    }
    running = false;
    const settled = rows().every(
      (row) => Math.abs(row.getBoundingClientRect().top - slotTop(row)) < 1,
    );
    return { frames, settled };
  }, action);
}

suite("ON.MOVE rows added far down the page", () => {
  test("no row is ever drawn away from its slot after it is added", async () => {
    const page = await openPage(LIST);
    try {
      const { frames, settled } = await sampleRows(page, "add");
      expect(frames.length).toBeGreaterThan(10);
      for (const frame of frames) expect(frame.worst).toBeLessThan(1);
      expect(settled).toBe(true);
    } finally {
      await page.close();
    }
  });

  test("reordering existing rows still glides them to their new slots", async () => {
    const page = await openPage(LIST);
    try {
      await page.evaluate(() => {
        const list = document.getElementById("list")!;
        for (let i = 0; i < 6; i++) {
          const row = document.createElement("div");
          row.className = "row";
          list.appendChild(row);
          (window as any).lusiaAnimate(row, () => ({ on: (window as any).lusiaOn.MOVE }), [], []);
        }
      });
      await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 300)));
      const { frames, settled } = await sampleRows(page, "reorder");
      expect(frames.some((frame) => frame.moving > 0)).toBe(true);
      expect(frames.some((frame) => frame.worst > 1)).toBe(true);
      expect(settled).toBe(true);
    } finally {
      await page.close();
    }
  });
});
