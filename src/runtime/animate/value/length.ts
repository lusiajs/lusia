const LENGTH_UNITS = new Set(
  "px em rem ex ch lh rlh cm mm in pt pc q % vw vh vi vb vmin vmax svw svh svi svb svmin svmax lvw lvh lvi lvb lvmin lvmax dvw dvh dvi dvb dvmin dvmax cqw cqh cqi cqb cqmin cqmax".split(
    " ",
  ),
);

/** A number is px. A string is a number with a unit, such as "10%" or "5rem". */
export type Length = number | string;

export interface LengthParts {
  value: number;
  unit: string;
}

const LENGTH_TEXT = /^(-?(?:\d+\.?\d*|\.\d+))([a-z%]*)$/i;

/** Units that measure a length, so two of them can blend through calc(). */
export function isLength(unit: string): boolean {
  return LENGTH_UNITS.has(unit.toLowerCase());
}

/** Reads a Length into its number and lowercase unit. Returns undefined when it is not a length. */
export function readLength(length: Length): LengthParts | undefined {
  if (typeof length === "number") {
    return Number.isFinite(length) ? { value: length, unit: "px" } : undefined;
  }
  return readLengthText(length.trim());
}

function readLengthText(text: string): LengthParts | undefined {
  const match = LENGTH_TEXT.exec(text);
  if (!match) return undefined;
  const value = Number(match[1]);
  const unit = match[2]!.toLowerCase();
  if (unit === "") return value === 0 ? { value, unit: "px" } : undefined;
  return isLength(unit) ? { value, unit } : undefined;
}

/** Measures a length in px with a hidden probe, so rem, vh and the other units become px. */
export function toPx(parts: LengthParts): number {
  const probe = document.createElement("div");
  probe.style.position = "absolute";
  probe.style.visibility = "hidden";
  probe.style.width = `${Math.abs(parts.value)}${parts.unit}`;
  document.body.appendChild(probe);
  const width = probe.getBoundingClientRect().width;
  probe.remove();
  return Math.sign(parts.value) * width;
}
