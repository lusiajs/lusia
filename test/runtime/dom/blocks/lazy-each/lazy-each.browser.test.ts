import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";

// Row heights and scrolling need a real browser.
const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;
const ORIGIN = "http://rows.test";
const TEST_MS = 60_000;
let outdir = "";

beforeAll(async () => {
  if (!browser) return;
  outdir = await mkdtemp(join(tmpdir(), "lusia-rows-"));
  const code = await runBuild({
    dir: join(import.meta.dir, "fixtures/rows-app"),
    outdir,
    minify: false,
    cache: cacheOf({}, true),
    routes: { "/": "src/Page.lusia", "/table": "src/Table.lusia" },
    ssr: true,
    lazy: { mode: "smart", prefetch: "idle" },
    quiet: true,
  });
  if (code !== 0) throw new Error("the rows app did not build");
}, TEST_MS);

afterAll(async () => {
  await browser?.close();
  if (outdir) await rm(outdir, { recursive: true, force: true });
});

async function openPage(path: string): Promise<{ page: Page; errors: string[] }> {
  const page = await browser!.newPage({ viewport: { width: 800, height: 600 } });
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.route(`${ORIGIN}/**`, async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const file = (await readdir(outdir)).includes(name) && name.includes(".") ? name : "index.html";
    await route.fulfill({ path: join(outdir, file) });
  });
  await page.goto(ORIGIN + path);
  await page.waitForTimeout(500);
  return { page, errors };
}

interface Seen {
  count: number;
  ids: number[];
  /** The largest empty part of the box, in pixels. A row margin is 4. */
  gap: number;
  /** Where the first visible row is on the screen. */
  first: { id: number; top: number };
  labels: string[];
}

/** What a person sees in the box now. */
function seen(page: Page): Promise<Seen> {
  return page.evaluate(() => {
    const box = document.querySelector("#box")!.getBoundingClientRect();
    const all = [...document.querySelectorAll<HTMLElement>(".row")];
    const visible = all.filter((row) => {
      const { top, bottom } = row.getBoundingClientRect();
      return bottom > box.top && top < box.bottom;
    });
    let edge = box.top;
    let gap = 0;
    for (const row of visible) {
      const { top, bottom } = row.getBoundingClientRect();
      gap = Math.max(gap, top - edge);
      edge = bottom;
    }
    gap = Math.max(gap, box.bottom - edge);
    return {
      count: all.length,
      ids: visible.map((row) => Number(row.dataset.id)),
      gap,
      first: {
        id: Number(visible[0]?.dataset.id),
        top: Math.round(visible[0]?.getBoundingClientRect().top ?? NaN),
      },
      labels: visible.map((row) => row.textContent!.trim()),
    };
  });
}

function expectFull({ ids, gap, count }: Seen): void {
  expect(gap).toBeLessThanOrEqual(5);
  expect(count).toBeLessThan(150);
  ids.forEach((id, index) => expect(id).toBe(ids[0]! + index));
}

const scrollTo = (page: Page, top: number) =>
  page.evaluate((to) => void (document.querySelector("#box")!.scrollTop = to), top);

suite("EACH with lazy", () => {
  test(
    "100,000 rows of different heights: only the visible ones exist, at every place",
    async () => {
      const { page, errors } = await openPage("/");
      let now = await seen(page);
      expect(now.ids[0]).toBe(0);
      expectFull(now);
      for (const top of [500, 5000, 1_000_000, 3_000_000, 2_999_000, 300, 0]) {
        await scrollTo(page, top);
        await page.waitForTimeout(150);
        now = await seen(page);
        expectFull(now);
        expect(now.labels[0]).toBe(`${now.first.id}: ${now.first.id}`);
      }
      await scrollTo(page, 1e9);
      await page.waitForTimeout(400);
      now = await seen(page);
      expectFull(now);
      expect(now.ids.at(-1)).toBe(99_999);
      expect(errors).toEqual([]);
    },
    TEST_MS,
  );

  test(
    "scrolling up through rows that were never measured does not jump",
    async () => {
      const { page } = await openPage("/");
      await scrollTo(page, 2_000_000);
      await page.waitForTimeout(300);
      let before = (await seen(page)).first;
      await page.mouse.move(100, 100);
      for (let step = 0; step < 30; step++) {
        await page.mouse.wheel(0, -120);
        await page.waitForTimeout(60);
        const now = await seen(page);
        expectFull(now);
        const top = await page.evaluate(
          (id) => document.querySelector(`[data-id="${id}"]`)?.getBoundingClientRect().top,
          before.id,
        );
        expect(Math.abs(top! - (before.top + 120))).toBeLessThanOrEqual(2);
        before = now.first;
      }
    },
    TEST_MS,
  );

  test(
    "new rows above keep the reader's place, and an update of the list shows at once",
    async () => {
      const { page } = await openPage("/");
      await scrollTo(page, 50_000);
      await page.waitForTimeout(300);
      const before = await seen(page);
      await page.evaluate(() => {
        const { rows, make } = globalThis as unknown as {
          rows: { value: object[] };
          make: (id: number) => object;
        };
        rows.value = [...Array.from({ length: 500 }, (_, i) => make(200_000 + i)), ...rows.value];
      });
      const now = await seen(page);
      expect(now.first).toEqual(before.first);
      expect(now.labels[0]).toBe(`${before.first.id + 500}: ${before.first.id}`);
      expectFull(now);
      await page.evaluate(() => {
        const { rows } = globalThis as unknown as { rows: { value: object[] } };
        rows.value = rows.value.slice(0, 3);
      });
      await page.waitForTimeout(200);
      expect((await seen(page)).labels).toEqual(["0: 200000", "1: 200001", "2: 200002"]);
    },
    TEST_MS,
  );

  test(
    "a table on the page that scrolls",
    async () => {
      const { page, errors } = await openPage("/table");
      const cells = () => page.locator(".cell").allTextContents();
      expect((await cells())[0]).toBe("Row 0");
      expect((await cells()).length).toBeLessThan(200);
      await page.evaluate(() => window.scrollTo(0, 1e9));
      await page.waitForTimeout(300);
      await page.evaluate(() => window.scrollTo(0, 1e9));
      await page.waitForTimeout(300);
      expect((await cells()).at(-1)).toBe("Row 4999");
      const box = await page.locator("#after").boundingBox();
      expect(box!.y).toBeLessThan(600);
      expect(errors).toEqual([]);
    },
    TEST_MS,
  );
});
