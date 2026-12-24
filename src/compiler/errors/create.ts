import { CODES, type ErrorCodeName } from "./codes.ts";
import type { LusiaError } from "./error.ts";
import { errorFrom, type Span, type Values } from "./fill.ts";

export { fill } from "./fill.ts";
export type { Span, Values } from "./fill.ts";

export function lusiaError(code: ErrorCodeName, values?: Values, span?: Span): LusiaError {
  return errorFrom(CODES[code], code, values, span);
}
