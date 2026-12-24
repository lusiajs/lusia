import type { ComponentTime } from "#runtime/dom/hot/component-time.ts";
import { watchTasks } from "./long-tasks.ts";
import type { PageChange, Recording } from "./recording.ts";

export interface Recorder {
  stop(): Recording;
}

type ListenToComponents = (listener: (time: ComponentTime) => void) => () => void;

/** Collects what happens in the page until `stop`. */
export function startRecorder(listenToComponents: ListenToComponents): Recorder {
  const started = performance.now();
  const recording: Recording = {
    path: location.pathname,
    duration: 0,
    components: [],
    pageChanges: [],
    frames: [],
    tasks: [],
    animations: 0,
  };
  const stops = [
    watchFrames(recording),
    watchTasks((task) => recording.tasks.push({ ...task, start: task.start - started })),
    listenToComponents((time) => recording.components.push(time)),
    watchPageChanges(listenToComponents, (change) => recording.pageChanges.push(change)),
  ];
  return {
    stop() {
      for (const stop of stops) stop();
      recording.duration = performance.now() - started;
      return recording;
    },
  };
}

function watchFrames(recording: Recording): () => void {
  let last = performance.now();
  let frame = requestAnimationFrame(function next(now) {
    recording.frames.push(now - last);
    last = now;
    const running = document.getAnimations().filter((item) => item.playState === "running");
    recording.animations = Math.max(recording.animations, running.length);
    frame = requestAnimationFrame(next);
  });
  return () => cancelAnimationFrame(frame);
}

/** A page change ends when the next root component has rendered at a new address. */
export function watchPageChanges(
  listenToComponents: ListenToComponents,
  onChange: (change: PageChange) => void,
): () => void {
  let path = location.pathname;
  let changedAt = 0;
  const markStart = (): void => {
    changedAt = performance.now();
  };
  const navigation = (globalThis as { navigation?: EventTarget }).navigation;
  navigation?.addEventListener("navigate", markStart);
  const stopListening = listenToComponents(({ file, start, total, isRoot }) => {
    if (!isRoot || location.pathname === path) return;
    path = location.pathname;
    const from = changedAt === 0 ? start : changedAt;
    onChange({ path, duration: start + total - from, render: total, file });
  });
  return () => {
    navigation?.removeEventListener("navigate", markStart);
    stopListening();
  };
}
