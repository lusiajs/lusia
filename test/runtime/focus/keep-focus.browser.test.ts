import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { fileURLToPath } from "node:url";

// Tab order and focus need a real browser.
const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;
afterAll(() => browser?.close());

const MODULE = fileURLToPath(new URL("../../../src/runtime/focus/keep-focus.ts", import.meta.url));

const PAGE = `<button id="open">Open</button>
<div id="menu">
  <button id="close">Close</button>
  <input type="hidden"><button disabled>No</button><button style="display:none">No</button>
  <input id="name">
  <a id="last" href="#x">Last</a>
</div>
<div id="inner"><button id="only">Only</button></div>
<div id="plain">Text</div>
<button id="after">After</button>`;

async function openPage(): Promise<Page> {
  const built = await Bun.build({ entrypoints: [MODULE], format: "esm" });
  const code = (await built.outputs[0]!.text()).replace(/export\s*\{[^}]*\};?/, "");
  const page = await browser!.newPage();
  await page.setContent(PAGE);
  await page.addScriptTag({ content: `${code}\nwindow.keepFocus = keepFocus; window.stops = {};` });
  await page.focus("#open");
  return page;
}

const start = (page: Page, id: string) =>
  page.evaluate(`stops.${id} = keepFocus(document.getElementById("${id}"))`);
const stop = (page: Page, id: string) => page.evaluate(`stops.${id}()`);
const focused = (page: Page) => page.evaluate(() => document.activeElement?.id);

suite("keepFocus", () => {
  test("focuses the first field, keeps Tab inside, and gives focus back", async () => {
    const page = await openPage();
    await start(page, "menu");
    expect(await focused(page)).toBe("name");
    const seen: (string | undefined)[] = [];
    for (const key of ["Tab", "Tab", "Shift+Tab", "Shift+Tab"]) {
      await page.keyboard.press(key);
      seen.push(await focused(page));
    }
    expect(seen).toEqual(["last", "close", "last", "name"]);
    await stop(page, "menu");
    expect(await focused(page)).toBe("open");
    await page.focus("#last");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("only");
  });

  test("the newest area wins, and closing it goes back to the one below", async () => {
    const page = await openPage();
    await start(page, "menu");
    await start(page, "inner");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("only");
    await stop(page, "inner");
    expect(await focused(page)).toBe("name");
  });

  test("an area with nothing to focus takes focus itself", async () => {
    const page = await openPage();
    await start(page, "plain");
    expect(await focused(page)).toBe("plain");
    await page.keyboard.press("Tab");
    expect(await focused(page)).toBe("plain");
  });

  test("leaves focus alone when the user already moved it", async () => {
    const page = await openPage();
    await start(page, "menu");
    await page.focus("#after");
    await stop(page, "menu");
    expect(await focused(page)).toBe("after");
  });
});
