import type { Expr } from "./expression.ts";
import type { Template } from "./template.ts";

export interface EachBinding {
  kind: "each";
  list: Expr;
  /** Plain names, not expressions: they are declared as parameters. */
  item?: string;
  index?: string;
  key?: Expr;
  /** Set by `lazy`: only the rows near the screen are created. */
  lazy?: true;
  body: Template;
}
