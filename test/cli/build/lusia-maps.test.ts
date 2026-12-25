import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lusia } from "#bun-plugin/index.ts";
import { createHotBuilder } from "#cli/build/hot-build.ts";
import { withLusiaMaps } from "#cli/build/lusia-maps.ts";
import { decodeMappings } from "#compiler/sourcemap/decode.ts";

const SOURCE = `<script>
  function boom() {
    throw new Error("boom");
  }
</script>
<button on:click={boom}>x</button>
`;

let dir: string;
let file: string;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "lusia-maps-"));
  file = join(dir, "Boom.lusia");
  await writeFile(file, SOURCE);
});

afterAll(() => rm(dir, { recursive: true, force: true }));

/** The 1-based .lusia line that `text` in the bundle came from. */
function sourceLineOf(code: string, map: string, text: string): number | undefined {
  const parsed = JSON.parse(map) as { mappings: string; sourcesContent: string[] };
  const lines = code.split("\n");
  const row = lines.findIndex((line) => line.includes(text));
  const column = lines[row]!.indexOf(text);
  const segment = decodeMappings(parsed.mappings)[row]!.findLast((item) => item.column <= column);
  expect(parsed.sourcesContent[segment!.source]).toBe(SOURCE);
  return segment!.sourceLine + 1;
}

describe("source maps point at the .lusia line", () => {
  for (const screens of [undefined, { SMALL: 0, BIG: 900 }]) {
    test(`in a bundle, ${screens ? "with" : "without"} a config prelude`, async () => {
      const result = await Bun.build({
        entrypoints: [file],
        external: ["lusiajs/internal"],
        sourcemap: "external",
        plugins: [lusia({ dev: true, screens })],
      });
      const [code, map] = await withLusiaMaps(result.outputs);
      expect(sourceLineOf(await code!.text(), await map!.text(), "throw")).toBe(3);
    });
  }

  test("in a hot module", async () => {
    const built = await createHotBuilder().build(file);
    if (!built.ok) throw new Error(built.messages.join("\n"));
    const text = await built.module.body.text();
    const [code, data] = text.split("//# sourceMappingURL=data:application/json;base64,");
    const map = Buffer.from(data!.trim(), "base64").toString();
    expect(sourceLineOf(code!, map, "throw")).toBe(3);
  });
});
