import {
  attributeOf,
  attributeText,
  hasAttribute,
  openingTags,
  plainElements,
  closingTagStart,
  type OpeningTag,
} from "../elements.ts";
import type { LintFinding, LintRule } from "../types.ts";

const FIELD_TAGS = new Set(["input", "select", "textarea"]);
const LABELING_ATTRIBUTES = ["aria-label", "aria-labelledby", "title", "placeholder"];
const SKIPPED_INPUT_TYPES = new Set(["hidden", "submit", "button", "reset", "image"]);

interface LabelSet {
  /** The `for` ids of labels in the file. */
  ids: Set<string>;
  /** The spans of <label> elements, which wrap the field inside them. */
  spans: Array<{ start: number; end: number }>;
  /** A label whose `for` is an expression, or a spread, may label any field. */
  anyField: boolean;
}

/** A form field with no label. The label may wrap the field, use for="id", or be an attribute. */
export const inputLabel: LintRule = ({ markup }) => {
  const labels = labelSet(markup);
  return plainElements(markup)
    .filter((tag) => FIELD_TAGS.has(tag.name) && needsLabel(tag, labels))
    .map(inputLabelFinding);
};

function labelSet(markup: string): LabelSet {
  const labels = openingTags(markup).filter((tag) => tag.name === "label");
  return {
    ids: new Set(labels.flatMap((tag) => forId(tag))),
    spans: labels.map((tag) => ({ start: tag.start, end: labelEnd(markup, tag) })),
    anyField: labels.some((tag) => tag.spread || attributeOf(tag, "for")?.value === "expression"),
  };
}

function forId(tag: OpeningTag): string[] {
  const id = attributeText(tag, "for");
  return id === undefined ? [] : [id];
}

function labelEnd(markup: string, tag: OpeningTag): number {
  return closingTagStart(markup, tag) ?? markup.length;
}

function needsLabel(tag: OpeningTag, labels: LabelSet): boolean {
  if (isSkippedType(tag)) return false;
  if (LABELING_ATTRIBUTES.some((name) => hasAttribute(tag, name))) return false;
  if (attributeOf(tag, "id")?.value === "expression") return false;
  if (labels.anyField) return false;
  if (labels.spans.some((span) => tag.start > span.start && tag.start < span.end)) return false;
  const id = attributeText(tag, "id");
  return id === undefined || !labels.ids.has(id);
}

function isSkippedType(tag: OpeningTag): boolean {
  if (tag.name !== "input") return false;
  const type = attributeOf(tag, "type");
  if (type?.value === "expression") return true;
  return SKIPPED_INPUT_TYPES.has((type?.text ?? "").trim().toLowerCase());
}

function inputLabelFinding(tag: OpeningTag): LintFinding {
  return {
    offset: tag.start,
    code: "input-label",
    message: `This <${tag.name}> has no label. A screen reader cannot say what to type. Put it in a <label>, or add aria-label="...".`,
    severity: "warning",
  };
}
