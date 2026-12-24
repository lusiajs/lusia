import { maskNonCode } from "#compiler/props/mask.ts";
import { findShadow } from "#compiler/props/shadow.ts";

const TIMERS = ["setTimeout", "setInterval", "clearTimeout", "clearInterval"];

/** The line that gives a component its own timers, or nothing when it uses none. A name the script declares or imports stays its own. */
export function timersLine(script: string, markup: string, imports: string): string[] {
  const code = maskNonCode(script);
  const names = TIMERS.filter((name) => {
    const call = new RegExp(`(?<![\\w$.])${name}\\b`);
    if (!call.test(code) && !call.test(markup)) return false;
    return !new RegExp(`\\b${name}\\b`).test(imports) && !findShadow(code, new Set([name]));
  });
  if (names.length === 0) return [];
  return [`  const { ${names.join(", ")} } = __componentTimers(__cleanups);`];
}
