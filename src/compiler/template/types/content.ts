/** `<CONTENT />`: where a component renders the children its parent gave it. */
export interface ContentBinding {
  kind: "content";
  /** Set by `<CONTENT id="header" />`: it takes the parent's `<CONTENT_PART id="header">`. */
  id?: string;
}
