import { readTags } from "#compiler/parse/tags.ts";
import {
  attributeText,
  closingTagStart,
  hasAttribute,
  openingTags,
  plainElements,
  type OpeningTag,
} from "../elements.ts";
import type { LintFinding, LintRule } from "../types.ts";

const NAMING_ATTRIBUTES = ["aria-label", "aria-labelledby", "title"];
const COMMENT = /<!--[\s\S]*?-->/g;
const COMPONENT_OR_PART = /<\/?[A-Z]/;

/** A <button> or <a href> whose screen reader name is empty. */
export const buttonName: LintRule = ({ markup }) =>
  plainElements(markup).flatMap((tag) => {
    if (!isNamed(tag)) return [];
    const content = contentOf(markup, tag);
    if (content === undefined || hasName(tag, content)) return [];
    return [buttonNameFinding(tag)];
  });

function isNamed(tag: OpeningTag): boolean {
  return tag.name === "button" || (tag.name === "a" && hasAttribute(tag, "href"));
}

/** The markup between the tag and its close tag, with comments left out. */
function contentOf(markup: string, tag: OpeningTag): string | undefined {
  const close = closingTagStart(markup, tag);
  return close === undefined ? undefined : markup.slice(tag.end, close).replace(COMMENT, "");
}

function hasName(tag: OpeningTag, content: string): boolean {
  return (
    NAMING_ATTRIBUTES.some((name) => hasAttribute(tag, name)) ||
    content.includes("{") ||
    COMPONENT_OR_PART.test(content) ||
    hasVisibleText(content) ||
    hasNamedImage(content)
  );
}

function hasVisibleText(content: string): boolean {
  let position = 0;
  for (const tag of readTags(content, [])) {
    if (content.slice(position, tag.start).trim() !== "") return true;
    position = tag.end;
  }
  return content.slice(position).trim() !== "";
}

function hasNamedImage(content: string): boolean {
  return openingTags(content).some(
    (tag) => tag.name === "img" && (attributeText(tag, "alt") ?? "").trim() !== "",
  );
}

function buttonNameFinding(tag: OpeningTag): LintFinding {
  const role = tag.name === "a" ? "link" : "button";
  return {
    offset: tag.start,
    code: "button-name",
    message: `This <${tag.name}> has no name. A screen reader says only "${role}". Add text or aria-label="...".`,
    severity: "warning",
  };
}
