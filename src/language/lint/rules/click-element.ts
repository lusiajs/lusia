import { hasAttribute, plainElements, type OpeningTag } from "../elements.ts";
import type { LintFinding, LintRule } from "../types.ts";

/** Tags a keyboard can already reach and operate. */
const KEYBOARD_TAGS = new Set([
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
]);

/** onclick on a tag that a keyboard cannot reach, with no role or tabindex to make it reachable. */
export const clickElement: LintRule = ({ markup }) =>
  plainElements(markup)
    .filter(
      (tag) =>
        !KEYBOARD_TAGS.has(tag.name) &&
        hasAttribute(tag, "onclick") &&
        !hasAttribute(tag, "role") &&
        !hasAttribute(tag, "tabindex"),
    )
    .map(clickFinding);

function clickFinding(tag: OpeningTag): LintFinding {
  return {
    offset: tag.start,
    code: "click-element",
    message: `A keyboard cannot use this <${tag.name}>. onclick works only with a mouse here. Use a <button>.`,
    severity: "warning",
  };
}
