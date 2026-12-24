import {
  compileWithSass,
  needsSass,
  type BrowserCompile,
  type BrowserOptions,
} from "./browser-compile.ts";

export { LusiaError } from "./errors/error.ts";
export {
  cleanSyntaxMessage,
  stripTypes,
  type BrowserCompile,
  type BrowserOptions,
} from "./browser-compile.ts";

/** Like compileForBrowser in browser.ts, but Sass is downloaded the first time a file has a style that needs it. */
export async function compileForBrowser(
  source: string,
  file: string,
  options?: BrowserOptions,
): Promise<BrowserCompile> {
  if (!needsSass(source, file)) {
    return compileWithSass(
      () => {
        throw new Error("Sass is not loaded");
      },
      source,
      file,
      options,
    );
  }
  const sass = await import("sass");
  return compileWithSass(() => sass, source, file, options);
}
