import type { FileRow } from "#cli/build/report.ts";
import type { SizeMeasure } from "./types.ts";

/** Sums the JS files only. Each file is gzipped on its own, as the build report does. */
export function countJs(rows: FileRow[]): Omit<SizeMeasure, "name"> {
  return rows
    .filter((row) => row.path.endsWith(".js"))
    .reduce(
      (total, row) => ({
        minified: total.minified + row.size,
        gzip: total.gzip + row.gzip,
      }),
      { minified: 0, gzip: 0 },
    );
}
