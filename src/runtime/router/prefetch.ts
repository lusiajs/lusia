import { resolveConfig } from "../config/resolve.ts";
import { APP_SCOPE } from "../config/scope.ts";
import { createChunkLoader, type ChunkLoader } from "../dom/lazy/chunk-load.ts";
import { isPlainSameOriginLink } from "./links.ts";
import { matchPattern, normalizePath } from "./pattern.ts";

type PathHandler = (path: string) => void;

const handlers: PathHandler[] = [];
const chunks = new Map<string, ChunkLoader<unknown>>();
let listening = false;

function preloadOn(): boolean {
  if (resolveConfig(APP_SCOPE).lazy?.prefetch === "none") return false;
  const connection = (navigator as { connection?: { saveData?: boolean } }).connection;
  return connection?.saveData !== true;
}

function linkFrom(target: EventTarget | null): HTMLAnchorElement | undefined {
  if (!(target instanceof Element)) return undefined;
  const link = target.closest("a[href]");
  if (!(link instanceof HTMLAnchorElement) || !isPlainSameOriginLink(link)) return undefined;
  return link;
}

// One listener per event type on the document. Each hover or focus shows the link to every rule.
function preloadFrom(target: EventTarget | null): void {
  if (!preloadOn()) return;
  const link = linkFrom(target);
  if (!link) return;
  for (const handler of handlers) handler(link.pathname);
}

function listen(): void {
  if (listening) return;
  listening = true;
  document.addEventListener("pointerover", (event) => preloadFrom(event.target), { passive: true });
  document.addEventListener("focusin", (event) => preloadFrom(event.target), { passive: true });
}

/** Adds a handler that gets each hovered or focused link's path. */
export function addPrefetchHandler(handler: PathHandler): void {
  handlers.push(handler);
  listen();
}

/** Each chunk is fetched once per URL. A failed prefetch is forgotten, so the next hover tries again. */
export function chunkPrefetch(specifier: string, load: () => Promise<unknown>): () => void {
  let chunk = chunks.get(specifier);
  if (!chunk) {
    chunk = createChunkLoader(load);
    chunks.set(specifier, chunk);
  }
  return chunk.prefetch;
}

/** Starts the given chunks when a link to a matching page is hovered or focused. Used by the compiler's PATH blocks. */
export function registerPagePrefetch(
  pattern: string,
  exact: boolean,
  loads: Record<string, () => Promise<unknown>>,
): void {
  const starts = Object.entries(loads).map(([specifier, load]) => chunkPrefetch(specifier, load));
  const wanted = normalizePath(pattern);
  addPrefetchHandler((path) => {
    const matches = exact
      ? normalizePath(path) === wanted
      : matchPattern(pattern, path) !== undefined;
    if (matches) for (const start of starts) start();
  });
}
