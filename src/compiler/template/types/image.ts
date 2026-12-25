import type { Template } from "./template.ts";

/** The parts inside `<img ...> ... </img>`. */
export interface ImageBinding {
  kind: "image";
  loading: Template | undefined;
  fallback: Template | undefined;
}
