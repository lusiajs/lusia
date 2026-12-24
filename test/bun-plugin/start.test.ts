import { describe, expect, test } from "bun:test";
import { startModule, withStartTag } from "#bun-plugin/start.ts";

describe("startModule", () => {
  test("starts each page by its route key, in config order", () => {
    expect(
      startModule({ "/": "/app/src/pages/Home.lusia", "/user/:id": "/app/src/pages/User.lusia" }),
    ).toBe(
      'import { startRoutes } from "lusiajs/internal";\n' +
        'startRoutes({ "/": () => import("/app/src/pages/Home.lusia"), ' +
        '"/user/:id": () => import("/app/src/pages/User.lusia") }, document.body);\n',
    );
  });
});

describe("startModule with prefetch off", () => {
  test("turns route link prefetch off when lazy.prefetch is none", () => {
    expect(startModule({ "/": "/app/src/pages/Home.lusia" }, false)).toBe(
      'import { startRoutes } from "lusiajs/internal";\n' +
        'startRoutes({ "/": () => import("/app/src/pages/Home.lusia") }, document.body, { prefetch: false });\n',
    );
  });
});

describe("startModule with a loading page and an error page", () => {
  test("imports both pages with the start code and passes them to fallbackPages", () => {
    expect(
      startModule({ "/": "/app/src/pages/Home.lusia" }, true, {
        loadingPage: "/app/src/pages/Loading.lusia",
        errorPage: "/app/src/pages/Error.lusia",
      }),
    ).toBe(
      'import { startRoutes, fallbackPages } from "lusiajs/internal";\n' +
        'import lusiaLoadingPage from "/app/src/pages/Loading.lusia";\n' +
        'import lusiaErrorPage from "/app/src/pages/Error.lusia";\n' +
        'startRoutes({ "/": () => import("/app/src/pages/Home.lusia") }, document.body, ' +
        "{ fallbacks: fallbackPages({ loadingPage: lusiaLoadingPage, errorPage: lusiaErrorPage }) });\n",
    );
  });

  test("keeps prefetch off next to the fallback pages", () => {
    expect(
      startModule({ "/": "/app/a.lusia" }, false, { errorPage: "/app/Error.lusia" }),
    ).toContain("{ prefetch: false, fallbacks: fallbackPages({ errorPage: lusiaErrorPage }) }");
  });

  test("an app with no fallback page does not import fallbackPages", () => {
    expect(startModule({ "/": "/app/a.lusia" })).not.toContain("fallbackPages");
  });
});

describe("withStartTag", () => {
  test("adds the start script before </body>", () => {
    expect(withStartTag("<body><p>hi</p></body>")).toBe(
      '<body><p>hi</p><script type="module" src="lusia:start"></script></body>',
    );
  });

  test("keeps the rest of the page as it is", () => {
    expect(withStartTag("<html><BODY></BODY></html>")).toBe(
      '<html><BODY><script type="module" src="lusia:start"></script></BODY></html>',
    );
  });
});
