import { readFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { parseReport } from "./compare.ts";
import { measureFeatures } from "./measure.ts";
import { FEATURES, BASE_NAME } from "./features/index.ts";
import { buildReport, formatSizeTable } from "./table.ts";

const WORK_ROOT = fileURLToPath(new URL("../../node_modules/.cache/lusia/size", import.meta.url));

async function main(): Promise<void> {
  const { values } = parseArgs({
    args: Bun.argv.slice(2),
    options: {
      json: { type: "boolean", default: false },
      compare: { type: "string" },
    },
    strict: true,
  });
  const previous = values.compare ? parseReport(await readFile(values.compare, "utf8")) : undefined;
  const measures = await measureFeatures(FEATURES, WORK_ROOT);
  const report = buildReport(measures, BASE_NAME);
  const output = values.json ? JSON.stringify(report, null, 2) : formatSizeTable(report, previous);
  process.stdout.write(`${output}\n`);
}

await main();
