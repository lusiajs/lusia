import { readTags } from "#compiler/parse/tags.ts";
import { hasSpreadAttribute, tagAttributes, type AttributeName } from "./attributes.ts";

export interface OpeningTag {
  name: string;
  start: number;
  end: number;
  attributes: AttributeName[];
  /** True when the tag has a {...spread}, whose attributes are unknown. */
  spread: boolean;
}

/** Every opening tag, component tags included. Closing tags are left out. */
export function openingTags(markup: string): OpeningTag[] {
  return readTags(markup, [])
    .filter((tag) => !tag.closing)
    .map((tag) => {
      const nameEnd = tag.start + 1 + tag.name.length;
      return {
        name: tag.name,
        start: tag.start,
        end: tag.end,
        attributes: tagAttributes(markup, nameEnd),
        spread: hasSpreadAttribute(markup, nameEnd),
      };
    });
}

/** The lower-case HTML elements that the accessibility rules check. Skips components, spreads and aria-hidden="true". */
export function plainElements(markup: string): OpeningTag[] {
  return openingTags(markup).filter(
    (tag) => /^[a-z]/.test(tag.name) && !tag.spread && attributeText(tag, "aria-hidden") !== "true",
  );
}

/** True when the attribute is present, whatever its value: bare, static or an expression. */
export function hasAttribute(tag: OpeningTag, name: string): boolean {
  return tag.attributes.some((attribute) => attribute.name === name);
}

export function attributeOf(tag: OpeningTag, name: string): AttributeName | undefined {
  return tag.attributes.find((attribute) => attribute.name === name);
}

/** The static text of an attribute, or undefined when it is missing, bare or an expression. */
export function attributeText(tag: OpeningTag, name: string): string | undefined {
  return attributeOf(tag, name)?.text;
}

/** Offset of the `</name>` that closes the tag, or undefined when the tag never closes. */
export function closingTagStart(markup: string, tag: OpeningTag): number | undefined {
  const escaped = tag.name.replace(/[.]/g, "\\.");
  const close = new RegExp(`</${escaped}\\s*>`).exec(markup.slice(tag.end));
  return close ? tag.end + close.index : undefined;
}
