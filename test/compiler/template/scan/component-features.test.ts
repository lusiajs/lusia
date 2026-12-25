import { describe, expect, test } from "bun:test";
import { compileTemplate } from "#compiler/template/scan/scanner.ts";
import { catchError } from "../../catch-error.ts";

const RENDERS = new Set(["Card"]);
const scan = (markup: string) => compileTemplate(markup, "Page.lusia", 1, RENDERS);
const codeOf = (markup: string) => catchError(() => scan(markup)).code;

describe("CONTENT_AT", () => {
  test("is collected by id, apart from the other children", () => {
    const { bindings } = scan('<Card><CONTENT_AT id="top"><b>x</b></CONTENT_AT></Card>');
    expect(bindings[0]).toMatchObject({ kind: "component", parts: { top: { html: "<b>x</b>" } } });
    expect(bindings[0]).not.toHaveProperty("children");
  });

  test("mistakes have their own messages", () => {
    expect(codeOf('<CONTENT_AT id="top">x</CONTENT_AT>')).toBe("L1061");
    expect(codeOf('<Card><p><CONTENT_AT id="top">x</CONTENT_AT></p>')).not.toBe("L1061");
    expect(codeOf('<Card><IF {a}><CONTENT_AT id="t">x</CONTENT_AT></IF></Card>')).toBe("L1061");
    expect(codeOf("<Card><CONTENT_AT>x</CONTENT_AT></Card>")).toBe("L1062");
    expect(codeOf("<Card><CONTENT_AT id={a}>x</CONTENT_AT></Card>")).toBe("L1062");
    expect(codeOf('<Card><CONTENT_AT id="t">x</Card>')).toBe("L1001");
    const twice = '<CONTENT_AT id="t">x</CONTENT_AT>'.repeat(2);
    expect(codeOf(`<Card>${twice}</Card>`)).toBe("L1063");
    expect(codeOf('<CONTENT id="a" /><CONTENT id="a" />')).toBe("L1035");
  });
});

describe("RENDER and {...object}", () => {
  test("RENDER keeps its expression, props and children", () => {
    const { bindings } = scan('<RENDER {current} title="Hi" {...rest}>x</RENDER>');
    expect(bindings[0]).toMatchObject({
      kind: "component",
      chosen: { code: "current" },
      props: [{ name: "title" }, { name: "...", parts: [{ code: "rest" }] }],
      children: { html: "x" },
    });
  });

  test("mistakes have their own messages", () => {
    expect(codeOf("<RENDER />")).toBe("L1066");
    expect(codeOf("<RENDER {...rest} />")).toBe("L1066");
    expect(codeOf("<p {title}>x</p>")).toBe("L1065");
    expect(codeOf("<p {...}>x</p>")).toBe("L1065");
  });
});

describe("PORTAL and use", () => {
  test("PORTAL takes text or an expression", () => {
    expect(scan('<PORTAL target="body">x</PORTAL>').bindings[0]).toMatchObject({
      kind: "portal",
      target: ["body"],
      body: { html: "x" },
    });
    expect(scan("<PORTAL target={el}>x</PORTAL>").bindings).toHaveLength(1);
  });

  test("mistakes have their own messages", () => {
    expect(codeOf("<PORTAL>x</PORTAL>")).toBe("L1064");
    expect(codeOf('<PORTAL target="">x</PORTAL>')).toBe("L1064");
    expect(codeOf('<PORTAL target="body">x')).toBe("L1001");
    expect(codeOf('<p use="focusNow">x</p>')).toBe("L1067");
    expect(codeOf("<p use>x</p>")).toBe("L1067");
    expect(codeOf("<p use={a} use={b}>x</p>")).toBe("L1021");
    expect(codeOf("<Card use={a} />")).toBe("L1068");
  });
});

describe("EACH with lazy", () => {
  test("lazy is a bare name", () => {
    expect(scan("<EACH {rows} as={row} lazy>x</EACH>").bindings[0]).toMatchObject({ lazy: true });
    expect(codeOf("<EACH {rows} as={row} lazy={true}>x</EACH>")).toBe("L1069");
    expect(codeOf('<EACH {rows} as={row} lazy="yes">x</EACH>')).toBe("L1069");
  });
});
