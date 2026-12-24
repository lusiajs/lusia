import { hasAttribute, plainElements, type OpeningTag } from "../elements.ts";
import type { LintFinding, LintRule } from "../types.ts";

/** An <img> with no alt attribute. alt="" is valid: it marks a decorative image. */
export const imageAlt: LintRule = ({ markup }) =>
  plainElements(markup)
    .filter((tag) => tag.name === "img" && !hasAttribute(tag, "alt"))
    .map(imageAltFinding);

function imageAltFinding(tag: OpeningTag): LintFinding {
  return {
    offset: tag.start,
    code: "image-alt",
    message:
      'This image has no alt text. A screen reader cannot describe it. Add alt="...", or alt="" if it is only decoration.',
    severity: "warning",
  };
}
