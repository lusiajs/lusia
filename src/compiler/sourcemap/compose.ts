import { decodeMappings, type MapSegment } from "./decode.ts";
import { encodeMappings } from "./encode.ts";
import type { Tracer } from "./trace.ts";

/** A compiled module the bundle contains. */
export interface TracedModule {
  source: string;
  trace: Tracer;
}

interface SourceMap {
  sources: string[];
  sourcesContent?: (string | null)[];
  mappings: string;
}

/**
 * Points a bundle's source map at the .lusia files instead of the code compiled from them.
 * `moduleOf` finds a module by its compiled code. Returns the map as it was when it has none.
 */
export function composeSourceMap(
  bundleMap: string,
  moduleOf: (code: string) => TracedModule | undefined,
): string {
  if (!bundleMap.includes(".lusia")) return bundleMap;
  const map = JSON.parse(bundleMap) as SourceMap;
  const contents = map.sourcesContent ?? [];
  const modules = contents.map((code) => (code === null ? undefined : moduleOf(code)));
  if (modules.every((module) => module === undefined)) return bundleMap;
  const lines = decodeMappings(map.mappings).map((segments) =>
    segments.map((segment) => throughModule(segment, modules[segment.source])),
  );
  return JSON.stringify({
    ...map,
    sourcesContent: contents.map((code, index) => modules[index]?.source ?? code),
    mappings: encodeMappings(lines),
  });
}

function throughModule(segment: MapSegment, module: TracedModule | undefined): MapSegment {
  if (!module) return segment;
  const place = module.trace(segment.sourceLine, segment.sourceColumn);
  if (!place) return { ...segment, source: -1, name: -1 };
  return { ...segment, sourceLine: place.line, sourceColumn: place.column };
}
