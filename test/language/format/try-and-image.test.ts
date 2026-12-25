import { describe, expect, test } from "bun:test";
import { formatLusia } from "#language/format/format.ts";
import { loadPrettier, partsFor } from "#cli/format/format-parts.ts";
import { flowChain } from "#language/lint/rules/flow-chain.ts";

const FORMATTED = `<TRY>
  <Chart data={rows} />
<CATCH as={error}>
  <p>{error.message}</p>
</TRY>

<img src={url} alt="Cat">
  <LOADING>
    <Spinner />
  </LOADING>
  <FALLBACK>
    <p>Image not found</p>
  </FALLBACK>
</img>
`;

const parts = partsFor(await loadPrettier(), {});

describe("TRY and an img with parts", () => {
  test("keep their layout when formatted, and formatting is stable", async () => {
    const once = await formatLusia(FORMATTED, parts);
    expect(once).toBe(FORMATTED);
    expect(await formatLusia(once, parts)).toBe(once);
  });

  test("one line is split like IF and ELSE", async () => {
    const out = await formatLusia(
      "<TRY><p>a</p><CATCH><p>b</p></TRY>\n<img src={a}>\n<p>next</p>\n",
      parts,
    );
    expect(out).toContain("<CATCH>");
    expect(out).toContain("</TRY>");
    expect(out).not.toContain("</CATCH>");
    expect(out).not.toContain("</img>");
  });

  const lint = (markup: string) =>
    flowChain({ markup } as Parameters<typeof flowChain>[0]).map((finding) => finding.message);

  test("the lint rule accepts them and reports a stray CATCH", () => {
    expect(lint(FORMATTED)).toEqual([]);
    expect(lint("<CATCH>x")).toEqual(["<CATCH> must be inside a <TRY> block"]);
    expect(lint("<img src={a}><CATCH>x</img>")).toEqual(["<CATCH> must be inside a <TRY> block"]);
    expect(lint("<TRY>a<CATCH>b</CATCH></TRY>")).toEqual([
      "</CATCH> is not used. <CATCH> has no closing tag",
    ]);
    expect(lint("<TRY><IF {a}>b<CATCH>c</IF></TRY>")).toHaveLength(1);
  });
});
