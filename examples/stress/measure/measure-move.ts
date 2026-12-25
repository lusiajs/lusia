// Usage: bun examples/stress/measure/measure-move.ts [runs] [movers] [windowMs]
// Runs the ON.MOVE stress scenario in Chromium and prints frame-time statistics per run.
// Needs LUSIA_CHROMIUM (or Playwright's bundled Chromium).
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

const runs = Number(process.argv[2] ?? 5);
const movers = Number(process.argv[3] ?? 1000);
const windowMs = Number(process.argv[4] ?? 1000);
// A frame counts as slow when it takes longer than two 60 Hz frames.
const SLOW_MS = 33.4;

async function bundledPage(): Promise<string> {
  const entry = fileURLToPath(new URL("./page.ts", import.meta.url));
  const build = await Bun.build({
    entrypoints: [entry],
    format: "iife",
    target: "browser",
    plugins: [(await import("lusiajs/bun-plugin")).lusia({})],
  });
  if (!build.success) throw new Error(build.logs.map(String).join("\n"));
  return await build.outputs[0]!.text();
}

function percentile(sorted: number[], fraction: number): number {
  return sorted[Math.min(sorted.length - 1, Math.floor(fraction * (sorted.length - 1)))]!;
}

const bundle = await bundledPage();
const browser = await chromium.launch({ executablePath: process.env.LUSIA_CHROMIUM || undefined });
const rows: string[] = [];
try {
  for (let run = 1; run <= runs; run++) {
    const page = await browser.newPage();
    await page.setContent("<!doctype html><html><body></body></html>");
    await page.addScriptTag({ content: bundle });
    const intervals = await page.evaluate(
      ([count, ms]) => (window as any).measureFrames(count, ms),
      [movers, windowMs],
    );
    await page.close();
    const sorted = [...intervals].sort((a: number, b: number) => a - b);
    const median = percentile(sorted, 0.5);
    const p95 = percentile(sorted, 0.95);
    const slow = sorted.filter((ms) => ms > SLOW_MS).length / sorted.length;
    rows.push(
      `run ${run}: frames ${sorted.length}  median ${median.toFixed(1)} ms  p95 ${p95.toFixed(1)} ms  slow ${(slow * 100).toFixed(1)}%`,
    );
  }
} finally {
  await browser.close();
}
console.log(`ON.MOVE, ${movers} movers, ${windowMs} ms window, slow = frame over ${SLOW_MS} ms`);
console.log(rows.join("\n"));
