import type { LongTask } from "./recording.ts";

interface FrameScript {
  duration: number;
  invoker: string;
  sourceFunctionName: string;
  forcedStyleAndLayoutDuration: number;
}

type FrameEntry = PerformanceEntry & { scripts?: FrameScript[]; blockingDuration?: number };

const FRAME = "long-animation-frame";
const TASK = "longtask";

/** Chrome names the code behind a long frame. Other browsers give the time only, or nothing. */
export function watchTasks(onTask: (task: LongTask) => void): () => void {
  const types = globalThis.PerformanceObserver?.supportedEntryTypes ?? [];
  const type = [FRAME, TASK].find((name) => types.includes(name));
  if (!type) return () => {};
  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) onTask(toTask(entry));
  });
  observer.observe({ type });
  return () => observer.disconnect();
}

function toTask({ startTime, duration, scripts = [] }: FrameEntry): LongTask {
  const slowest = [...scripts].sort((a, b) => b.duration - a.duration)[0];
  return {
    start: startTime,
    duration,
    forcedLayout: scripts.reduce((sum, script) => sum + script.forcedStyleAndLayoutDuration, 0),
    cause: slowest ? slowest.invoker || slowest.sourceFunctionName : "",
  };
}
