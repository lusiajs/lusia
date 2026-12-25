import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import type { Component, Props } from "#runtime/dom/component/component.ts";
import { PATH } from "#runtime/index.ts";
import { fallbackPages, startRoutes } from "#runtime/internal.ts";
import {
  fakeComponent,
  fakePage,
  leavingPage,
  resetAddress,
  setTestUrl,
  settle,
} from "./fake-page.ts";
import type { PageLoad } from "./fake-page.ts";

// Longer than the loading delay (150 ms), so the loading page has time to show.
const SLOW_MS = 260;

let target: HTMLElement;
let log: string[];
let errorProps: Props[];

beforeAll(async () => {
  await setTestUrl();
});

beforeEach(async () => {
  target = document.createElement("main");
  document.body.append(target);
  log = [];
  errorProps = [];
  await resetAddress("/");
});

afterEach(() => {
  delete document.documentElement.dataset.lusiaSsr;
  document.documentElement.removeAttribute("data-lusia-ssr");
  target.remove();
});

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function markedComponent(component: unknown): Component {
  return Object.assign(component as (target: Element) => unknown, {
    place: () => () => {},
  }) as unknown as Component;
}

// Shows the message of its `error` prop, and keeps the props it was given.
function errorPage(log: string[], seen: Props[]): Component {
  return markedComponent((target: Element, props: Props = {}) => {
    seen.push(props);
    const root = document.createElement("p");
    const error = props.error?.() as Error;
    root.textContent = `error ${error.message}`;
    target.append(root);
    log.push("attach error");
    return {
      root,
      detach: async () => {
        log.push("detach error");
        root.remove();
      },
    };
  });
}

function loadingPage(log: string[]): Component {
  return fakeComponent("loading", log);
}

// The same error object each time, as when a module throws: the loader does not reload for it.
function failingPage(message: string): PageLoad {
  const failure = new Error(message);
  return async () => {
    throw failure;
  };
}

function throwingPage(): PageLoad {
  return async () => ({
    default: markedComponent(() => {
      throw new Error("render failed");
    }),
  });
}

describe("startRoutes with a loading page", () => {
  test("shows the loading page when a page takes longer than 150 ms", async () => {
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await startRoutes(
      { "/": fakePage("home", log), "/slow": fakePage("slow", log, gate) },
      target,
      { fallbacks: fallbackPages({ loadingPage: loadingPage(log) }) },
    );
    PATH.value = "/slow";
    await wait(SLOW_MS);
    expect(target.textContent).toBe("loading");
    release();
    await settle();
    expect(target.textContent).toBe("slow");
    expect(log).toEqual([
      "attach home",
      "detach home",
      "attach loading",
      "detach loading",
      "attach slow",
    ]);
  });

  test("the old page stays until the loading delay has passed", async () => {
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await startRoutes(
      { "/": fakePage("home", log), "/slow": fakePage("slow", log, gate) },
      target,
      { fallbacks: fallbackPages({ loadingPage: loadingPage(log) }) },
    );
    PATH.value = "/slow";
    await settle();
    expect(target.textContent).toBe("home");
    release();
    await settle();
  });

  test("a fast page never shows the loading page", async () => {
    await startRoutes({ "/": fakePage("home", log), "/guide": fakePage("guide", log) }, target, {
      fallbacks: fallbackPages({ loadingPage: loadingPage(log) }),
    });
    PATH.value = "/guide";
    await wait(SLOW_MS);
    expect(target.textContent).toBe("guide");
    expect(log).not.toContain("attach loading");
  });

  test("a loading page shows on the first load when that page is slow", async () => {
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = startRoutes({ "/": fakePage("home", log, gate) }, target, {
      fallbacks: fallbackPages({ loadingPage: loadingPage(log) }),
    });
    await wait(SLOW_MS);
    expect(target.textContent).toBe("loading");
    release();
    await started;
    expect(target.textContent).toBe("home");
  });

  test("a newer navigation cancels a slow one, so the loading page never shows for it", async () => {
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await startRoutes(
      {
        "/": fakePage("home", log),
        "/slow": fakePage("slow", log, gate),
        "/fast": fakePage("fast", log),
      },
      target,
      { fallbacks: fallbackPages({ loadingPage: loadingPage(log) }) },
    );
    PATH.value = "/slow";
    PATH.value = "/fast";
    await wait(SLOW_MS);
    release();
    await settle();
    expect(target.textContent).toBe("fast");
    expect(log).not.toContain("attach slow");
    expect(log).not.toContain("attach loading");
  });

  test("server HTML stays on screen while the first page loads, with no loading page", async () => {
    document.documentElement.setAttribute("data-lusia-ssr", "");
    target.innerHTML = "<p>server</p>";
    let release = (): void => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const started = startRoutes({ "/": fakePage("home", log, gate) }, target, {
      fallbacks: fallbackPages({ loadingPage: loadingPage(log) }),
    });
    await wait(SLOW_MS);
    expect(target.textContent).toBe("server");
    expect(log).not.toContain("attach loading");
    release();
    await started;
    expect(target.textContent).toBe("home");
  });
});

describe("the loading page and a page that is still leaving", () => {
  test("loading never mounts over a page that arrives during the leave", async () => {
    await startRoutes(
      {
        "/": leavingPage("home", log, 100),
        "/next": async () => {
          await wait(200);
          return { default: fakeComponent("next", log) };
        },
      },
      target,
      { fallbacks: fallbackPages({ loadingPage: loadingPage(log) }) },
    );
    PATH.value = "/next";
    await wait(400);
    expect(target.textContent).toBe("next");
    expect(log).not.toContain("attach loading");
    expect(log.indexOf("detach home")).toBeLessThan(log.indexOf("attach next"));
  });
});

describe("startRoutes with an error page", () => {
  test("shows the error page when a page cannot load, with its error and retry props", async () => {
    await startRoutes(
      { "/": fakePage("home", log), "/broken": failingPage("chunk gone") },
      target,
      { fallbacks: fallbackPages({ errorPage: errorPage(log, errorProps) }) },
    );
    PATH.value = "/broken";
    await settle();
    expect(target.textContent).toBe("error chunk gone");
    expect(typeof (errorProps[0]?.retry?.() as unknown)).toBe("function");
  });

  test("the error is also logged to the console", async () => {
    const logged: unknown[] = [];
    const original = console.error;
    console.error = (...values: unknown[]) => {
      logged.push(...values);
    };
    try {
      const failure = new Error("chunk gone");
      await startRoutes(
        {
          "/": async () => {
            throw failure;
          },
        },
        target,
        {
          fallbacks: fallbackPages({ errorPage: errorPage(log, errorProps) }),
        },
      );
      expect(logged).toEqual([failure]);
    } finally {
      console.error = original;
    }
  });

  test("retry loads the same address again and shows the page", async () => {
    let attempts = 0;
    const failure = new Error("chunk gone");
    const flaky: PageLoad = async () => {
      attempts++;
      if (attempts <= 2) throw failure;
      return { default: fakeComponent("flaky", log) };
    };
    await startRoutes({ "/": fakePage("home", log), "/flaky": flaky }, target, {
      fallbacks: fallbackPages({ errorPage: errorPage(log, errorProps) }),
    });
    PATH.value = "/flaky";
    await settle();
    expect(target.textContent).toBe("error chunk gone");
    const retry = errorProps[0]!.retry!() as () => void;
    retry();
    await settle();
    expect(attempts).toBe(3);
    expect(target.textContent).toBe("flaky");
    expect(location.pathname).toBe("/flaky");
  });

  test("a page that throws while it is created shows the error page", async () => {
    await startRoutes({ "/": fakePage("home", log), "/bad": throwingPage() }, target, {
      fallbacks: fallbackPages({ errorPage: errorPage(log, errorProps) }),
    });
    PATH.value = "/bad";
    await settle();
    expect(target.textContent).toBe("error render failed");
  });

  test("the error page replaces the loading page when a slow page then fails", async () => {
    const lateFailure = new Error("late failure");
    await startRoutes(
      {
        "/": fakePage("home", log),
        "/slow-broken": async () => {
          await wait(SLOW_MS);
          throw lateFailure;
        },
      },
      target,
      {
        fallbacks: fallbackPages({
          loadingPage: loadingPage(log),
          errorPage: errorPage(log, errorProps),
        }),
      },
    );
    PATH.value = "/slow-broken";
    await wait(SLOW_MS * 2 + 50);
    expect(target.textContent).toBe("error late failure");
    expect(log).toContain("attach loading");
  });

  test("an error page that throws is reported, not shown again", async () => {
    const broken = markedComponent(() => {
      throw new Error("error page failed");
    });
    await expect(
      startRoutes({ "/": failingPage("chunk gone") }, target, {
        fallbacks: fallbackPages({ errorPage: broken }),
      }),
    ).rejects.toThrow("error page failed");
    expect(target.textContent).toBe("");
  });

  test("without an error page, a failed navigation still rejects", async () => {
    await expect(startRoutes({ "/": failingPage("chunk gone") }, target)).rejects.toThrow(
      "chunk gone",
    );
    expect(target.textContent).toBe("");
  });

  test("the error page replaces server HTML when the first page fails", async () => {
    document.documentElement.setAttribute("data-lusia-ssr", "");
    target.innerHTML = "<p>server</p>";
    await startRoutes({ "/": failingPage("chunk gone") }, target, {
      fallbacks: fallbackPages({ errorPage: errorPage(log, errorProps) }),
    });
    expect(target.textContent).toBe("error chunk gone");
  });
});
