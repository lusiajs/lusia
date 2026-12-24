import type { Cleanup } from "../template/bindings.ts";

/** A render that throws half way first undoes what it already started. */
export function renderOrClean<T>(cleanups: Cleanup[], render: () => T): T {
  try {
    return render();
  } catch (error) {
    for (const cleanup of cleanups) cleanup();
    throw error;
  }
}
