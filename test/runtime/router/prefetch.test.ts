import { afterEach, beforeAll, beforeEach, describe, expect, test } from "bun:test";
import { clearGlobalConfig } from "#runtime/config/global.ts";
import { setConfig, SCOPE } from "#runtime/config/set-config.ts";
import { registerPagePrefetch, startRoutes } from "#runtime/internal.ts";
import { fakePage, resetAddress, setTestUrl, settle } from "./fake-page.ts";

let target: HTMLElement;
const links: HTMLElement[] = [];

beforeAll(async () => {
  await setTestUrl();
  target = document.createElement("main");
  document.body.append(target);
});

beforeEach(async () => {
  await resetAddress("/");
});

afterEach(() => {
  for (const link of links.splice(0)) link.remove();
  clearGlobalConfig();
});

function linkTo(href: string, attributes: Record<string, string> = {}): HTMLAnchorElement {
  const link = document.createElement("a");
  link.href = href;
  for (const [name, value] of Object.entries(attributes)) link.setAttribute(name, value);
  document.body.append(link);
  links.push(link);
  return link;
}

function hover(link: Element): void {
  link.dispatchEvent(new PointerEvent("pointerover", { bubbles: true }));
}

function focus(link: Element): void {
  link.dispatchEvent(new FocusEvent("focusin", { bubbles: true }));
}

// A chunk loader that counts its calls. It fails each time when `fail` is set.
function countingLoad(fail = false) {
  const state = { calls: 0, fail };
  const load = () => {
    state.calls++;
    return state.fail ? Promise.reject(new TypeError("offline")) : Promise.resolve({});
  };
  return { load, state };
}

const flush = () => new Promise((done) => setTimeout(done, 0));

describe("registerPagePrefetch", () => {
  test("hovering a matching link starts the chunk, and a second hover does not start it again", async () => {
    const chunk = countingLoad();
    registerPagePrefetch("/hover-once", true, { "./hover-once.lusia": chunk.load });
    const link = linkTo("/hover-once");
    hover(link);
    hover(link);
    await flush();
    expect(chunk.state.calls).toBe(1);
  });

  test("focusing a matching link with the keyboard starts the chunk", async () => {
    const chunk = countingLoad();
    registerPagePrefetch("/focus-me", true, { "./focus-me.lusia": chunk.load });
    focus(linkTo("/focus-me"));
    expect(chunk.state.calls).toBe(1);
  });

  test("a pattern with :name matches the link's path", async () => {
    const chunk = countingLoad();
    registerPagePrefetch("/item/:id", false, { "./item.lusia": chunk.load });
    hover(linkTo("/item/42"));
    expect(chunk.state.calls).toBe(1);
  });

  test("a link that does not match, or is not a plain same-origin link, starts nothing", async () => {
    const chunk = countingLoad();
    registerPagePrefetch("/only-here", true, { "./only-here.lusia": chunk.load });
    hover(linkTo("/somewhere-else"));
    hover(linkTo("/only-here", { target: "_blank" }));
    hover(linkTo("/only-here", { download: "" }));
    hover(linkTo("https://elsewhere.example/only-here"));
    await flush();
    expect(chunk.state.calls).toBe(0);
  });

  test("setConfig with lazy.prefetch none turns preload off", async () => {
    const chunk = countingLoad();
    registerPagePrefetch("/off-by-config", true, { "./off.lusia": chunk.load });
    setConfig({ lazy: { prefetch: "none" } }, SCOPE.GLOBAL);
    hover(linkTo("/off-by-config"));
    expect(chunk.state.calls).toBe(0);
  });

  test("a failed prefetch is silent, and the next hover tries again", async () => {
    const chunk = countingLoad(true);
    registerPagePrefetch("/flaky", true, { "./flaky.lusia": chunk.load });
    const link = linkTo("/flaky");
    hover(link);
    await flush();
    chunk.state.fail = false;
    hover(link);
    await flush();
    expect(chunk.state.calls).toBe(2);
  });
});

describe("startRoutes prefetch", () => {
  test("hovering a link to a route starts that page once, before any click", async () => {
    const log: string[] = [];
    let loads = 0;
    const guide = fakePage("guide", log);
    const counted = async () => {
      loads++;
      return guide();
    };
    await startRoutes({ "/": fakePage("home", log), "/routed-guide": counted }, target);
    const link = linkTo("/routed-guide");
    hover(link);
    hover(link);
    await settle();
    expect(loads).toBe(1);
    expect(log).toEqual(["attach home"]);
  });

  test("with prefetch turned off, hovering a route link loads nothing", async () => {
    const log: string[] = [];
    let loads = 0;
    const counted = async () => {
      loads++;
      return fakePage("off", log)();
    };
    await startRoutes({ "/": fakePage("home", log), "/no-preload": counted }, target, {
      prefetch: false,
    });
    hover(linkTo("/no-preload"));
    await settle();
    expect(loads).toBe(0);
  });
});
