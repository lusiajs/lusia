import type { Template } from "../types/template.ts";

/** What one component file's markup shares across all its scanners. */
export interface ScanScope {
  components: ReadonlySet<string>;
  /** The ids of the CONTENT tags read so far. The plain one has no id. */
  contentIds: Set<string | undefined>;
  /** Where each <img> with a closing </img> starts. */
  images: ReadonlySet<number>;
  /** The classes every element gets, space-separated. Empty when the component has no styles. */
  classes: string;
}

export function isBlank(template: Template): boolean {
  return template.html.trim() === "" && template.bindings.length === 0;
}

/** Scans markup up to `close`. `parts` collects the CONTENT_PART blocks directly inside a component's tags. */
export type ScanUntil = (close: string, parts?: Map<string, Template>) => Template;
