import { isServerRender } from "../../ssr/flag.ts";
import { claimReload, type ReloadStorage } from "./reload-guard.ts";

export interface ChunkDeps {
  reload: () => void;
  storage: () => ReloadStorage;
  now: () => number;
  serverRender: () => boolean;
}

export interface ChunkLoader<T> {
  /** For display: one retry, then one page reload, then the error. */
  load: () => Promise<T>;
  /** Starts the fetch without showing it. A failure is silent and never reloads. */
  prefetch: () => void;
}

const browserDeps: ChunkDeps = {
  reload: () => location.reload(),
  storage: () => sessionStorage,
  now: () => Date.now(),
  serverRender: isServerRender,
};

// One fetch is kept while it runs or once it succeeds. A failure is forgotten, so the next try fetches again.
export function createChunkLoader<T>(
  fetchChunk: () => Promise<T>,
  deps: ChunkDeps = browserDeps,
): ChunkLoader<T> {
  let pending: Promise<T> | undefined;

  function attempt(): Promise<T> {
    pending ??= fetchChunk().then(
      (value) => value,
      (error: unknown) => {
        pending = undefined;
        throw error;
      },
    );
    return pending;
  }

  // The same error object again means the module threw while it ran. The browser caches that, so no reload helps.
  function retry(first: unknown): Promise<T> {
    return attempt().catch((second: unknown) => {
      if (second === first) throw second;
      return reloadOnce(second);
    });
  }

  function reloadOnce(error: unknown): Promise<T> {
    if (deps.serverRender() || !claimReload(deps.storage, deps.now())) throw error;
    deps.reload();
    // The page is going away, so the load stays pending until the browser leaves.
    return new Promise(() => {});
  }

  return {
    load: () => attempt().catch(retry),
    prefetch: () => {
      attempt().catch(() => {});
    },
  };
}
