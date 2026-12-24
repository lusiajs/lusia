import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lintLusia, type LintOptions } from "#language/lint/lint.ts";
import { applyFixes } from "#language/lint/fixes.ts";
import { parsePropDefs, type PropDef } from "#language/parse/props.ts";

const BADGE = join(import.meta.dir, "fixtures/badge.lusia");
const BADGE_PROPS = parsePropDefs(readFileSync(BADGE, "utf8"));
const BADGE_IMPORT = '<script>\nimport Badge from "./badge.lusia";\n</script>\n';

function childProps(name: string): PropDef[] | undefined {
  return name === "Badge" ? BADGE_PROPS : undefined;
}

function codes(source: string, options?: LintOptions): string[] {
  return lintLusia(source, childProps, options).map((issue) => issue.code);
}

describe("lint rules", () => {
  test("unused-import flags a component that is never used as a tag", () => {
    const issues = lintLusia(`${BADGE_IMPORT}<p>hi</p>`, childProps);
    expect(issues).toEqual([
      {
        line: 2,
        column: 1,
        message: '"Badge" is imported but never used',
        severity: "warning",
        code: "unused-import",
        fix: { start: 9, end: 44, text: "" },
      },
    ]);
  });

  test("a used component import is not flagged", () => {
    expect(codes(`${BADGE_IMPORT}<Badge label="Done" />`)).toEqual([]);
  });

  test("a component used as a value is not flagged", () => {
    const source = `<script>
import Badge from "./badge.lusia";
import { attach } from "lusiajs";
attach(Badge, document.body);
</script>`;
    expect(codes(source)).toEqual([]);
  });

  test("unknown-prop flags an attribute the child does not declare", () => {
    const issues = lintLusia(`${BADGE_IMPORT}<p>x</p>\n<Badge label="x" size="2" />`, childProps);
    expect(issues.map((issue) => [issue.code, issue.line])).toEqual([["unknown-prop", 5]]);
    expect(issues[0]?.message).toContain('"size"');
  });

  test("unknown-prop skips a component whose file cannot be read", () => {
    const source = '<script>\nimport Ghost from "./ghost.lusia";\n</script>\n<Ghost size="2" />';
    expect(codes(source)).toEqual([]);
  });

  test("empty-expression flags {} in markup", () => {
    const issues = lintLusia("<p>{ }</p>", childProps);
    expect(issues.map((issue) => [issue.code, issue.line, issue.column])).toEqual([
      ["empty-expression", 1, 4],
    ]);
  });

  test("braces in the script are not markup", () => {
    expect(codes("<script>\nconst x = {};\n</script>\n<p>{x}</p>")).toEqual([]);
  });

  test("style-attribute flags an unknown <style> attribute", () => {
    const issues = lintLusia(
      "<style scoped>\n.a {}\n</style>\n<style foo global>\n.b {}\n</style>",
      childProps,
    );
    expect(issues.map((issue) => issue.code)).toEqual(["style-attribute"]);
    expect(issues[0]?.message).toContain('"foo"');
  });

  test("known <style> attributes pass", () => {
    expect(codes('<style lang="css" scoped>\n.a {}\n</style>\n<p class="a"></p>')).toEqual([]);
  });

  test("animate-keyframes flags a static animate value", () => {
    const issues = lintLusia('<div animate="fade">x</div>', childProps);
    expect(issues.map((issue) => [issue.code, issue.severity])).toEqual([
      ["animate-keyframes", "error"],
    ]);
    expect(issues[0]?.message).toBe("animate needs {keyframes}");
  });

  test("animate-keyframes flags a bare animate attribute", () => {
    expect(codes("<div animate>x</div>")).toEqual(["animate-keyframes"]);
  });

  test("an expression animate passes, and the trigger words are not checked", () => {
    expect(
      codes(
        "<div animate={[{ animation: fade, active: ACTIVE.VIEW, once: true }]} duration={300}>x</div>",
      ),
    ).toEqual([]);
  });

  test("animate-key flags a typo of ease in keyframes kept in the script", () => {
    const source =
      "<script>\nconst fadeUp = { eas: [EASE.OUT], 0: { opacity: 0 }, 1: { opacity: 1 } };\n</script>\n<div animate={fadeUp}>x</div>";
    const issues = lintLusia(source, childProps);
    expect(issues).toEqual([
      {
        line: 2,
        column: 18,
        message:
          "unknown keyframes key 'eas'. Keys are numbers from 0 to 1 or 'ease' (did you mean 'ease'?)",
        severity: "error",
        code: "animate-key",
      },
    ]);
  });

  test("animate-key flags a typo of an item key", () => {
    expect(codes("<div animate={{ play: fade, durtion: 400 }}>x</div>")).toEqual(["animate-key"]);
  });

  test("animate-keyframes skips a component tag, whose animate is a prop", () => {
    expect(codes(`${BADGE_IMPORT}<Badge animate="x" />`)).not.toContain("animate-keyframes");
  });
});

describe("flow and bind-value lint rules", () => {
  test("flow-chain flags an ELSE with no IF before it", () => {
    const issues = lintLusia("<p>x</p>\n<ELSE>\n<p>y</p>\n", childProps);
    expect(issues.map((issue) => [issue.code, issue.severity, issue.line])).toEqual([
      ["flow-chain", "error", 2],
    ]);
    expect(issues[0]?.message).toBe("<ELSE> must be inside an <IF> block");
  });

  test("flow-chain passes ELSEIF and ELSE inside an IF, closed once", () => {
    const source = "<IF {a}>\n<ELSEIF {b}>\n<ELSE>\n</IF>";
    expect(codes(source)).toEqual([]);
  });

  test("flow-chain flags a branch after ELSE", () => {
    expect(codes("<IF {a}>\n<ELSE>\n<ELSEIF {b}>\n</IF>")).toEqual(["flow-chain"]);
    expect(codes("<IF {a}>\n<ELSE>\n<ELSE>\n</IF>")).toEqual(["flow-chain"]);
  });

  test("flow-chain flags an ELSE after a closed IF", () => {
    expect(codes("<IF {a}>\n</IF>\n<p>gap</p>\n<ELSE>\n")).toEqual(["flow-chain"]);
  });

  test("flow-chain flags a closing ELSE and ELSEIF as not used", () => {
    const issues = lintLusia("<IF {a}>\n<ELSE>\n</ELSE>\n</IF>", childProps);
    expect(issues.map((issue) => issue.message)).toEqual([
      "</ELSE> is not used. <ELSE> has no closing tag",
    ]);
    expect(codes("<IF {a}>\n<ELSEIF {b}>\n</ELSEIF>\n</IF>")).toEqual(["flow-chain"]);
  });

  test("flow-chain allows a branch inside a nested IF in another branch", () => {
    const source = "<IF {a}>\n<IF {b}>\n</IF>\n<ELSE>\n<IF {c}>\n<ELSE>\n</IF>\n</IF>";
    expect(codes(source)).toEqual([]);
  });

  test("bind-target flags bind-value on a plain tag that is not a form control", () => {
    const issues = lintLusia("<p bind-value={name}>x</p>", childProps);
    expect(issues.map((issue) => [issue.code, issue.severity])).toEqual([["bind-target", "error"]]);
    expect(issues[0]?.message).toBe(
      "bind-value works on input, textarea and select; use bind-<property>",
    );
  });

  test("bind-target passes bind-value on input, textarea and select", () => {
    const bindIssues = lintLusia(
      "<input bind-value={a} /><textarea bind-value={b}></textarea><select bind-value={c}></select>",
      childProps,
    ).filter((issue) => issue.code === "bind-target");
    expect(bindIssues).toEqual([]);
  });

  test("bind-target passes bind-value on a component tag, which writes back to the variable", () => {
    expect(codes(`${BADGE_IMPORT}<Badge bind-value={name} />`)).not.toContain("bind-target");
  });

  test("bind-target flags bind-element on a component tag", () => {
    const issues = lintLusia(`${BADGE_IMPORT}<Badge bind-element={el} />`, childProps);
    expect(issues.find((issue) => issue.code === "bind-target")?.message).toBe(
      "bind-element works on elements only",
    );
  });

  test("unknown-prop reads bind-<prop> as the prop it binds", () => {
    const issues = lintLusia(`${BADGE_IMPORT}<Badge bind-tone={mode} />`, childProps);
    expect(issues.map((issue) => [issue.code, issue.line])).toEqual([]);
  });

  test("bind-target passes bind-<prop> and bind-element on any tag", () => {
    expect(codes("<p bind-element={el} bind-text-content={x}>y</p>")).toEqual([]);
  });

  test("scroll-old-form flags an old start or end form in a file that uses ON.SCROLL", () => {
    const source =
      "<div animate={{ on: ON.SCROLL, options: { start: 0.2, end: [EDGE.BOTTOM, EDGE.TOP] } }}>";
    expect(lintLusia(source, childProps).map((issue) => [issue.code, issue.column])).toEqual([
      ["scroll-old-form", 43],
    ]);
  });

  test("scroll-old-form accepts the pair form", () => {
    const source =
      "<div animate={{ on: ON.SCROLL, options: { start: [EDGE.TOP, EDGE.BOTTOM], end: [EDGE.BOTTOM, EDGE.TOP] } }}>";
    expect(codes(source)).not.toContain("scroll-old-form");
  });

  test("scroll-old-form ignores start and end outside an animate options object", () => {
    const source = `<script>
import { ON } from "lusiajs";
const range = { start: 5, end: 10 };
</script>
<div animate={{ on: ON.SCROLL, options: { start: [EDGE.TOP, EDGE.BOTTOM] } }}>x</div>`;
    expect(codes(source)).not.toContain("scroll-old-form");
  });

  test("scroll-old-form flags an old form in a script const used as animate", () => {
    const source = `<script>
import { ON } from "lusiajs";
const fade = { on: ON.SCROLL, options: { start: 0.2 } };
</script>
<div animate={fade}>x</div>`;
    expect(codes(source).filter((code) => code === "scroll-old-form")).toHaveLength(1);
  });

  test("scroll-old-form reports a script const once when it is used twice", () => {
    const source = `<script>
import { ON } from "lusiajs";
const fade = { on: ON.SCROLL, options: { end: 0.9 } };
</script>
<div animate={fade}>x</div>
<p animate={fade}>y</p>`;
    expect(codes(source).filter((code) => code === "scroll-old-form")).toHaveLength(1);
  });

  test("scroll-old-form flags an old form in listen options for EVENT.SCROLL", () => {
    const source = `<script>
import { listen, EVENT } from "lusiajs";
listen(el, EVENT.SCROLL, fn, { start: 0.2 });
</script>`;
    expect(codes(source)).toContain("scroll-old-form");
  });

  test("scroll-old-form flags every option listen lost, also in the pair form", () => {
    const source = `<script>
import { listen, EVENT, EDGE } from "lusiajs";
listen(el, EVENT.SCROLL, fn, { start: [EDGE.TOP, EDGE.BOTTOM], part: true });
listen(window, EVENT.SCROLL, fn);
</script>`;
    expect(codes(source).filter((code) => code === "scroll-old-form")).toHaveLength(2);
  });

  test("scroll-old-form ignores listen options for other events", () => {
    const source = `<script>
import { listen, EVENT } from "lusiajs";
listen(el, EVENT.VIEW, fn, { start: 0.2 });
</script>`;
    expect(codes(source)).not.toContain("scroll-old-form");
  });

  test("scroll-old-form ignores files without ON.SCROLL", () => {
    expect(codes("<div animate={{ on: ON.VIEW, options: { start: 0.2 } }}>")).not.toContain(
      "scroll-old-form",
    );
  });
});

describe("lint options", () => {
  test("a configured level overrides the rule's own severity", () => {
    const issues = lintLusia('<div animate="fade">x</div>', childProps, {
      rules: { "animate-keyframes": "warn" },
    });
    expect(issues.map((issue) => issue.severity)).toEqual(["warning"]);
    expect(
      lintLusia("<p>{ }</p>", childProps, {
        rules: { "empty-expression": "error" },
      }).map((issue) => issue.severity),
    ).toEqual(["error"]);
  });

  test("off skips the rule", () => {
    expect(
      codes('<div animate="fade">x</div>', {
        rules: { "animate-keyframes": "off" },
      }),
    ).toEqual([]);
    expect(codes(`${BADGE_IMPORT}<p>hi</p>`, { rules: { "unused-import": "off" } })).toEqual([]);
  });

  test("an empty settings object keeps the defaults", () => {
    expect(codes('<div animate="fade">x</div>', { rules: {} })).toEqual(["animate-keyframes"]);
  });
});

describe("lint disable comments", () => {
  test("disable-next-line hides the finding on the next line only", () => {
    const source =
      "<p>{ }</p>\n<!-- lusia-lint-disable-next-line empty-expression -->\n<p>{ }</p>\n";
    expect(lintLusia(source, childProps).map((issue) => issue.line)).toEqual([1]);
  });

  test("disable hides the rest of the file", () => {
    const source = "<!-- lusia-lint-disable empty-expression -->\n<p>{ }</p>\n<p>{ }</p>\n";
    expect(lintLusia(source, childProps)).toEqual([]);
  });

  test("a disable comment names only its rules", () => {
    const source = "<!-- lusia-lint-disable empty-expression -->\n<p>{ }</p>\n<ELSE>\n";
    expect(codes(source)).toEqual(["flow-chain"]);
  });

  test("a disable comment with no code turns every rule off", () => {
    const source = "<!-- lusia-lint-disable -->\n<p>{ }</p>\n<ELSE>\n";
    expect(lintLusia(source, childProps)).toEqual([]);
  });

  test("disableComments: false ignores the comments", () => {
    const source = "<!-- lusia-lint-disable -->\n<p>{ }</p>\n";
    expect(codes(source, { disableComments: false })).toEqual(["empty-expression"]);
  });
});

describe("lint fixes", () => {
  test("unused-import removes the whole import line", () => {
    const source = `${BADGE_IMPORT}<p>hi</p>`;
    expect(applyFixes(source, lintLusia(source, childProps))).toBe(
      "<script>\n</script>\n<p>hi</p>",
    );
  });

  test("a finding with no fix leaves the source alone", () => {
    const source = "<p>{ }</p>";
    expect(applyFixes(source, lintLusia(source, childProps))).toBe(source);
  });
});
