import { describe, expect, test } from "bun:test";
import { closingTagStart, openingTags, plainElements } from "#language/lint/elements.ts";

describe("plainElements", () => {
  test("keeps lower-case opening tags only", () => {
    const markup = "<div></div><Card></Card><b>x</b></b>";
    expect(plainElements(markup).map((tag) => tag.name)).toEqual(["div", "b"]);
  });

  test("skips a tag with a spread", () => {
    expect(plainElements("<span {...props}></span>")).toEqual([]);
  });

  test('skips a tag with aria-hidden="true"', () => {
    expect(
      plainElements('<p aria-hidden="true"></p><p aria-hidden="false"></p>').map(
        (tag) => tag.start,
      ),
    ).toEqual([26]);
  });

  test("openingTags records the spread flag", () => {
    expect(openingTags("<span {...props}>")[0]).toMatchObject({ name: "span", spread: true });
  });
});

describe("closingTagStart", () => {
  test("finds the close tag of the same name, with spaces allowed", () => {
    const markup = "<button>Save</button >";
    const [tag] = openingTags(markup);
    expect(closingTagStart(markup, tag!)).toBe(12);
  });

  test("does not confuse a longer name with the same start", () => {
    const markup = "<a href='/'>x</abbr></a>";
    const [tag] = openingTags(markup);
    expect(closingTagStart(markup, tag!)).toBe(20);
  });

  test("is undefined when the tag never closes", () => {
    const [tag] = openingTags("<button>Save");
    expect(closingTagStart("<button>Save", tag!)).toBeUndefined();
  });
});
