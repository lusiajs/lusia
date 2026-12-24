import { describe, expect, test } from "bun:test";
import { compile } from "#compiler/index.ts";

const FILE = `${process.cwd()}/Sample.lusia`;

function codeOf(markup: string): string {
  return compile(`<script>\nimport Card from "./Card.lusia";\n</script>\n${markup}`, FILE).code;
}

function failure(markup: string): string {
  try {
    codeOf(markup);
  } catch (error) {
    const { code, line, column } = error as { code: string; line: number; column: number };
    return `${code} ${line - 3}:${column}`;
  }
  return "no error";
}

describe("TRY", () => {
  test("splits the body and CATCH, and names the error", () => {
    const code = codeOf("<TRY><Card /><CATCH as={problem}><p>{problem.message}</p></TRY>");
    expect(code).toContain("__bindTry(__node, (__cleanups, __leaves) =>");
    expect(code).toContain("(problem, __cleanups, __leaves) =>");
  });

  test("nests inside IF, EACH and another TRY", () => {
    const code = codeOf(
      "<IF {a}><TRY><EACH {b} as={x}><p>{x}</p></EACH><CATCH><TRY><Card /><CATCH>no</TRY></TRY><ELSE>c</IF>",
    );
    expect(code.match(/__bindTry\(/g)).toHaveLength(2);
  });

  test("mistakes have their own messages", () => {
    expect(failure("<TRY><p>a</p></TRY>")).toBe("L1059 1:1");
    expect(failure("<TRY>a<CATCH>b</CATCH></TRY>")).toBe("L1058 1:15");
    expect(failure("<p>a</p><CATCH>b")).toBe("L1057 1:9");
    expect(failure("<TRY><IF {a}>b<CATCH>c</IF></TRY>")).toBe("L1057 1:15");
    expect(failure("<TRY>a<CATCH>b")).toBe("L1001 1:1");
    expect(failure("<TRY>a<CATCH>b<CATCH>c</TRY>")).toBe("L1057 1:15");
    expect(failure("<TRY {a}>a<CATCH>b</TRY>")).toStartWith("L10");
  });
});

describe("an img with parts", () => {
  test("keeps the image in the template and compiles both parts", () => {
    const code = codeOf(
      '<img src={url} alt="Cat">\n  <FALLBACK>\n    <Card />\n  </FALLBACK>\n  <CATCH>\n    <p>{text}</p>\n</img>',
    );
    expect(code).toMatch(/<img alt=\\"Cat\\" [\w-]+><!--l-->/);
    expect(code).toContain("__bindImage(__node, (__cleanups, __leaves) =>");
  });

  test("either part can be left out", () => {
    expect(codeOf("<img src={a}><CATCH>x</img>")).toContain("__bindImage(__node, undefined, (");
    expect(codeOf("<img src={a}><FALLBACK>x</FALLBACK></img>")).toMatch(
      /__bindImage\([\s\S]*, undefined, __cleanups/,
    );
  });

  test("an image can sit in the parts of another image", () => {
    const code = codeOf(
      "<img src={a}><FALLBACK><img src={b}></FALLBACK><CATCH><img src={c}></img>",
    );
    expect(code.match(/__bindImage\(/g)).toHaveLength(1);
  });

  test("a plain image is untouched, also right before a CATCH or the file's own FALLBACK", () => {
    expect(codeOf("<TRY><img src={a}><CATCH><img src={b}></TRY>")).not.toContain("__bindImage(");
    expect(codeOf("<img src={a}>\n<FALLBACK><p>x</p></FALLBACK>")).not.toContain("__bindImage(");
    expect(codeOf("<img src={a} /><img src={b}><p>x</p><img src={c}></img>")).not.toContain(
      "__bindImage(",
    );
  });

  test("mistakes have their own messages", () => {
    expect(failure("<img src={a}><FALLBACK>x</FALLBACK><p>y</p></img>")).toStartWith("L1060");
    expect(failure("<img src={a}><CATCH>x</CATCH></img>")).toBe("L1058 1:22");
    expect(failure("<div><FALLBACK>x</FALLBACK></div>")).toBe("L1038 1:6");
  });
});
