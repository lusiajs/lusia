import { formatSize } from "#cli/log/size.ts";
import type { SizeReport, SizeRow } from "./types.ts";

export function parseReport(text: string): SizeReport {
  const value: unknown = JSON.parse(text);
  if (!isReport(value)) throw new Error("not a size report: run `bun run size --json` to make one");
  return value;
}

function isReport(value: unknown): value is SizeReport {
  if (typeof value !== "object" || value === null) return false;
  const report = value as Partial<SizeReport>;
  return typeof report.base === "string" && Array.isArray(report.rows) && report.rows.every(isRow);
}

function isRow(value: unknown): value is SizeRow {
  if (typeof value !== "object" || value === null) return false;
  const row = value as Partial<SizeRow>;
  return (
    typeof row.name === "string" &&
    typeof row.minified === "number" &&
    typeof row.gzip === "number" &&
    typeof row.extraGzip === "number"
  );
}

/** The gzip change since the earlier report, or "new" when the feature was not in it. */
export function gzipChange(row: SizeRow, previous: SizeReport): string {
  const earlier = previous.rows.find((other) => other.name === row.name);
  if (!earlier) return "new";
  const change = row.gzip - earlier.gzip;
  if (change === 0) return "0 B";
  return `${change > 0 ? "+" : "-"}${formatSize(Math.abs(change))}`;
}
