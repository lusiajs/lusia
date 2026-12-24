import type { Template } from "./template.ts";

/** The parts inside `<img ...> ... </img>`. */
export interface ImageBinding {
  kind: "image";
  fallback: Template | undefined;
  caught: Template | undefined;
}
