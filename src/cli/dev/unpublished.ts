import type { ModuleUpdate } from "#bun-plugin/update.ts";

/** What the page has not received yet: changes from builds that failed since the last publish. */
export interface Unpublished {
  files: string[];
  changes: ModuleUpdate[];
  reload: boolean;
}

export const NOTHING_UNPUBLISHED: Unpublished = { files: [], changes: [], reload: false };

export function addUnpublished(previous: Unpublished, next: Unpublished): Unpublished {
  return {
    files: [...new Set([...previous.files, ...next.files])],
    changes: mergeChanges(previous.changes, next.changes),
    reload: previous.reload || next.reload,
  };
}

// The page still runs the old code, so a code update outlives a later style update.
// Otherwise the newest style update wins.
function mergeChanges(previous: ModuleUpdate[], next: ModuleUpdate[]): ModuleUpdate[] {
  const byPath = new Map<string, ModuleUpdate>();
  for (const change of [...previous, ...next]) {
    if (byPath.get(change.path)?.kind === "code") continue;
    byPath.set(change.path, change);
  }
  return [...byPath.values()];
}
