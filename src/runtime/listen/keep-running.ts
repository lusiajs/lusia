let keepDepth = 0;

/** Listeners and timers started inside `run` keep running after their component detaches, until they are stopped. */
export function keepRunning(run: () => void): void {
  keepDepth++;
  try {
    run();
  } finally {
    keepDepth--;
  }
}

export function isKeeping(): boolean {
  return keepDepth > 0;
}
