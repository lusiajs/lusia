import { describe, expect, test } from "bun:test";
import { lintLusia } from "#language/lint/lint.ts";

function nameIssues(source: string) {
  return lintLusia(source, () => undefined).filter((issue) => issue.code === "button-name");
}

describe("button-name", () => {
  test("warns on an empty button and says the screen reader role", () => {
    const issues = nameIssues('<p>x</p>\n<button class="icon"></button>');
    expect(
      issues.map((issue) => [issue.line, issue.column, issue.message, issue.severity]),
    ).toEqual([
      [
        2,
        1,
        'This <button> has no name. A screen reader says only "button". Add text or aria-label="...".',
        "warning",
      ],
    ]);
  });

  test("warns on a button with only whitespace or only a comment", () => {
    expect(nameIssues("<button>   </button>")).toHaveLength(1);
    expect(nameIssues("<button><!-- Save --></button>")).toHaveLength(1);
  });

  test("warns on an <a href> with no text and names it a link", () => {
    const issues = nameIssues('<a href="/home"></a>');
    expect(issues.map((issue) => issue.message)).toEqual([
      'This <a> has no name. A screen reader says only "link". Add text or aria-label="...".',
    ]);
  });

  test("an <a> without href is not checked", () => {
    expect(nameIssues("<a></a>")).toEqual([]);
  });

  test("text passes", () => {
    expect(nameIssues("<button>Save</button>")).toEqual([]);
  });

  test("an expression passes", () => {
    expect(nameIssues("<button>{label}</button>")).toEqual([]);
  });

  test("a child component, CONTENT or HTML tag passes", () => {
    expect(nameIssues("<button><Icon /></button>")).toEqual([]);
    expect(nameIssues('<button><CONTENT id="title" /></button>')).toEqual([]);
    expect(nameIssues("<button><HTML>{icon}</HTML></button>")).toEqual([]);
  });

  test('an img with a non-empty alt passes, and alt="" does not name the button', () => {
    expect(nameIssues('<button><img src="a.png" alt="Save"></button>')).toEqual([]);
    expect(nameIssues('<button><img src="a.png" alt=""></button>')).toHaveLength(1);
  });

  test.each(['aria-label="Save"', 'aria-labelledby="title"', 'title="Save"'])(
    "a button with %s passes",
    (attribute) => {
      expect(nameIssues(`<button ${attribute}></button>`)).toEqual([]);
    },
  );

  test("an <a href> with aria-label passes", () => {
    expect(nameIssues('<a href="/" aria-label="Home"></a>')).toEqual([]);
  });

  test('aria-hidden="true" skips the tag', () => {
    expect(nameIssues('<button aria-hidden="true"></button>')).toEqual([]);
  });

  test("a tag with a {...spread} is skipped", () => {
    expect(nameIssues("<button {...props}></button>")).toEqual([]);
  });

  test("a component tag named Button is skipped", () => {
    expect(nameIssues("<Button></Button>")).toEqual([]);
  });

  test("a button that never closes is skipped", () => {
    expect(nameIssues("<button>")).toEqual([]);
  });
});
