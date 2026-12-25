import * as sass from "sass";
import type { Screens } from "#runtime/screen/screens.ts";
import { compileScssWith } from "./scss-text.ts";

export function compileScssText(
  content: string,
  file: string,
  importers: sass.Importer[],
  line?: number,
  screens?: Screens,
): string {
  return compileScssWith(sass, content, file, importers, line, screens);
}
