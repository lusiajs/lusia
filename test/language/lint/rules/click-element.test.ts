import { describe, expect, test } from "bun:test";
import { lintLusia } from "#language/lint/lint.ts";

function clickIssues(source: string) {
  return lintLusia(source, () => undefined).filter((issue) => issue.code === "click-element");
}

function messageFor(tag: string): string {
  return `A keyboard cannot use this <${tag}>. It reacts only to a click or a touch. Use a <button>.`;
}

describe("click-element", () => {
  test("warns on a div with onclick and names the real tag", () => {
    const issues = clickIssues("<div onclick={save}>Save</div>");
    expect(
      issues.map((issue) => [issue.line, issue.column, issue.message, issue.severity]),
    ).toEqual([[1, 1, messageFor("div"), "warning"]]);
  });

  test("warns on any other tag that is not in the keyboard list", () => {
    expect(clickIssues("<span onclick={save}>x</span>")[0]?.message).toBe(messageFor("span"));
    expect(clickIssues("<p on:click={save}>x</p>")[0]?.message).toBe(messageFor("p"));
    expect(clickIssues("<img src={a} onclick={save}>")[0]?.message).toBe(messageFor("img"));
  });

  test.each([
    "a",
    "button",
    "input",
    "select",
    "textarea",
    "label",
    "summary",
    "option",
    "video",
    "audio",
    "details",
  ])("a <%s> is reachable by keyboard and passes", (tag) => {
    expect(clickIssues(`<${tag} onclick={save}></${tag}>`)).toEqual([]);
  });

  test("a role attribute passes", () => {
    expect(clickIssues('<div role="button" onclick={save}></div>')).toEqual([]);
  });

  test("a tabindex attribute passes", () => {
    expect(clickIssues('<div tabindex="0" onclick={save}></div>')).toEqual([]);
  });

  test("role and tabindex given as expressions count as present", () => {
    expect(clickIssues("<div role={kind} onclick={save}></div>")).toEqual([]);
    expect(clickIssues("<div tabindex={index} onclick={save}></div>")).toEqual([]);
  });

  test("a tag without onclick passes", () => {
    expect(clickIssues("<div>x</div>")).toEqual([]);
  });

  test('aria-hidden="true" skips the tag', () => {
    expect(clickIssues('<div aria-hidden="true" onclick={save}></div>')).toEqual([]);
  });

  test("a tag with a {...spread} is skipped", () => {
    expect(clickIssues("<div {...props} onclick={save}></div>")).toEqual([]);
  });

  test("a component tag is skipped", () => {
    expect(clickIssues("<Card onclick={save}></Card>")).toEqual([]);
  });

  test("onclick inside an HTML comment is skipped", () => {
    expect(clickIssues("<!-- <div onclick={save}></div> -->")).toEqual([]);
  });
});
