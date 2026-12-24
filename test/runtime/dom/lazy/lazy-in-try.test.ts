import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { Component } from "lusiajs";
import { bindTry } from "#runtime/dom/blocks/try.ts";
import { lazyComponent } from "#runtime/dom/lazy/lazy.ts";
import { settledRenders } from "#runtime/internal.ts";
import Counter from "../fixtures/Counter.lusia";

const scope = globalThis as { __LUSIA_SSR__?: boolean };
let log: ReturnType<typeof spyOn>;

beforeEach(() => {
  log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  scope.__LUSIA_SSR__ = false;
  log.mockRestore();
});

/** What `<TRY><p>chart</p><Chart /><CATCH as={error}>{error.message}</TRY>` compiles to. */
function tryAround(chart: Component): HTMLElement {
  const target = document.createElement("div");
  const marker = target.appendChild(document.createComment(""));
  const body: Parameters<typeof bindTry>[1] = (cleanups, leaves) => {
    const fragment = document.createRange().createContextualFragment("<p>chart</p>");
    const host = { props: {}, bound: {}, scope: undefined, inherited: "" };
    cleanups.push(chart.place(fragment, null, host, leaves));
    return fragment;
  };
  const caught: Parameters<typeof bindTry>[2] = (error) => {
    const fragment = document.createDocumentFragment();
    fragment.append((error as Error).message);
    return fragment;
  };
  bindTry(marker, body, caught, [], []);
  return target;
}

const throwing = {
  place() {
    throw new Error("no data");
  },
} as unknown as Component;

const flush = () => new Promise((done) => setTimeout(done, 5));

describe("a lazy component inside TRY", () => {
  test("shows CATCH when its code cannot load", async () => {
    const failure = new Error("no file");
    const el = tryAround(lazyComponent(() => Promise.reject(failure), undefined, "none"));
    expect(el.textContent).toBe("chart");
    await flush();
    expect(el.textContent).toBe("lazy component failed to load: no file");
  });

  test("shows CATCH when it throws once loaded", async () => {
    const el = tryAround(lazyComponent(async () => ({ default: throwing }), undefined, "none"));
    await flush();
    expect(el.textContent).toBe("no data");
  });

  test("shows CATCH in the page made on the server too", async () => {
    scope.__LUSIA_SSR__ = true;
    const el = tryAround(lazyComponent(async () => ({ default: throwing }), undefined, "none"));
    await settledRenders();
    expect(el.textContent).toBe("no data");
  });

  test("shows as usual when all is well", async () => {
    const el = tryAround(lazyComponent(async () => ({ default: Counter }), undefined, "none"));
    await flush();
    expect(el.textContent).toContain("Add");
    expect(log).not.toHaveBeenCalled();
  });
});
