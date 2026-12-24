import { alignRows } from "#cli/build/report.ts";
import { formatSize } from "#cli/log/size.ts";
import { gzipChange } from "./compare.ts";
import type { SizeMeasure, SizeReport, SizeRow } from "./types.ts";

export function buildReport(measures: SizeMeasure[], base: string): SizeReport {
  const baseMeasure = measures.find((measure) => measure.name === base);
  if (!baseMeasure) throw new Error(`no measure for the base app "${base}"`);
  const rows: SizeRow[] = measures.map((measure) => ({
    ...measure,
    extraGzip: measure.gzip - baseMeasure.gzip,
  }));
  const baseRow = rows.filter((row) => row.name === base);
  const others = rows
    .filter((row) => row.name !== base)
    .sort((first, second) => second.extraGzip - first.extraGzip);
  return { base, rows: [...baseRow, ...others] };
}

export function formatSizeTable(report: SizeReport, previous?: SizeReport): string {
  const header = ["Feature", "Minified", "Gzip", "Extra gzip"];
  if (previous) header.push("Gzip change");
  const body = report.rows.map((row) => {
    const extra = row.name === report.base ? "-" : formatSize(row.extraGzip);
    const cells = [row.name, formatSize(row.minified), formatSize(row.gzip), extra];
    if (previous) cells.push(gzipChange(row, previous));
    return cells;
  });
  const lines = alignRows([header, ...body]);
  return [lines[0], "-".repeat(lines[0]!.length), ...lines.slice(1)].join("\n");
}
