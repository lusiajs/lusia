const DIGITS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const CONTINUATION = 32;
const VALUE_MASK = 31;
const SHIFT = 5;

/** The value of each digit, by character code. */
const VALUES = new Uint8Array(128);
for (let value = 0; value < DIGITS.length; value++) VALUES[DIGITS.charCodeAt(value)] = value;

/** One mapping with absolute, 0-based values. `source` is -1 when the code has no source. */
export interface MapSegment {
  column: number;
  source: number;
  sourceLine: number;
  sourceColumn: number;
  /** -1 when the segment has no name. */
  name: number;
}

/** Reads the `mappings` field of a source map: one list of segments per generated line. */
export function decodeMappings(mappings: string): MapSegment[][] {
  const lines: MapSegment[][] = [];
  let source = 0;
  let sourceLine = 0;
  let sourceColumn = 0;
  let name = 0;
  for (const line of mappings.split(";")) {
    const segments: MapSegment[] = [];
    let column = 0;
    for (const text of line === "" ? [] : line.split(",")) {
      const fields = decodeFields(text);
      column += fields[0]!;
      if (fields.length < 4) {
        segments.push({ column, source: -1, sourceLine: 0, sourceColumn: 0, name: -1 });
        continue;
      }
      source += fields[1]!;
      sourceLine += fields[2]!;
      sourceColumn += fields[3]!;
      if (fields.length > 4) name += fields[4]!;
      segments.push({
        column,
        source,
        sourceLine,
        sourceColumn,
        name: fields.length > 4 ? name : -1,
      });
    }
    lines.push(segments);
  }
  return lines;
}

function decodeFields(text: string): number[] {
  const fields: number[] = [];
  let value = 0;
  let shift = 0;
  for (let index = 0; index < text.length; index++) {
    const digit = VALUES[text.charCodeAt(index)]!;
    value += (digit & VALUE_MASK) << shift;
    if (digit & CONTINUATION) {
      shift += SHIFT;
      continue;
    }
    fields.push(value & 1 ? -(value >> 1) : value >> 1);
    value = 0;
    shift = 0;
  }
  return fields;
}
