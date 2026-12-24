import type { ComponentTime } from "#runtime/dom/hot/component-time.ts";
import { createPanel } from "./panel.ts";
import { startRecorder } from "./recorder.ts";
import { watchSlowSpots } from "./slow-spots.ts";

type Listener = (time: ComponentTime) => void;

/** Runs in the page of `lusia dev`. `onComponentTime` comes from the runtime the page uses. */
export function startPerformance(
  onComponentTime: (listener: Listener) => void,
  send: (report: object) => void,
): void {
  const listeners = new Set<Listener>();
  onComponentTime((time) => {
    const shown = { ...time, file: shortPath(time.file) };
    for (const listener of listeners) listener(shown);
  });
  const listen = (listener: Listener): (() => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  };
  createPanel(() => startRecorder(listen));
  watchSlowSpots(listen, (title, lines) => send({ type: "slow", title, lines }));
}

/** Paths start at the folder `lusia dev` runs in, so an app in another folder has a long one. */
function shortPath(file: string): string {
  return file.startsWith("..") ? file.split("/").slice(-2).join("/") : file;
}
