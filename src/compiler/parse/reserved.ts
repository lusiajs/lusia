/** Built-in tags. They cannot be used as component names. */
export const RESERVED_TAGS: ReadonlySet<string> = new Set([
  "IF",
  "ELSEIF",
  "ELSE",
  "EACH",
  "FOR",
  "CONTENT",
  "CONTENT_AT",
  "RENDER",
  "PORTAL",
  "HTML",
  "TRY",
  "CATCH",
  "LOADING",
  "FALLBACK",
  "OPTIONS",
]);
