/** One render of one component in the dev build, in milliseconds. */
export interface ComponentTime {
  /** The .lusia file, from the app folder. */
  file: string;
  start: number;
  /** With its child components. */
  total: number;
  /** Without its child components. */
  own: number;
  /** True for a component that no other component rendered, such as a page. */
  isRoot: boolean;
}

type Listener = (time: ComponentTime) => void;

let listener: Listener | null = null;
let childTime = 0;
let depth = 0;

/** The performance panel listens here. With no listener, nothing is measured. */
export function onComponentTime(next: Listener | null): void {
  listener = next;
}

export function timeComponent<T>(file: string, render: () => T): T {
  if (!listener) return render();
  const start = performance.now();
  const outerChildTime = childTime;
  childTime = 0;
  depth++;
  try {
    return render();
  } finally {
    depth--;
    const total = performance.now() - start;
    listener?.({ file, start, total, own: total - childTime, isRoot: depth === 0 });
    childTime = outerChildTime + total;
  }
}
