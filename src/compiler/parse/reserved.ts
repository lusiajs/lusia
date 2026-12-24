/** Built-in tags. They cannot be used as component names. */
export const RESERVED_TAGS: ReadonlySet<string> = new Set([
  "IF",
  "ELSEIF",
  "ELSE",
  "EACH",
  "FOR",
  "CONTENT",
  "CONTENT_PART",
  "COMPONENT",
  "PORTAL",
  "HTML",
  "TRY",
  "CATCH",
  "FALLBACK",
]);
