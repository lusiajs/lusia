import type { ComponentTime } from "#runtime/dom/hot/component-time.ts";

/** A task that blocked the page. Times are in milliseconds from the start of the recording. */
export interface LongTask {
  start: number;
  duration: number;
  /** Time spent on layout that code forced by reading a size after a write. */
  forcedLayout: number;
  /** What ran, such as `BUTTON.onclick`. Empty when the browser does not say. */
  cause: string;
}

export interface PageChange {
  path: string;
  /** From the navigation until the new page is on screen. */
  duration: number;
  /** The part that rendered the page. The rest is loading and leave animations. */
  render: number;
  file: string;
}

export interface Recording {
  path: string;
  duration: number;
  components: ComponentTime[];
  pageChanges: PageChange[];
  /** The time of each frame. */
  frames: number[];
  tasks: LongTask[];
  /** The most animations that ran at the same time. */
  animations: number;
}
