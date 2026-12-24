import type { MapSegment } from "./decode.ts";
import { encodeVlq } from "./vlq.ts";

/** Each field is relative to the one before it: the generated column per line, the rest across the file. */
export function encodeMappings(lines: readonly (readonly MapSegment[])[]): string {
  let source = 0;
  let sourceLine = 0;
  let sourceColumn = 0;
  let name = 0;

  function encodeSegment(segment: MapSegment, previousColumn: number): string {
    const column = encodeVlq(segment.column - previousColumn);
    if (segment.source === -1) return column;
    const place =
      encodeVlq(segment.source - source) +
      encodeVlq(segment.sourceLine - sourceLine) +
      encodeVlq(segment.sourceColumn - sourceColumn);
    ({ source, sourceLine, sourceColumn } = segment);
    if (segment.name === -1) return column + place;
    const named = encodeVlq(segment.name - name);
    name = segment.name;
    return column + place + named;
  }

  return lines
    .map((segments) =>
      segments
        .map((segment, index) => encodeSegment(segment, segments[index - 1]?.column ?? 0))
        .join(","),
    )
    .join(";");
}
