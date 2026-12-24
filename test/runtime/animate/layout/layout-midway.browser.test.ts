import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { fileURLToPath } from "node:url";

// What a glide does when it is interrupted, and what it ignores (issue #70).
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

// Four 40px rows under a 100px spacer, so the list starts at y = 100.
const LIST = `
  <style>
    body { margin: 0; }
    #spacer { height: 100px; }
    #list { position: relative; width: 300px; }
    .row { height: 40px; }
    .sheet { transform: translateX(30px); }
  </style>
  <div id="spacer"></div>
  <div id="list">
    <div class="row" id="r0"></div>
    <div class="row" id="r1"></div>
    <div class="row" id="r2"></div>
    <div class="row" id="r3"></div>
  </div>`;

suite("ON.MOVE glides", () => {
  test("a change mid-glide keeps the speed and bends to the new slot", async () => {
    const page = await openPage(LIST);
    try {
      const result = await page.evaluate(async () => {
        const list = document.getElementById("list")!;
        for (let i = 0; i < 4; i++) {
          const row = document.getElementById("r" + i)!;
          (window as any).lusiaAnimate(
            row,
            () => ({ on: (window as any).lusiaOn.MOVE, duration: 800 }),
            [],
            [],
          );
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
        const row = document.getElementById("r0")!;
        const tops: number[] = [];
        const loop = () => {
          tops.push(row.getBoundingClientRect().top);
          if (tops.length < 120) requestAnimationFrame(loop);
        };
        requestAnimationFrame(loop);
        list.appendChild(row);
        await new Promise((resolve) => setTimeout(resolve, 300));
        const retargetAt = tops.length;
        list.insertBefore(row, document.getElementById("r1"));
        await new Promise((resolve) => setTimeout(resolve, 1200));
        return { tops, retargetAt, final: row.getBoundingClientRect().top };
      });
      const steps = result.tops.slice(1).map((top, i) => Math.abs(top - result.tops[i]!));
      // The sample on the retarget frame still reads the old translate, so the steps after it are counted from the next frame.
      const before = steps.slice(result.retargetAt - 5, result.retargetAt - 1);
      const after = steps.slice(result.retargetAt + 1, result.retargetAt + 4);
      const meanBefore = before.reduce((sum, step) => sum + step, 0) / before.length;
      const meanAfter = after.reduce((sum, step) => sum + step, 0) / after.length;
      expect(meanBefore).toBeGreaterThan(1);
      expect(meanAfter).toBeGreaterThan(meanBefore / 2);
      // It never runs far past the slots of the list, and it ends exactly on its new one.
      expect(Math.max(...result.tops)).toBeLessThan(300);
      expect(Math.round(result.final)).toBe(100);
    } finally {
      await page.close();
    }
  });

  test("midway is ignored by a layout glide", async () => {
    const page = await openPage(LIST);
    try {
      const result = await page.evaluate(async () => {
        const list = document.getElementById("list")!;
        const midway = { mode: (window as any).lusiaMidway.JUMP_TO_END };
        for (let i = 0; i < 4; i++) {
          const row = document.getElementById("r" + i)!;
          (window as any).lusiaAnimate(
            row,
            () => ({ on: (window as any).lusiaOn.MOVE, duration: 800, midway }),
            [],
            [],
          );
        }
        await new Promise((resolve) => setTimeout(resolve, 100));
        const row = document.getElementById("r0")!;
        list.appendChild(row);
        await new Promise((resolve) => setTimeout(resolve, 300));
        const before = row.getBoundingClientRect().top;
        list.insertBefore(row, document.getElementById("r1"));
        // One frame after the change: a midway that worked would jump to the new slot (y = 100) at once.
        const afterOneFrame = await new Promise<number>((resolve) =>
          requestAnimationFrame(() =>
            requestAnimationFrame(() => resolve(row.getBoundingClientRect().top)),
          ),
        );
        return { before, afterOneFrame };
      });
      expect(Math.abs(result.afterOneFrame - result.before)).toBeLessThan(10);
      expect(result.afterOneFrame).toBeGreaterThan(100);
    } finally {
      await page.close();
    }
  });

  test("a duration read from a variable is read at each glide", async () => {
    const page = await openPage(LIST);
    try {
      const elapsed = await page.evaluate(async () => {
        const list = document.getElementById("list")!;
        (window as any).speed = 800;
        const row = document.getElementById("r0")!;
        (window as any).lusiaAnimate(
          row,
          () => ({ on: (window as any).lusiaOn.MOVE, duration: (window as any).speed }),
          [],
          [],
        );
        await new Promise((resolve) => setTimeout(resolve, 100));
        // Updated after bind: the glide takes about 100 ms and not 800 ms.
        (window as any).speed = 100;
        const start = performance.now();
        list.appendChild(row);
        // The row is at its layout slot until the glide writes its first frame, so the check waits for that.
        await new Promise((resolve) => setTimeout(resolve, 50));
        await new Promise<void>((resolve) => {
          const loop = () => {
            const drawn = row.getBoundingClientRect().top;
            if (Math.abs(drawn - 220) < 1) resolve();
            else requestAnimationFrame(loop);
          };
          requestAnimationFrame(loop);
        });
        return performance.now() - start;
      });
      expect(elapsed).toBeLessThan(500);
    } finally {
      await page.close();
    }
  });

  test("an own transform, inline or in a stylesheet, stays on the row during the glide", async () => {
    const page = await openPage(LIST);
    try {
      for (const id of ["r2", "r3"]) {
        const result = await page.evaluate(async (id) => {
          const list = document.getElementById("list")!;
          const row = document.getElementById(id)!;
          if (id === "r2") row.style.transform = "translateX(30px)";
          else row.classList.add("sheet");
          (window as any).lusiaAnimate(
            row,
            () => ({ on: (window as any).lusiaOn.MOVE, duration: 400 }),
            [],
            [],
          );
          await new Promise((resolve) => setTimeout(resolve, 100));
          const lefts: number[] = [];
          const loop = () => {
            lefts.push(row.getBoundingClientRect().left - list.getBoundingClientRect().left);
            if (lefts.length < 60) requestAnimationFrame(loop);
          };
          requestAnimationFrame(loop);
          list.insertBefore(row, list.firstElementChild);
          await new Promise((resolve) => setTimeout(resolve, 700));
          return {
            lefts,
            final: row.getBoundingClientRect().top - list.getBoundingClientRect().top,
          };
        }, id);
        for (const left of result.lefts) expect(Math.round(left)).toBe(30);
        expect(Math.round(result.final)).toBe(0);
      }
    } finally {
      await page.close();
    }
  });

  test("a nested mover keeps its place inside a parent that moves", async () => {
    for (const parentStyle of ["position: relative;", ""]) {
      const page = await openPage(`
        <style>
          body { margin: 0; }
          #list { position: relative; width: 300px; }
          .row { height: 40px; }
          #parent { ${parentStyle} height: 120px; padding-top: 20px; background: #eee; }
          #child { height: 30px; background: #888; }
        </style>
        <div id="list"><div class="row" id="top"></div><div id="parent"><div id="child"></div></div></div>`);
      try {
        const offsets = await page.evaluate(async () => {
          const list = document.getElementById("list")!;
          const parent = document.getElementById("parent")!;
          const child = document.getElementById("child")!;
          (window as any).lusiaAnimate(
            parent,
            () => ({ on: (window as any).lusiaOn.MOVE, duration: 400 }),
            [],
            [],
          );
          (window as any).lusiaAnimate(
            child,
            () => ({ on: (window as any).lusiaOn.MOVE, duration: 400 }),
            [],
            [],
          );
          await new Promise((resolve) => setTimeout(resolve, 100));
          const samples: number[] = [];
          const loop = () => {
            samples.push(child.getBoundingClientRect().top - parent.getBoundingClientRect().top);
            if (samples.length < 120) requestAnimationFrame(loop);
          };
          requestAnimationFrame(loop);
          list.insertBefore(document.createElement("div"), document.getElementById("top"));
          await new Promise((resolve) => setTimeout(resolve, 800));
          return samples;
        });
        for (const offset of offsets) expect(Math.round(offset)).toBe(20);
      } finally {
        await page.close();
      }
    }
  });
});
