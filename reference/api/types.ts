export type ApiKind = "function" | "type" | "markup" | "style" | "value";
export type ApiGroup =
  | "basics"
  | "reactivity"
  | "events"
  | "flow"
  | "components"
  | "styling"
  | "motion"
  | "routing"
  | "testing";

export interface ApiMember {
  members?: ApiMember[];
  name: string;
  summary: string;
  /** Marks the member the runtime uses when none is given. At most one per list. */
  default?: true;
}

/** A key the entry accepts in an object, such as the `options` of an animate item. */
export interface ApiOption {
  name: string;
  type: string;
  /** The default value as code, such as "0.15". Left out when the default is none. */
  default?: string;
  summary: string;
}

/** A parameter of a function, by its name in the signature. */
export interface ApiParameter {
  name: string;
  summary: string;
}

/** An example beside `example`, for a second use that `example` does not show. */
export interface ApiExample {
  title?: string;
  code: string;
}

export interface ApiEntry {
  id: string;
  name: string;
  kind: ApiKind;
  group: ApiGroup;
  signature: string;
  summary: string;
  bullets: string[];
  /** A small table after the bullets. The first row is the header. */
  table?: string[][];
  example: string;
  /** Extra examples, after `example`. */
  examples?: ApiExample[];
  /** For an enum object: its members, completed after `NAME.`. */
  members?: ApiMember[];
  /** The keys an object argument takes, such as `options`. */
  options?: ApiOption[];
  /** The parameters of a function, in signature order. */
  parameters?: ApiParameter[];
}
