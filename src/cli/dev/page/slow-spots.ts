import type { ComponentTime } from "#runtime/dom/hot/component-time.ts";
import { watchTasks } from "./long-tasks.ts";
import { watchPageChanges } from "./recorder.ts";
import { frameRate, rowLines, type ReportRow } from "./report.ts";

const SLOW_MS = 100;
const SLOW_FPS = 50;
const FEWEST_FRAMES = 20;
/** The first load of a dev page is always slow, so it is not reported. */
const QUIET_START_MS = 3000;
const SCROLL_END_MS = 200;

type ListenToComponents = (listener: (time: ComponentTime) => void) => () => void;

/** Reports what a person can feel, as short lines for the terminal. */
export function watchSlowSpots(
  listenToComponents: ListenToComponents,
  report: (title: string, lines: string[]) => void,
): void {
  const isEarly = (): boolean => performance.now() < QUIET_START_MS;

  watchPageChanges(listenToComponents, ({ path, duration, render, file }) => {
    if (duration < SLOW_MS || isEarly()) return;
    const parts: ReportRow[] = [
      row("loading and leave animation", duration - render),
      row(`render ${file}`, render),
    ];
    report(`page change ${path}  ${Math.round(duration)} ms`, rowLines(parts));
  });

  watchTasks(({ duration, cause, forcedLayout }) => {
    if (duration < SLOW_MS || isEarly()) return;
    const parts = forcedLayout < 1 ? [] : [row("layout forced by reading sizes", forcedLayout)];
    report(`${cause || "task"}  ${Math.round(duration)} ms`, parts.length ? rowLines(parts) : []);
  });

  watchScrollFrames((frames) => {
    const { fps, slow } = frameRate(frames);
    if (fps < SLOW_FPS && !isEarly()) report(`scroll  ${fps} fps, ${slow} slow frames`, []);
  });
}

function row(label: string, ms: number): ReportRow {
  return { label, value: `${Math.round(ms)} ms`, isSlow: false };
}

/** Measures frames only while the page scrolls, so an idle page costs nothing. */
function watchScrollFrames(onScrollEnd: (frames: number[]) => void): void {
  let frames: number[] = [];
  let lastScroll = 0;
  let isWatching = false;

  const watch = (last: number): void => {
    requestAnimationFrame((now) => {
      if (now - lastScroll < SCROLL_END_MS) {
        frames.push(now - last);
        return watch(now);
      }
      isWatching = false;
      if (frames.length >= FEWEST_FRAMES) onScrollEnd(frames);
      frames = [];
    });
  };

  const onScroll = (): void => {
    lastScroll = performance.now();
    if (isWatching) return;
    isWatching = true;
    watch(lastScroll);
  };
  addEventListener("scroll", onScroll, { capture: true, passive: true });
}
