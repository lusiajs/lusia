import { expect, test } from "bun:test";
import { chunkImport } from "#runtime/dom/lazy/chunk-import.ts";

const failedFetch = (url: string) =>
  new TypeError(`Failed to fetch dynamically imported module: ${url}`);

const failure = (promise: Promise<unknown>) => promise.catch((error: Error) => error.message);

function brokenChunk(url: string, failedRetries: number) {
  const requests: string[] = [];
  return {
    requests,
    load: () => Promise.reject<unknown>(failedFetch(url)),
    importUrl: async (next: string) => {
      requests.push(next);
      if (requests.length <= failedRetries) throw failedFetch(next);
      return next;
    },
  };
}

test("each call after a failed fetch asks for a new URL", async () => {
  const url = "http://app.test/a.js?v=2";
  const chunk = brokenChunk(url, 1);
  const load = chunkImport(chunk.load, chunk.importUrl);
  expect(await failure(load())).toContain(url);
  expect(await failure(load())).toContain("retry=1");
  expect(await load()).toBe("http://app.test/a.js?v=2&retry=2");
});

test("two loaders of one chunk that fail together ask for the same URL", async () => {
  const chunk = brokenChunk("http://app.test/b.js", 0);
  const first = chunkImport(chunk.load, chunk.importUrl);
  const second = chunkImport(chunk.load, chunk.importUrl);
  await Promise.all([failure(first()), failure(second())]);
  expect(await first()).toBe("http://app.test/b.js?retry=1");
  expect(await second()).toBe("http://app.test/b.js?retry=1");
});

test("an error with no URL calls the same load again", async () => {
  let calls = 0;
  const load = chunkImport(async () => {
    if (++calls === 1) throw new TypeError("Importing a module script failed.");
    return "page";
  });
  await failure(load());
  expect(await load()).toBe("page");
});
