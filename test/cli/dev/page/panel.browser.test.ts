import { afterAll, describe, expect, test } from "bun:test";
import { chromium, type Browser } from "playwright";
import { cp, mkdir, mkdtemp, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const browser: Browser | null = await chromium
  .launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined })
  .catch(() => null);
const suite = browser ? describe : describe.skip;
afterAll(() => browser?.close());

const REPO = join(import.meta.dir, "../../../..");
const FIXTURE = join(import.meta.dir, "fixtures/slow-app");
const PORT = 41873;
const TEST_MS = 30_000;
// Slow spots in the first seconds of a page are not reported.
const QUIET_START_MS = 3100;

suite("performance panel", () => {
  test(
    "records a slow page change, and the terminal prints it too",
    async () => {
      const dir = await mkdtemp(join(tmpdir(), "lusia-panel-"));
      await cp(FIXTURE, dir, { recursive: true });
      await mkdir(join(dir, "node_modules"));
      await symlink(REPO, join(dir, "node_modules/lusiajs"), "dir");
      const command = ["bun", join(REPO, "src/cli/index.ts"), "dev", dir, "--port", String(PORT)];
      const server = Bun.spawn(command, { stdout: "ignore", stderr: "pipe" });
      let terminal = "";
      const reading = (async () => {
        const decoder = new TextDecoder();
        const stream = server.stderr.getReader();
        for (let part = await stream.read(); !part.done; part = await stream.read())
          terminal += decoder.decode(part.value);
      })();
      try {
        while (!terminal.includes(String(PORT))) await Bun.sleep(50);
        const page = await browser!.newPage();
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(`http://localhost:${PORT}/`);
        await page.locator("a").waitFor();
        await page.waitForTimeout(QUIET_START_MS);
        await page.keyboard.press("Alt+KeyP");
        await page.getByRole("button", { name: "Record" }).click();
        await page.locator("a").click();
        await page.locator("h1", { hasText: "Slow page" }).waitFor();
        await page.waitForTimeout(300);
        await page.getByRole("button", { name: "Stop" }).click();

        const panel = page.getByRole("dialog", { name: "Performance" });
        const text = await panel.innerText();
        expect(text).toMatch(/Page change\s+\/slow\s+\d{3} ms/);
        expect(text).toMatch(/\nsrc\/Slow\.lusia\s+1\d\d ms \(x1\)/);
        expect(text).toContain("fps");
        expect(errors).toEqual([]);
        expect(terminal).toMatch(/slow {2}page change \/slow {2}\d{3} ms/);
      } finally {
        server.kill();
        await reading;
        await rm(dir, { recursive: true, force: true });
      }
    },
    TEST_MS,
  );
});
