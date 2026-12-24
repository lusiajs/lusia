import { describe, expect, test } from "bun:test";
import { createChunkLoader, type ChunkDeps } from "#runtime/dom/lazy/chunk-load.ts";

// A fake storage that keeps values in a Map, like sessionStorage does within a tab.
function memoryStorage(): Storage {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  } as unknown as Storage;
}

function fakeDeps(overrides: Partial<ChunkDeps> = {}) {
  const reloads = { count: 0 };
  let clock = 1_000_000;
  const storage = memoryStorage();
  const deps: ChunkDeps = {
    reload: () => void reloads.count++,
    storage: () => storage,
    now: () => clock,
    serverRender: () => false,
    ...overrides,
  };
  return {
    deps,
    reloads,
    advance: (ms: number) => (clock += ms),
    storage,
  };
}

// Each call fails with a new error (a network failure) until `failures` calls have run.
function flakyChunk<T>(value: T, failures: number) {
  let calls = 0;
  return {
    calls: () => calls,
    fetch: async (): Promise<T> => {
      calls++;
      if (calls <= failures) throw new TypeError("Failed to fetch dynamically imported module");
      return value;
    },
  };
}

const settled = (promise: Promise<unknown>, ms = 20) =>
  Promise.race([
    promise.then(
      (value) => ({ state: "resolved" as const, value }),
      (error: unknown) => ({ state: "rejected" as const, error }),
    ),
    new Promise<{ state: "pending" }>((done) => setTimeout(() => done({ state: "pending" }), ms)),
  ]);

describe("createChunkLoader: load", () => {
  test("a chunk that loads at once does not retry or reload", async () => {
    const env = fakeDeps();
    const chunk = flakyChunk("page", 0);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    expect(await loader.load()).toBe("page");
    expect(chunk.calls()).toBe(1);
    expect(env.reloads.count).toBe(0);
  });

  test("a chunk that fails once and then loads shows the page with no reload", async () => {
    const env = fakeDeps();
    const chunk = flakyChunk("page", 1);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    expect(await loader.load()).toBe("page");
    expect(chunk.calls()).toBe(2);
    expect(env.reloads.count).toBe(0);
  });

  test("a chunk that keeps failing reloads the page once and stays pending", async () => {
    const env = fakeDeps();
    const chunk = flakyChunk("page", 10);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    const result = await settled(loader.load());
    expect(result.state).toBe("pending");
    expect(chunk.calls()).toBe(2);
    expect(env.reloads.count).toBe(1);
  });

  test("after that reload, a second failure shows the error and does not reload again", async () => {
    const env = fakeDeps();
    const first = createChunkLoader(flakyChunk("page", 10).fetch, env.deps);
    void first.load();
    await settled(Promise.resolve(), 5);
    const chunk = flakyChunk("page", 10);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    const result = await settled(loader.load());
    expect(result.state).toBe("rejected");
    expect(env.reloads.count).toBe(1);
  });

  test("a later failure after the reload window may reload again, so a later deploy can recover", async () => {
    const env = fakeDeps();
    const first = createChunkLoader(flakyChunk("page", 10).fetch, env.deps);
    void first.load();
    await settled(Promise.resolve(), 5);
    env.advance(60_001);
    const loader = createChunkLoader(flakyChunk("page", 1).fetch, env.deps);
    expect(await loader.load()).toBe("page");
    expect(env.reloads.count).toBe(1);
  });

  test("with storage blocked, a failing chunk shows the error and never reloads", async () => {
    const env = fakeDeps({
      storage: () => {
        throw new DOMException("blocked", "SecurityError");
      },
    });
    const loader = createChunkLoader(flakyChunk("page", 10).fetch, env.deps);
    const result = await settled(loader.load());
    expect(result.state).toBe("rejected");
    expect(env.reloads.count).toBe(0);
  });

  test("a module that throws while it runs shows its error, not a reload", async () => {
    const env = fakeDeps();
    const thrown = new Error("boom in the page");
    let calls = 0;
    const loader = createChunkLoader(async () => {
      calls++;
      throw thrown;
    }, env.deps);
    const result = await settled(loader.load());
    expect(result).toEqual({ state: "rejected", error: thrown });
    expect(calls).toBe(2);
    expect(env.reloads.count).toBe(0);
  });

  test("on the server a failing chunk throws and never reloads", async () => {
    const env = fakeDeps({ serverRender: () => true });
    const loader = createChunkLoader(flakyChunk("page", 10).fetch, env.deps);
    const result = await settled(loader.load());
    expect(result.state).toBe("rejected");
    expect(env.reloads.count).toBe(0);
  });
});

describe("createChunkLoader: prefetch", () => {
  test("a failed prefetch never reloads, and the later real load tries again", async () => {
    const env = fakeDeps();
    const chunk = flakyChunk("page", 1);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    loader.prefetch();
    await settled(Promise.resolve(), 5);
    expect(env.reloads.count).toBe(0);
    expect(await loader.load()).toBe("page");
    expect(chunk.calls()).toBe(2);
    expect(env.reloads.count).toBe(0);
  });

  test("a prefetch that never ends up failing loads the chunk once", async () => {
    const env = fakeDeps();
    const chunk = flakyChunk("page", 0);
    const loader = createChunkLoader(chunk.fetch, env.deps);
    loader.prefetch();
    loader.prefetch();
    expect(await loader.load()).toBe("page");
    expect(chunk.calls()).toBe(1);
  });
});
