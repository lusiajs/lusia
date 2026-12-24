import * as sass from "sass";
import { compileWithSass, type BrowserCompile, type BrowserOptions } from "./browser-compile.ts";

export { LusiaError } from "./errors/error.ts";
export {
  cleanSyntaxMessage,
  stripTypes,
  type BrowserCompile,
  type BrowserOptions,
} from "./browser-compile.ts";

/** Compiles one file at once. It loads Sass with the page: use browser-lazy.ts to load Sass only when needed. */
export function compileForBrowser(
  source: string,
  file: string,
  options?: BrowserOptions,
): BrowserCompile {
  return compileWithSass(() => sass, source, file, options);
}
