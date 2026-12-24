import { isKeeping } from "../../listen/keep-running.ts";
import type { Cleanup } from "../template/bindings.ts";

type TimerId = ReturnType<typeof setTimeout>;
type Start = (run: (...args: unknown[]) => void, ms?: number, ...args: unknown[]) => TimerId;

export interface ComponentTimers {
  setTimeout: Start;
  setInterval: Start;
  clearTimeout: (id?: TimerId) => void;
  clearInterval: (id?: TimerId) => void;
}

/**
 * The timers a component's script and markup use. The ones still waiting stop on detach.
 * A timer started in keepRunning, or by an onDetach hook, runs as usual.
 */
export function componentTimers(cleanups: Cleanup[]): ComponentTimers {
  const waiting = new Set<TimerId>();
  let detached = false;

  function own(id: TimerId): TimerId {
    if (!detached && !isKeeping()) waiting.add(id);
    return id;
  }

  function clear(id?: TimerId): void {
    if (id !== undefined) waiting.delete(id);
    clearTimeout(id);
  }

  cleanups.push(() => {
    detached = true;
    waiting.forEach((id) => clearTimeout(id));
    waiting.clear();
  });

  return {
    setTimeout(run, ms, ...args) {
      const id = setTimeout(() => {
        waiting.delete(id);
        run(...args);
      }, ms);
      return own(id);
    },
    setInterval: (run, ms, ...args) => own(setInterval(run, ms, ...args)),
    clearTimeout: clear,
    clearInterval: clear,
  };
}
