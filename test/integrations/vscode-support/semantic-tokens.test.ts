import { describe, expect, test } from "bun:test";
import {
  semanticTokens,
  TOKEN_MODIFIERS,
  TOKEN_TYPES,
  type SemanticToken,
} from "#integrations/vscode-support/semantic-tokens.ts";

const CONSTRUCTS = `<script>
  import Badge from "./badge.lusia";
  const value = EVENT.X;
</script>
<IF cond={ON.VIEW}>
  <Badge onclick={go} on:click={go} bind-value={v} animate={{ on: ON.VIEW }} />
  <EACH items as=item index=i key={item.id}>
    <p>{EASE.STYLE.CUBIC} {SCREEN.WIDTH} {EDGE.TOP} {PRESET.X}</p>
  </EACH>
  <FOR from=0 to={3} step=1>{i}</FOR>
  <ELSE>
  </ELSE>
  <CONTENT />
  <HTML>{raw}</HTML>
  <FALLBACK>x</FALLBACK>
  <LOADING>x</LOADING>
  <OPTIONS lazy={false} ssr={false} embed />
</IF>
<style>
  .card { color: red; }
</style>
`;

function sourceLine(source: string, line: number): string {
  return (source.split("\n")[line] ?? "").replace(/\r$/, "");
}

function tokenText(source: string, token: SemanticToken): string {
  return sourceLine(source, token.line).slice(token.character, token.character + token.length);
}

function texts(source: string): [string, string][] {
  return semanticTokens(source).map((token) => [tokenText(source, token), token.type]);
}

const POSITION_SOURCE = `<IF cond>
  <button onclick={go}>x</button>
</IF>
`;

describe("semantic tokens", () => {
  test("exports the legend in order", () => {
    expect(TOKEN_TYPES).toEqual([
      "lusiaBranch",
      "lusiaLoop",
      "lusiaSlot",
      "lusiaHint",
      "decorator",
      "event",
      "parameter",
      "class",
      "enumMember",
    ]);
    expect(TOKEN_MODIFIERS).toEqual(["readonly"]);
  });

  test("colors every construct in order", () => {
    expect(texts(CONSTRUCTS)).toEqual([
      ["<", "lusiaBranch"],
      ["IF", "lusiaBranch"],
      ["VIEW", "enumMember"],
      [">", "lusiaBranch"],
      ["Badge", "class"],
      ["on", "decorator"],
      ["click", "event"],
      ["on:", "decorator"],
      ["click", "event"],
      ["bind-value", "decorator"],
      ["animate", "decorator"],
      ["VIEW", "enumMember"],
      ["<", "lusiaLoop"],
      ["EACH", "lusiaLoop"],
      ["as", "parameter"],
      ["index", "parameter"],
      ["key", "parameter"],
      [">", "lusiaLoop"],
      ["STYLE", "enumMember"],
      ["CUBIC", "enumMember"],
      ["WIDTH", "enumMember"],
      ["TOP", "enumMember"],
      ["X", "enumMember"],
      ["</", "lusiaLoop"],
      ["EACH", "lusiaLoop"],
      [">", "lusiaLoop"],
      ["<", "lusiaLoop"],
      ["FOR", "lusiaLoop"],
      ["from", "parameter"],
      ["to", "parameter"],
      ["step", "parameter"],
      [">", "lusiaLoop"],
      ["</", "lusiaLoop"],
      ["FOR", "lusiaLoop"],
      [">", "lusiaLoop"],
      ["<", "lusiaBranch"],
      ["ELSE", "lusiaBranch"],
      [">", "lusiaBranch"],
      ["</", "lusiaBranch"],
      ["ELSE", "lusiaBranch"],
      [">", "lusiaBranch"],
      ["<", "lusiaSlot"],
      ["CONTENT", "lusiaSlot"],
      ["/>", "lusiaSlot"],
      ["<", "lusiaSlot"],
      ["HTML", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["</", "lusiaSlot"],
      ["HTML", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["<", "lusiaSlot"],
      ["FALLBACK", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["</", "lusiaSlot"],
      ["FALLBACK", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["<", "lusiaSlot"],
      ["LOADING", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["</", "lusiaSlot"],
      ["LOADING", "lusiaSlot"],
      [">", "lusiaSlot"],
      ["<", "lusiaHint"],
      ["OPTIONS", "lusiaHint"],
      ["lazy", "parameter"],
      ["ssr", "parameter"],
      ["embed", "parameter"],
      ["/>", "lusiaHint"],
      ["</", "lusiaBranch"],
      ["IF", "lusiaBranch"],
      [">", "lusiaBranch"],
    ]);
  });

  test("marks enum members readonly and nothing else", () => {
    for (const token of semanticTokens(CONSTRUCTS)) {
      expect(token.modifiers).toEqual(token.type === "enumMember" ? ["readonly"] : []);
    }
  });

  test("reports exact 0-based positions", () => {
    expect(semanticTokens(POSITION_SOURCE)).toEqual([
      { line: 0, character: 0, length: 1, type: "lusiaBranch", modifiers: [] },
      { line: 0, character: 1, length: 2, type: "lusiaBranch", modifiers: [] },
      { line: 0, character: 8, length: 1, type: "lusiaBranch", modifiers: [] },
      { line: 1, character: 10, length: 2, type: "decorator", modifiers: [] },
      { line: 1, character: 12, length: 5, type: "event", modifiers: [] },
      { line: 2, character: 0, length: 2, type: "lusiaBranch", modifiers: [] },
      { line: 2, character: 2, length: 2, type: "lusiaBranch", modifiers: [] },
      { line: 2, character: 4, length: 1, type: "lusiaBranch", modifiers: [] },
    ]);
  });

  test("positions stay right in a CRLF file", () => {
    const crlf = POSITION_SOURCE.replaceAll("\n", "\r\n");
    expect(semanticTokens(crlf)).toEqual(semanticTokens(POSITION_SOURCE));
  });

  test("emits nothing inside script and style", () => {
    const source = `<script>
  import Badge from "./badge.lusia";
  const html = "<IF>{EVENT.X}";
</script>
<style>
  <Badge onclick="x"> .card { color: red; } EASE.X
</style>
`;
    expect(semanticTokens(source)).toEqual([]);
  });
});
