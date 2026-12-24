import { cachedModuleEntries, type CachedModule } from "#bun-plugin/cache.ts";
import { composeSourceMap, type TracedModule } from "#compiler/sourcemap/compose.ts";
import { createTracer } from "#compiler/sourcemap/trace.ts";

/** Points the source maps of a build at the .lusia files. The other outputs are returned as they are. */
export async function withLusiaMaps(outputs: Bun.BuildArtifact[]): Promise<Bun.BuildArtifact[]> {
  const moduleOf = moduleFinder();
  return Promise.all(
    outputs.map(async (output) => {
      if (output.kind !== "sourcemap") return output;
      return replaceText(output, composeSourceMap(await output.text(), moduleOf));
    }),
  );
}

export function moduleFinder(): (code: string) => TracedModule | undefined {
  const entries = new Map(cachedModuleEntries().map(({ entry }) => [entry.code, entry]));
  return (code) => {
    const entry = entries.get(code);
    return entry && tracedModule(entry);
  };
}

function tracedModule({ code, map }: CachedModule): TracedModule {
  const { sourcesContent } = JSON.parse(map) as { sourcesContent: string[] };
  return { source: sourcesContent[0]!, trace: createTracer(code, map) };
}

function replaceText(output: Bun.BuildArtifact, text: string): Bun.BuildArtifact {
  const { path, kind, hash, loader, sourcemap } = output;
  const blob = new Blob([text], { type: output.type });
  return Object.assign(blob, { path, kind, hash, loader, sourcemap }) as Bun.BuildArtifact;
}
