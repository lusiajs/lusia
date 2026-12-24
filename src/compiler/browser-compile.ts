import type * as sass from "sass";
import { transform } from "sucrase";
import { LusiaError } from "./errors/error.ts";
import { compileParts } from "./pipeline.ts";
import { parse, type Section } from "./parse/sections.ts";
import { scopeCss, styleMode } from "./style/modes.ts";
import { DEFAULT_SCREENS, type Screens } from "#runtime/screen/screens.ts";
import { compileSectionScss, type Sass } from "./style/scss-text.ts";
import type { StyleResult } from "./style/sass.ts";

export interface BrowserOptions {
  /** Sass importers. They are the only way `@use` and `@import` find files in the browser. */
  importers?: sass.Importer[];
  /** Screen sizes for the screen() mixin and SCREEN styles. Default: PHONE, TABLET, DESKTOP. */
  screens?: Screens;
}

export interface BrowserCompile {
  code: string;
}

/** `compiler` is read only when a style needs Sass. */
export function compileWithSass(
  compiler: () => Sass,
  source: string,
  file: string,
  options: BrowserOptions = {},
): BrowserCompile {
  checkScriptSyntax(source, file);
  const screens = options.screens ?? DEFAULT_SCREENS;
  const importers = options.importers ?? [];
  const { code } = compileParts(source, file, {
    dev: true,
    displayFile: file,
    styles: (style, _index, id) => browserStyle(compiler, style, file, id, importers, screens),
    screens,
  });
  return { code: stripTypes(code, file) };
}

/** Throws a SyntaxError with `loc` on bad syntax. */
export function stripTypes(code: string, file: string): string {
  return transform(code, { transforms: ["typescript"], filePath: file }).code;
}

// The generated code moves lines around, so the script is checked on its own, with the source's line numbers.
function checkScriptSyntax(source: string, file: string): void {
  const script = parse(source, file).script;
  if (!script) return;
  try {
    stripTypes(script.content, file);
  } catch (error) {
    const loc = (error as { loc?: { line: number; column: number } }).loc;
    if (!(error instanceof SyntaxError) || !loc) throw error;
    const line = script.line + loc.line - 1;
    throw new LusiaError(cleanSyntaxMessage(error.message), file, line, loc.column, {
      hint: "Fix the TypeScript in the script.",
    });
  }
}

export function cleanSyntaxMessage(message: string): string {
  return message.replace(/^Error transforming [^:]*: /, "").replace(/ \(\d+:\d+\)$/, "");
}

/** True when a `<style>` of the file is not plain CSS. */
export function needsSass(source: string, file: string): boolean {
  return parse(source, file).styles.some(isScss);
}

function isScss(style: Section): boolean {
  return style.attrs.lang !== "css";
}

function browserStyle(
  compiler: () => Sass,
  style: Section,
  file: string,
  id: string,
  importers: sass.Importer[],
  screens: Screens,
): StyleResult {
  const css = isScss(style)
    ? compileSectionScss(compiler(), style, file, importers, screens)
    : style.content;
  return { css: scopeCss(css, id, styleMode(style)).trim(), deps: [], ms: 0, cached: false };
}
