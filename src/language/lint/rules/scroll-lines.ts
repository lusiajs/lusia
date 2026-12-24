import { oldScrollFormsAt } from "#compiler/template/check/animate-keys.ts";
import type { Entry } from "#compiler/template/check/literals.ts";
import type { OldScrollForm } from "#compiler/template/check/scroll-form.ts";
import { removedScrollOptions } from "#compiler/template/check/scroll-listen.ts";
import type { LintContext, LintFinding } from "../types.ts";

const ANIMATE_EXPRESSION = /\banimate=\{/g;

/** Flags the old start and end forms in SCROLL animate items, and the options `listen(..., EVENT.SCROLL, ...)` lost. */
export function scrollLines({ source, markup, script, scriptOffset }: LintContext): LintFinding[] {
  if (!source.includes("SCROLL")) return [];
  const range = { from: scriptOffset, to: scriptOffset + script.length };
  const forms = new Map<number, OldScrollForm>();
  for (const match of markup.matchAll(ANIMATE_EXPRESSION)) {
    const start = match.index + "animate={".length;
    for (const form of oldScrollFormsAt(source, start, range)) forms.set(form.offset, form);
  }
  const removed = removedScrollOptions(source, range).map(removedFinding);
  return [...[...forms.values()].map(toFinding), ...removed];
}

function toFinding({ offset, key }: OldScrollForm): LintFinding {
  return {
    offset,
    code: "scroll-old-form",
    message: `${key} must be a pair [element edge, screen edge]. Write ${key}: [EDGE.TOP, EDGE.BOTTOM].`,
    severity: "error",
  };
}

function removedFinding({ keyOffset, key }: Entry): LintFinding {
  return {
    offset: keyOffset,
    code: "scroll-old-form",
    message: `listen() with EVENT.SCROLL has no ${key} option. It gives how far the page or a box is scrolled. To follow one element, use animate with ON.SCROLL.`,
    severity: "error",
  };
}
