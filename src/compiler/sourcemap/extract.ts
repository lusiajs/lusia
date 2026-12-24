import type { MapSegment } from "./decode.ts";
import { encodeMappings } from "./encode.ts";

const MARKER = /\/\*@(\d+):(\d+)\*\//g;

export interface Extracted {
  code: string;
  /** A version 3 source map, as JSON. */
  map: string;
}

/** Removes the markers from generated code and returns the source map that they describe. */
export function extractSourceMap(generated: string, file: string, source: string): Extracted {
  const codeLines: string[] = [];
  const lineSegments: MapSegment[][] = [];
  for (const line of generated.split("\n")) {
    const stripped = stripLine(line);
    codeLines.push(stripped.code);
    lineSegments.push(stripped.segments);
  }
  const map = {
    version: 3,
    sources: [file],
    sourcesContent: [source],
    names: [],
    mappings: encodeMappings(lineSegments),
  };
  return { code: codeLines.join("\n"), map: JSON.stringify(map) };
}

function stripLine(line: string): { code: string; segments: MapSegment[] } {
  let code = "";
  let last = 0;
  const segments: MapSegment[] = [];
  for (const match of line.matchAll(MARKER)) {
    code += line.slice(last, match.index);
    segments.push({
      column: code.length,
      source: 0,
      sourceLine: Number(match[1]) - 1,
      sourceColumn: Number(match[2]) - 1,
      name: -1,
    });
    last = match.index! + match[0].length;
  }
  return { code: code + line.slice(last), segments };
}
