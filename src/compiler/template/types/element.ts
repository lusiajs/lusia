import type { AttrBinding, AttrPart, BindBinding, EventBinding, NamedExpr } from "./attribute.ts";
import type { Expr } from "./expression.ts";

export interface ElementBinding {
  kind: "element";
  attrs: AttrBinding[];
  events: EventBinding[];
  binds: BindBinding[];
  /** `class:name={isOn}`: each class is on while its value is true. */
  classes?: NamedExpr[];
  /** `style:name={value}`: each one sets a CSS property. */
  styles?: NamedExpr[];
  animate?: Expr;
  /** `use={fn}` or `use={[fn, other]}`: functions that get the element. */
  use?: Expr;
  /** Every attribute and `on` event of a tag that has a `{...object}`, in order. `attrs` is empty then. */
  spread?: AttrBinding[];
  /** The whole text of a title or textarea, when it has an expression. */
  text?: AttrPart[];
}
