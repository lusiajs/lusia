import { oldScrollFormsAt } from "#compiler/template/check/animate-keys.ts";
import type { OldScrollForm } from "#compiler/template/check/scroll-form.ts";
import { oldScrollFormsInListen } from "#compiler/template/check/scroll-listen.ts";
import type { LintContext, LintFinding } from "../types.ts";

const ANIMATE_EXPRESSION = /\banimate=\{/g;

/** Flags the old start and end forms in SCROLL animate items and in `listen(..., EVENT.SCROLL, ...)` options. */
export function scrollLines({ source, markup, script, scriptOffset }: LintContext): LintFinding[] {
  if (!source.includes("SCROLL")) return [];
  const range = { from: scriptOffset, to: scriptOffset + script.length };
  const forms = new Map<number, OldScrollForm>();
  for (const match of markup.matchAll(ANIMATE_EXPRESSION)) {
    const start = match.index + "animate={".length;
    for (const form of oldScrollFormsAt(source, start, range)) forms.set(form.offset, form);
  }
  for (const form of oldScrollFormsInListen(source, range)) forms.set(form.offset, form);
  return [...forms.values()].map(toFinding);
}

function toFinding({ offset, key }: OldScrollForm): LintFinding {
  return {
    offset,
    code: "scroll-old-form",
    message: `${key} must be a pair [element edge, screen edge]. Write ${key}: [EDGE.TOP, EDGE.BOTTOM].`,
    severity: "error",
  };
}
