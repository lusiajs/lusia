import { lusiaError } from "#compiler/errors/create.ts";
import { loadMark, loadsSince } from "#runtime/dom/lazy/loading.ts";

const LIMIT_MS = 3000;

/** Waits for the lazy loads that start after this call, and for the loads those start. */
export async function settle(): Promise<void> {
  await settleSince(loadMark());
}

/** Waits for the loads that started after `mark`, and for the loads those start. */
export async function settleSince(mark: number): Promise<void> {
  await nextTurn();
  await settledWithin(loadsSince(mark), LIMIT_MS);
}

function nextTurn(): Promise<void> {
  return new Promise((done) => setTimeout(done, 0));
}

function settledWithin(work: Promise<void>, ms: number): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(lusiaError("L2100", { ms })), ms);
  });
  return Promise.race([work, limit]).finally(() => clearTimeout(timer));
}
