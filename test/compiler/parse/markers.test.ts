import { describe, expect, test } from "bun:test";
import { parse } from "#compiler/parse/sections.ts";

function codeOf(source: string): string | undefined {
  try {
    parse(source, "Card.lusia");
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

describe("<LOADING>", () => {
  test("its content is kept apart from the markup, and its line is kept", () => {
    const parsed = parse(
      "<script>\nconst a = 1;\n</script>\n<LOADING>\n  <p>Loading</p>\n</LOADING>\n<main>{a}</main>\n",
      "Card.lusia",
    );
    expect(parsed.loading?.content).toBe("\n  <p>Loading</p>\n");
    expect(parsed.loading?.line).toBe(4);
    expect(parsed.markup).not.toContain("Loading");
    expect(parsed.markup).toContain("<main>");
  });

  test("works in a file with no script", () => {
    const parsed = parse("<LOADING>wait</LOADING>\n<p>Done</p>", "Card.lusia");
    expect(parsed.loading?.content).toBe("wait");
    expect(parsed.markup).toBe("<p>Done</p>");
  });

  test("is optional", () => {
    expect(parse("<p>Done</p>", "Card.lusia").loading).toBeNull();
  });

  test("a line break after a removed marker keeps the line numbers of the markup after it", () => {
    const parsed = parse("<LOADING>x</LOADING>\n\n<p>{a}</p>", "Card.lusia");
    expect(parsed.markupLine).toBe(3);
  });

  test("cannot sit inside another element", () => {
    expect(codeOf("<div>\n<LOADING>x</LOADING>\n</div>")).toBe("L1038");
  });

  test("can only be used once", () => {
    expect(codeOf("<LOADING>a</LOADING>\n<LOADING>b</LOADING>")).toBe("L1039");
  });

  test("needs its closing tag", () => {
    expect(codeOf("<LOADING>a")).toBe("L1001");
  });

  test("cannot hold an expression", () => {
    expect(codeOf("<LOADING>Loading {count}</LOADING>")).toBe("L1042");
  });

  test("cannot hold an event", () => {
    expect(codeOf("<LOADING><button onclick={go}>x</button></LOADING>")).toBe("L1042");
  });

  test("cannot hold a component or a flow tag", () => {
    expect(codeOf("<LOADING><Chart /></LOADING>")).toBe("L1042");
    expect(codeOf("<LOADING><IF>x</IF></LOADING>")).toBe("L1042");
  });
});

describe("<OPTIONS />", () => {
  const DEFAULTS = { lazy: true, ssr: true, embed: false };

  test("is removed from the markup and sets each option it names", () => {
    const parsed = parse("<OPTIONS lazy={false} ssr={false} embed />\n<p>Hi</p>", "Card.lusia");
    expect(parsed.options).toEqual({ lazy: false, ssr: false, embed: true });
    expect(parsed.markup).toBe("<p>Hi</p>");
  });

  test("an option that is left out keeps its default", () => {
    expect(parse("<p>Hi</p>", "Card.lusia").options).toEqual(DEFAULTS);
    expect(parse("<OPTIONS lazy={true} embed={false} />", "Card.lusia").options).toEqual(DEFAULTS);
    expect(parse("<OPTIONS ssr={ false } />", "Card.lusia").options).toEqual({
      ...DEFAULTS,
      ssr: false,
    });
  });

  test("works after a block with ELSE", () => {
    const source = "<IF {a}>x<ELSE>y</IF>\n<OPTIONS embed />";
    expect(parse(source, "Card.lusia").options.embed).toBe(true);
  });

  test("an unknown option names all the options", () => {
    try {
      parse("<p>a</p>\n<OPTIONS lasy={false} />", "Card.lusia");
      expect.unreachable();
    } catch (error) {
      const { code, line, column, hint } = error as Record<string, unknown>;
      expect([code, line, column]).toEqual(["L1070", 2, 10]);
      for (const name of Object.keys(DEFAULTS)) expect(hint).toContain(name);
    }
  });

  test("a value must be written out", () => {
    expect(codeOf("<OPTIONS lazy={isLazy} />")).toBe("L1071");
    expect(codeOf('<OPTIONS lazy="false" />')).toBe("L1071");
    expect(codeOf("<OPTIONS lazy={false} lazy={true} />")).toBe("L1021");
  });

  test("sits at the top level, once, with no children", () => {
    expect(codeOf("<div><OPTIONS embed /></div>")).toBe("L1038");
    expect(codeOf("<OPTIONS embed />\n<OPTIONS ssr={false} />")).toBe("L1040");
    expect(codeOf("<OPTIONS embed>x</OPTIONS>")).toBe("L1041");
  });
});

describe("tags that were replaced", () => {
  test("say what to write now", () => {
    expect(codeOf("<NO_LAZY />\n<p>Hi</p>")).toBe("L1050");
    expect(codeOf("<NOLAZY />")).toBe("L1050");
    expect(codeOf("<NO_SSR />")).toBe("L1050");
    expect(codeOf("<FALLBACK>x</FALLBACK>\n<p>Hi</p>")).toBe("L1072");
    expect(codeOf("<LOADING>x</LOADING><FALLBACK>y</FALLBACK>")).toBe("L1072");
  });
});

describe("<head>", () => {
  test("its content is kept apart from the markup, and its line is kept", () => {
    const parsed = parse(
      "<script>\nconst a = 1;\n</script>\n<head>\n  <title>{a}</title>\n</head>\n<main>{a}</main>\n",
      "Card.lusia",
    );
    expect(parsed.head?.content).toBe("\n  <title>{a}</title>\n");
    expect(parsed.head?.line).toBe(4);
    expect(parsed.markup).not.toContain("<title>");
    expect(parsed.markup).toContain("<main>");
  });

  test("the markup after it keeps its line numbers", () => {
    const parsed = parse("<head>\n<title>x</title>\n</head>\n\n<p>{a}</p>", "Card.lusia");
    expect(parsed.markupLine).toBe(5);
  });

  test("is optional", () => {
    expect(parse("<p>Done</p>", "Card.lusia").head).toBeNull();
  });

  test("cannot sit inside another element", () => {
    expect(codeOf("<div>\n<head><title>x</title></head>\n</div>")).toBe("L1038");
  });

  test("can only be used once", () => {
    expect(codeOf("<head>a</head>\n<head>b</head>")).toBe("L1051");
  });

  test("needs its closing tag", () => {
    expect(codeOf("<head><title>x</title>")).toBe("L1001");
  });
});
