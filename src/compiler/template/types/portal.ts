import type { AttrPart } from "./attribute.ts";
import type { Template } from "./template.ts";

/** `<PORTAL target="body">`: the body is placed in another element of the page. */
export interface PortalBinding {
  kind: "portal";
  target: AttrPart[];
  body: Template;
}
