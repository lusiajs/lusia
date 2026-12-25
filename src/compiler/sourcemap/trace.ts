import { decodeMappings, type MapSegment } from "./decode.ts";

/** A 0-based position. */
export interface MapPlace {
  line: number;
  column: number;
}

/** Finds the .lusia position of a position in the code compiled from it. */
export type Tracer = (line: number, column: number) => MapPlace | undefined;

/** `code` is the compiled code and `map` its source map, as `compile` returns them. */
export function createTracer(code: string, map: string): Tracer {
  const { mappings, sourcesContent } = JSON.parse(map) as {
    mappings: string;
    sourcesContent: string[];
  };
  const segments = decodeMappings(mappings);
  const codeLines = code.split("\n");
  const sourceLines = sourcesContent[0]!.split("\n");
  return (line, column) => {
    const segment = segmentAt(segments[line] ?? [], column);
    if (!segment) return undefined;
    const { sourceLine, sourceColumn } = segment;
    const offset = column - segment.column;
    const compiled = codeLines[line]!.slice(segment.column, column);
    // Past the copied text the code is generated, so the last known position is the best one.
    const isCopied = sourceLines[sourceLine]!.startsWith(compiled, sourceColumn);
    return { line: sourceLine, column: isCopied ? sourceColumn + offset : sourceColumn };
  };
}

/** The last segment that starts at or before `column`. */
function segmentAt(segments: readonly MapSegment[], column: number): MapSegment | undefined {
  return segments.findLast((segment) => segment.column <= column);
}
