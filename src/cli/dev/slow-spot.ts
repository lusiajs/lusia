import { ANSI, paint } from "../log/color.ts";

/** Something slow that the page of `lusia dev` noticed. */
export interface SlowSpot {
  title: string;
  lines: string[];
}

const MOST_LINES = 10;
const CONTROL_CHARACTERS = /[\x00-\x1f\x7f]/g;

/** The report comes from the page, so its text is checked and cleaned before it is printed. */
export function toSlowSpot({ title, lines }: Record<string, unknown>): SlowSpot | null {
  if (typeof title !== "string" || !Array.isArray(lines)) return null;
  if (!lines.every((line) => typeof line === "string")) return null;
  return { title: clean(title), lines: lines.slice(0, MOST_LINES).map(clean) };
}

function clean(text: string): string {
  return text.replace(CONTROL_CHARACTERS, "").slice(0, 200);
}

export function formatSlowSpot({ title, lines }: SlowSpot, color: boolean): string {
  const label = color ? paint("slow", ANSI.yellow) : "slow";
  return [`${label}  ${title}`, ...lines.map((line) => `        ${line}`)].join("\n");
}
