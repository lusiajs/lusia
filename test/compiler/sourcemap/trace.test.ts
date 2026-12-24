import { describe, expect, test } from "bun:test";
import { composeSourceMap } from "#compiler/sourcemap/compose.ts";
import { decodeMappings } from "#compiler/sourcemap/decode.ts";
import { encodeMappings } from "#compiler/sourcemap/encode.ts";
import { extractSourceMap } from "#compiler/sourcemap/extract.ts";
import { createTracer } from "#compiler/sourcemap/trace.ts";

const SOURCE = "<p>\n  {count + 1}</p>";
const { code, map } = extractSourceMap("run(() => /*@2:4*/count + 1);\ndone();", "A.lusia", SOURCE);

describe("createTracer", () => {
  const trace = createTracer(code, map);

  test("a position in copied code keeps its offset", () => {
    expect(trace(0, code.indexOf("+"))).toEqual({ line: 1, column: 9 });
  });

  test("a position in generated code after it goes to the start of the copied code", () => {
    expect(trace(0, code.indexOf(");") + 1)).toEqual({ line: 1, column: 3 });
  });

  test("code from no source has no position", () => {
    expect(trace(0, 0)).toBeUndefined();
    expect(trace(1, 2)).toBeUndefined();
    expect(trace(99, 0)).toBeUndefined();
  });
});

test("mappings with names and unmapped code survive a decode and encode", () => {
  const mappings = "AAAA,CAACA;;A,KCDEC,GAAG;QDXHA";
  expect(encodeMappings(decodeMappings(mappings))).toBe(mappings);
});

describe("composeSourceMap", () => {
  const at = (column: number, source: number, sourceColumn: number) => ({
    column,
    source,
    sourceLine: 0,
    sourceColumn,
    name: -1,
  });
  const bundle = JSON.stringify({
    version: 3,
    sources: ["A.lusia", "b.ts"],
    sourcesContent: [code, "let b;"],
    names: [],
    mappings: encodeMappings([[at(0, 0, 0), at(5, 0, code.indexOf("count")), at(9, 1, 4)]]),
  });

  test("points at the .lusia file, leaves generated code unmapped and other files alone", () => {
    const composed = JSON.parse(
      composeSourceMap(bundle, (text) =>
        text === code ? { source: SOURCE, trace: createTracer(code, map) } : undefined,
      ),
    );
    expect(composed.sourcesContent).toEqual([SOURCE, "let b;"]);
    const [line] = decodeMappings(composed.mappings);
    expect(line![0]!.source).toBe(-1);
    expect(line![1]).toEqual({ column: 5, source: 0, sourceLine: 1, sourceColumn: 3, name: -1 });
    expect(line![2]).toEqual(at(9, 1, 4));
  });

  test("a bundle with no .lusia file is returned as it was", () => {
    expect(composeSourceMap(bundle, () => undefined)).toBe(bundle);
  });
});
