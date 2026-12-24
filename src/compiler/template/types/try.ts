import type { Expr } from "./expression.ts";
import type { Template } from "./template.ts";

export interface TryBinding {
  kind: "try";
  body: Template;
  /** The name CATCH gives the error, when it has `as={name}`. */
  error: Expr | undefined;
  caught: Template;
}
