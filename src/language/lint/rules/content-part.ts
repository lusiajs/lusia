import { readTags, opensElement } from "#compiler/parse/tags.ts";
import { blankSections } from "../../parse/sections.ts";
import type { LintFinding, LintRule } from "../types.ts";

const PART = "CONTENT_PART";
const ID = /\sid=["']([^"']+)["']/;
const CONTENT_ID = /<CONTENT\s+id=["']([^"']+)["']/g;

/** A CONTENT_PART whose component has no CONTENT with that id is never shown. */
export const contentPart: LintRule = ({ markup, childSource }) => {
  const findings: LintFinding[] = [];
  const open: string[] = [];
  for (const tag of readTags(markup, [])) {
    if (tag.closing) {
      const index = open.lastIndexOf(tag.name);
      if (index !== -1) open.length = index;
      continue;
    }
    const component = open.at(-1);
    if (tag.name === PART && component !== undefined) {
      const id = ID.exec(markup.slice(tag.start, tag.end))?.[1];
      const child = childSource(component);
      if (id !== undefined && child && !contentIds(child.source).has(id)) {
        findings.push(finding(tag.start, component, id));
      }
    }
    if (opensElement(tag)) open.push(tag.name);
  }
  return findings;
};

function contentIds(source: string): Set<string> {
  return new Set([...blankSections(source).matchAll(CONTENT_ID)].map((match) => match[1]!));
}

function finding(offset: number, component: string, id: string): LintFinding {
  return {
    offset,
    code: "content-part",
    message: `This part is not shown. ${component} has no <CONTENT id="${id}" />.`,
    severity: "warning",
  };
}
