import { describe, expect, test } from "bun:test";
import { parseReport, gzipChange } from "../../../scripts/size/compare.ts";
import { buildReport, formatSizeTable } from "../../../scripts/size/table.ts";
import type { SizeMeasure } from "../../../scripts/size/types.ts";

const MEASURES: SizeMeasure[] = [
  { name: "base", minified: 1000, gzip: 500 },
  { name: "IF", minified: 1300, gzip: 600 },
  { name: "animate", minified: 4000, gzip: 2000 },
  { name: "FOR", minified: 1100, gzip: 520 },
];

describe("buildReport", () => {
  test("puts the base first, then sorts by extra gzip, largest first", () => {
    const report = buildReport(MEASURES, "base");
    expect(report.rows.map((row) => row.name)).toEqual(["base", "animate", "IF", "FOR"]);
    expect(report.rows.map((row) => row.extraGzip)).toEqual([0, 1500, 100, 20]);
  });

  test("fails when the base app has no measure", () => {
    expect(() => buildReport(MEASURES, "routes")).toThrow('no measure for the base app "routes"');
  });
});

describe("formatSizeTable", () => {
  test("has a header, a rule and one line per feature with no total line", () => {
    const lines = formatSizeTable(buildReport(MEASURES, "base")).split("\n");
    expect(lines[0]).toContain("Extra gzip");
    expect(lines[1]).toMatch(/^-+$/);
    expect(lines).toHaveLength(2 + MEASURES.length);
    expect(lines[2]!.startsWith("base")).toBe(true);
    expect(lines[3]!.startsWith("animate")).toBe(true);
  });

  test("adds a gzip change column when an earlier report is given", () => {
    const current = buildReport(MEASURES, "base");
    const earlier = buildReport(
      [
        { name: "base", minified: 1000, gzip: 500 },
        { name: "IF", minified: 1300, gzip: 500 },
      ],
      "base",
    );
    const lines = formatSizeTable(current, earlier).split("\n");
    expect(lines[0]).toContain("Gzip change");
    expect(lines.find((line) => line.startsWith("IF"))).toContain("+100 B");
    expect(lines.find((line) => line.startsWith("animate"))).toContain("new");
  });
});

describe("gzipChange", () => {
  const earlier = buildReport([{ name: "base", minified: 1000, gzip: 1024 }], "base");

  test("shows a signed difference in size", () => {
    const row = { name: "base", minified: 1000, gzip: 2048, extraGzip: 0 };
    expect(gzipChange(row, earlier)).toBe("+1.0 KB");
    expect(gzipChange({ ...row, gzip: 512 }, earlier)).toBe("-512 B");
  });

  test("shows 0 B when the size did not change, and new when the feature was not there", () => {
    const row = { name: "base", minified: 1000, gzip: 1024, extraGzip: 0 };
    expect(gzipChange(row, earlier)).toBe("0 B");
    expect(gzipChange({ ...row, name: "IF" }, earlier)).toBe("new");
  });
});

describe("parseReport", () => {
  test("reads a report written by --json", () => {
    const report = buildReport(MEASURES, "base");
    expect(parseReport(JSON.stringify(report, null, 2))).toEqual(report);
  });

  test("rejects a file that is not a size report", () => {
    expect(() => parseReport('{"rows": 3}')).toThrow("not a size report");
  });
});
