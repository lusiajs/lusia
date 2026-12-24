import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { chromium, type Browser, type Page } from "playwright";
import { mkdtemp, readdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runBuild } from "#cli/build/build.ts";
import { cacheOf } from "#cli/args/settings.ts";

// Validation messages, focus and requestSubmit need a real browser.
const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;
const ORIGIN = "http://form.test";
const TEST_MS = 30_000;
let outdir = "";

beforeAll(async () => {
  if (!browser) return;
  outdir = await mkdtemp(join(tmpdir(), "lusia-form-"));
  const code = await runBuild({
    dir: join(import.meta.dir, "fixtures/form-app"),
    outdir,
    minify: false,
    cache: cacheOf({}, true),
    routes: { "/": "src/Signup.lusia" },
    fallbacks: {},
    env: {},
    mode: "production",
    name: "build",
    animate: {},
    ssr: false,
    lazy: { mode: "smart", prefetch: "idle" },
    quiet: true,
  } as Parameters<typeof runBuild>[0]);
  if (code !== 0) throw new Error("the form app did not build");
}, TEST_MS);

afterAll(async () => {
  await browser?.close();
  if (outdir) await rm(outdir, { recursive: true, force: true });
});

async function openForm(): Promise<Page> {
  const page = await browser!.newPage();
  await page.route(`${ORIGIN}/**`, async (route) => {
    const name = new URL(route.request().url()).pathname.slice(1);
    const file = (await readdir(outdir)).includes(name) ? name : "index.html";
    await route.fulfill({ path: join(outdir, file) });
  });
  await page.goto(ORIGIN);
  await page.locator("form").waitFor();
  return page;
}

const textOf = (page: Page, selector: string) => page.locator(selector).innerText();
const focused = (page: Page) =>
  page.evaluate(() => (document.activeElement as HTMLInputElement).name);

suite("form()", () => {
  test("shows errors after the first submit, then follows the typing", async () => {
    const page = await openForm();
    await page.fill("[name=email]", "ada");
    expect(await textOf(page, "#email-error")).toBe("");
    await page.click("#send");
    expect(await textOf(page, "#email-error")).toContain("@");
    expect(await textOf(page, "#age-error")).toBe("Too young");
    expect(await focused(page)).toBe("email");
    expect(await page.getAttribute("[name=email]", "aria-invalid")).toBe("true");
    await page.fill("[name=email]", "ada@example.com");
    expect(await textOf(page, "#email-error")).toBe("");
    expect(await textOf(page, "#age-error")).toBe("Too young");
    expect(await textOf(page, "#log")).toBe("");
  });

  test("sends typed values once, then says it is sent, and reset empties it", async () => {
    const page = await openForm();
    await page.fill("[name=email]", "ada@example.com");
    await page.fill("[name=age]", "36");
    await page.check("[name=news]");
    await page.check("[value=b]");
    await page.click("#send");
    expect(await page.isDisabled("#send")).toBe(true);
    await page.keyboard.press("Enter");
    await page.locator("#sent").waitFor();
    expect(JSON.parse(await textOf(page, "#log"))).toEqual([
      { email: "ada@example.com", age: 36, news: true, topics: ["b"], plan: "free" },
    ]);
    expect(await page.isDisabled("#send")).toBe(false);
    await page.click("#reset");
    expect(await page.inputValue("[name=email]")).toBe("");
    expect(await page.locator("#sent").count()).toBe(0);
  });

  test("a refused field and a failed send are shown", async () => {
    const page = await openForm();
    await page.fill("[name=age]", "36");
    await page.fill("[name=email]", "used@example.com");
    await page.click("#send");
    await page.locator("#email-error", { hasText: "Already used" }).waitFor();
    expect(await focused(page)).toBe("email");
    expect(await page.locator("#sent").count()).toBe(0);
    await page.fill("[name=email]", "crash@example.com");
    await page.click("#send");
    await page.locator("#failed", { hasText: "offline" }).waitFor();
    expect(await page.isDisabled("#send")).toBe(false);
  });
});
