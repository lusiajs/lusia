import { describe, expect, test } from "bun:test";
import { countJs } from "../../../scripts/size/count.ts";

describe("countJs", () => {
  test("sums the minified and gzip bytes of the JS files only", () => {
    const total = countJs([
      { path: "index.html", size: 200, gzip: 150 },
      { path: "chunk-a.js", size: 1000, gzip: 400 },
      { path: "chunk-a.js.map", size: 5000, gzip: 2000 },
      { path: "chunk-b.js", size: 300, gzip: 120 },
    ]);
    expect(total).toEqual({ minified: 1300, gzip: 520 });
  });

  test("gives zero when there are no JS files", () => {
    expect(countJs([{ path: "index.html", size: 10, gzip: 8 }])).toEqual({ minified: 0, gzip: 0 });
  });
});
