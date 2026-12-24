import { stripAnsi } from "./color.ts";

const ELLIPSIS = "…";
const RESET = "\x1b[0m";
const CODE_SPLIT = /(\x1b\[[0-9;]*m)/;
const CODE_ONLY = /^\x1b\[[0-9;]*m$/;

export function visibleLength(text: string): number {
  return Array.from(stripAnsi(text)).length;
}

/** Cuts a line to `width` visible characters and ends it with an ellipsis. Color codes stay, and a reset follows a cut. */
export function cutLine(line: string, width: number): string {
  if (visibleLength(line) <= width) return line;
  if (width <= 0) return "";
  const limit = width - 1;
  let kept = "";
  let visible = 0;
  for (const token of line.split(CODE_SPLIT)) {
    if (CODE_ONLY.test(token)) {
      kept += token;
      continue;
    }
    for (const char of token) {
      if (visible === limit) return `${kept}${ELLIPSIS}${resetIfColored(kept)}`;
      kept += char;
      visible++;
    }
  }
  return kept;
}

function resetIfColored(kept: string): string {
  return kept.includes("\x1b[") ? RESET : "";
}
