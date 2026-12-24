import { describe, expect, test } from "bun:test";
import { lintLusia } from "#language/lint/lint.ts";

function labelIssues(source: string) {
  return lintLusia(source, () => undefined).filter((issue) => issue.code === "input-label");
}

const MESSAGE =
  'This <input> has no label. A screen reader cannot say what to type. Put it in a <label>, or add aria-label="...".';

describe("input-label", () => {
  test("warns on an input with no label, with the real tag name in the message", () => {
    const issues = labelIssues('<p>x</p>\n<input type="text">');
    expect(
      issues.map((issue) => [issue.line, issue.column, issue.message, issue.severity]),
    ).toEqual([[2, 1, MESSAGE, "warning"]]);
  });

  test("warns on select and textarea too", () => {
    expect(labelIssues("<select></select>")[0]?.message).toBe(
      MESSAGE.replace("<input>", "<select>"),
    );
    expect(labelIssues("<textarea></textarea>")[0]?.message).toBe(
      MESSAGE.replace("<input>", "<textarea>"),
    );
  });

  test.each(['aria-label="Name"', 'aria-labelledby="title"', 'title="Name"', 'placeholder="Name"'])(
    "an input with %s passes",
    (attribute) => {
      expect(labelIssues(`<input ${attribute}>`)).toEqual([]);
    },
  );

  test("an input inside a label passes", () => {
    expect(labelIssues("<label>Name <input></label>")).toEqual([]);
  });

  test("an input whose id matches a label for passes", () => {
    expect(labelIssues('<label for="name">Name</label>\n<input id="name">')).toEqual([]);
  });

  test("a label for with a different id does not label the input", () => {
    expect(labelIssues('<label for="email">Email</label>\n<input id="name">')).toHaveLength(1);
  });

  test("an input with no id and no label warns", () => {
    expect(labelIssues('<label for="name">Name</label>\n<input>')).toHaveLength(1);
  });

  test("an id given as an expression is skipped", () => {
    expect(labelIssues("<input id={fieldId}>")).toEqual([]);
  });

  test("a label with for given as an expression may label any input, so it is skipped", () => {
    expect(labelIssues('<label for={target}>Name</label>\n<input id="name">')).toEqual([]);
  });

  test.each(["hidden", "submit", "button", "reset", "image", "HIDDEN"])(
    "an input of type %s is skipped",
    (type) => {
      expect(labelIssues(`<input type="${type}">`)).toEqual([]);
    },
  );

  test("a type given as an expression is skipped, since its value is unknown", () => {
    expect(labelIssues("<input type={kind}>")).toEqual([]);
  });

  test('aria-hidden="true" skips the tag', () => {
    expect(labelIssues('<input aria-hidden="true">')).toEqual([]);
  });

  test("a tag with a {...spread} is skipped", () => {
    expect(labelIssues("<input {...props}>")).toEqual([]);
  });

  test("a component tag is skipped", () => {
    expect(labelIssues("<Input />")).toEqual([]);
  });

  test("an input inside an HTML comment is skipped", () => {
    expect(labelIssues("<!-- <input> -->")).toEqual([]);
  });
});
