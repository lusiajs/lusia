import { describe, expect, test } from "bun:test";
import { compile, type LazyOptions } from "#compiler/index.ts";
import type { LazyPrefetch } from "#compiler/lazy/options.ts";

const FILE = "/app/src/App.lusia";

function lazyOf(prefetch: LazyPrefetch): LazyOptions {
  return {
    mode: "smart",
    prefetch,
    childOf: () => ({ nolazy: false, fallback: false }),
  };
}

function compiled(markup: string, prefetch: LazyPrefetch = "idle", lazy = true): string {
  const source = `<script>\n  import Chart from "./Chart.lusia";\n</script>\n\n${markup}`;
  return compile(source, FILE, lazy ? { lazy: lazyOf(prefetch) } : {}).code;
}

const CHART_REGISTRATION = `__registerPagePrefetch("/guide", true, { "./Chart.lusia": () => import("./Chart.lusia") });`;

describe("PATH blocks prefetch the lazy components inside them", () => {
  test("PATH == a page pairs the page with its lazy component", () => {
    const code = compiled(`<IF {PATH == "/guide"}><Chart /></IF>`);
    expect(code).toContain(CHART_REGISTRATION);
    expect(code).toContain(
      `import { registerPagePrefetch as __registerPagePrefetch } from "lusiajs/internal";`,
    );
  });

  test("PATH.match a pattern pairs it with the lazy component, not an exact page", () => {
    const code = compiled(`<IF {PATH.match("/guide/:id")}><Chart /></IF>`);
    expect(code).toContain(
      `__registerPagePrefetch("/guide/:id", false, { "./Chart.lusia": () => import("./Chart.lusia") });`,
    );
  });

  test("an ELSE branch with no PATH test pairs nothing", () => {
    const code = compiled(`<IF {PATH == "/guide"}><p>Guide</p></IF>\n<IF {open}><Chart /></IF>`);
    expect(code).not.toContain("__registerPagePrefetch");
  });

  test("a block that is not a PATH test pairs nothing", () => {
    const code = compiled(`<IF {open}><Chart /></IF>`);
    expect(code).not.toContain("__registerPagePrefetch");
  });

  test("lazy.prefetch none emits no pairing", () => {
    const code = compiled(`<IF {PATH == "/guide"}><Chart /></IF>`, "none");
    expect(code).not.toContain("__registerPagePrefetch");
  });

  test("without lazy there is no pairing and no extra import", () => {
    const code = compiled(`<IF {PATH == "/guide"}><Chart /></IF>`, "idle", false);
    expect(code).not.toContain("__registerPagePrefetch");
    expect(code).not.toContain("registerPagePrefetch");
  });

  test("a component that is not split is not listed", () => {
    const source = `<script>\n  import Chart from "./Chart.lusia";\n</script>\n\n<IF {PATH == "/guide"}><Chart /></IF>`;
    const lazy: LazyOptions = {
      mode: "off",
      prefetch: "idle",
      childOf: () => ({ nolazy: false, fallback: false }),
    };
    const code = compile(source, FILE, { lazy }).code;
    expect(code).not.toContain("__registerPagePrefetch");
  });
});
