// Browser lazy loads still running. Apart from the server holds, so a stalled load cannot block a server render.
let started = 0;
const loading = new Map<number, Promise<unknown>>();

export function trackLoad(task: Promise<unknown>): void {
  const id = ++started;
  loading.set(id, task);
  const finish = () => void loading.delete(id);
  task.then(finish, finish);
}

/** The mark before an action. loadsSince waits for the loads that start after it. */
export function loadMark(): number {
  return started;
}

/** Resolves when every load started after `mark` has finished, including the loads those start. */
export async function loadsSince(mark: number): Promise<void> {
  for (;;) {
    const waiting = [...loading].filter(([id]) => id > mark).map(([, task]) => task);
    if (waiting.length === 0) return;
    await Promise.all(waiting);
  }
}
