import { describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { readConfig } from "#cli/args/config.ts";
import { parseCommand } from "#cli/args/args.ts";
import { animateConfigFromNames } from "#runtime/animate/options/config-names.ts";

const CONFIG_INDEX = new URL("../../../src/config/index.ts", import.meta.url).pathname;

function appFolder(): string {
  return mkdtempSync(join(tmpdir(), "lusia-config-"));
}

function appWith(json: string): string {
  const dir = appFolder();
  writeFileSync(join(dir, "lusia.config.json"), json);
  return dir;
}

function writePage(dir: string, file: string): void {
  mkdirSync(join(dir, file, ".."), { recursive: true });
  writeFileSync(join(dir, file), "<p>page</p>\n");
}

function appWithTs(source: string): string {
  const dir = appFolder();
  writeFileSync(join(dir, "lusia.config.ts"), source);
  return dir;
}

describe("readConfig", () => {
  test("a missing file means no settings", async () => {
    expect(await readConfig(appFolder())).toEqual({});
  });

  test("reads every known key", async () => {
    const dir = appWith(
      JSON.stringify({
        $schema: "./node_modules/lusiajs/config.schema.json",
        outdir: "out",
        minify: false,
        routes: { "/guide": "src/pages/Guide.lusia" },
        ssr: false,
        dev: { port: 4000 },
        lazy: { mode: "all", prefetch: "view" },
        lint: { rules: { "unused-import": "off", "unknown-prop": "error" } },
      }),
    );
    writePage(dir, "src/pages/Guide.lusia");
    const config = await readConfig(dir);
    expect(config).toEqual({
      outdir: "out",
      minify: false,
      routes: { "/guide": "src/pages/Guide.lusia" },
      ssr: false,
      dev: { port: 4000 },
      lazy: { mode: "all", prefetch: "view" },
      lint: { rules: { "unused-import": "off", "unknown-prop": "error" } },
    });
  });

  test("a dev.port in the config is a chosen port, so it is not moved", async () => {
    const command = await parseCommand(
      ["dev", appWith(JSON.stringify({ dev: { port: 4000 } }))],
      {},
    );
    expect(command).toMatchObject({ name: "dev", port: 4000, portChosen: true });
  });

  test("a JSON file with animate names loads the values", async () => {
    const config = await readConfig(
      appWith(JSON.stringify({ animate: { duration: 500, midway: { mode: "WAIT" } } })),
    );
    expect(config.animate).toEqual(
      animateConfigFromNames({ duration: 500, midway: { mode: "WAIT" } }),
    );
  });

  test("a TS file passes the animate values through", async () => {
    const config = await readConfig(
      appWithTs(
        `import { defineConfig } from "${CONFIG_INDEX}";\n` +
          `export default defineConfig({ outdir: "out", animate: { duration: 500, view: { amount: 0.5 } } });\n`,
      ),
    );
    expect(config.outdir).toBe("out");
    expect(config.animate).toMatchObject({ duration: 500, view: { amount: 0.5 } });
  });

  test("a TS file without a default export is rejected", async () => {
    await expect(readConfig(appWithTs("export const animate = {};\n"))).rejects.toThrow(
      "lusia.config.ts: export the config as default",
    );
  });

  test("a TS file and a JSON file together are rejected", async () => {
    const dir = appWith("{}");
    writeFileSync(join(dir, "lusia.config.ts"), "export default {};\n");
    await expect(readConfig(dir)).rejects.toThrow(
      "lusia.config.ts and lusia.config.json both exist, use one config file",
    );
  });

  test("an unknown animate key is rejected with a hint", async () => {
    await expect(readConfig(appWith('{ "animate": { "durtion": 300 } }'))).rejects.toThrow(
      'lusia.config.json: unknown key "durtion" in "animate"',
    );
    await expect(readConfig(appWith('{ "animate": { "durtion": 300 } }'))).rejects.toThrow(
      'Did you mean "duration"?',
    );
  });

  test("a bad animate value is rejected and the message names the file", async () => {
    await expect(
      readConfig(appWith('{ "animate": { "view": { "amount": 1.5 } } }')),
    ).rejects.toThrow(/^lusia\.config\.json: .*amount/);
  });

  test("a bad animate value in a TS file names the TS file", async () => {
    await expect(
      readConfig(appWithTs("export default { animate: { view: { amount: 1.5 } } };\n")),
    ).rejects.toThrow(/^lusia\.config\.ts: .*amount/);
  });
});

describe("config file errors", () => {
  test.each([
    [
      '{ "outdr": "x" }',
      'unknown key "outdr", allowed: $schema, outdir, minify, routes, loadingPage, errorPage, ssr, cache, dev, lazy, lint, format, animate',
    ],
    ['{ "lazy": { "mode": "some" } }', '"lazy.mode" must be one of: smart, all, off'],
    ['{ "lazy": { "prefetch": "soon" } }', '"lazy.prefetch" must be one of: idle, view, none'],
    ['{ "dev": { "port": 70000 } }', '"dev.port" must be a whole number from 0 to 65535'],
    ['{ "dev": { "host": "x" } }', 'unknown key "host" in "dev", allowed: port'],
    [
      '{ "routes": ["/guide"] }',
      '"routes" is now a map of path to page file, such as { "/guide": "src/pages/Guide.lusia" }',
    ],
    ['{ "routes": { "guide": "a.lusia" } }', 'invalid route "guide", use a path such as /guide'],
    ['{ "routes": { "/user/:": "a.lusia" } }', 'invalid route "/user/:"'],
    ['{ "routes": { "/a/../b": "a.lusia" } }', 'invalid route "/a/../b"'],
    [
      '{ "routes": { "/guide": "guide.html" } }',
      'route "/guide" must point to a .lusia file inside the app folder',
    ],
    [
      '{ "routes": { "/guide": "../guide.lusia" } }',
      'route "/guide" must point to a .lusia file inside the app folder',
    ],
    [
      '{ "routes": { "/guide": "/abs/guide.lusia" } }',
      'route "/guide" must point to a .lusia file inside the app folder',
    ],
    [
      '{ "routes": { "/guide": "src/missing.lusia" } }',
      'route "/guide" points to a file that does not exist: src/missing.lusia',
    ],
    [
      '{ "routes": { "/guide": "src/pages/Guide.lusia" }, "loadingPage": "Loading.html" }',
      '"loadingPage" must point to a .lusia file inside the app folder, such as src/pages/Loading.lusia',
    ],
    [
      '{ "routes": { "/guide": "src/pages/Guide.lusia" }, "errorPage": "../Error.lusia" }',
      '"errorPage" must point to a .lusia file inside the app folder, such as src/pages/Error.lusia',
    ],
    [
      '{ "loadingPage": "src/pages/Loading.lusia" }',
      '"loadingPage" needs "routes". It is shown only in an app with routes',
    ],
    ['{ "minify": "yes" }', '"minify" must be true or false'],
    ['{ "ssr": "yes" }', '"ssr" must be true or false'],
    ['{ "lint": { "extra": 1 } }', 'unknown key "extra" in "lint", allowed: rules'],
    ['{ "lint": { "rules": [] } }', '"lint.rules" must be an object'],
    [
      '{ "lint": { "rules": { "nope": "warn" } } }',
      'unknown lint rule "nope", allowed: unused-import, unknown-prop, prop-choice, empty-expression, style-attribute, animate-keyframes, animate-key, scroll-old-form, flow-chain, content-part, bind-target, unused-class, untyped-class, image-alt, click-element, button-name, input-label',
    ],
    [
      '{ "lint": { "rules": { "unused-import": "info" } } }',
      '"lint.rules.unused-import" must be one of: off, warn, error',
    ],
    ['{ "animate": [] }', '"animate" must be an object'],
    ['{ "animate": { "view": 1 } }', '"animate.view" must be an object'],
    ['{ "animate": { "view": { "amont": 1 } } }', 'unknown key "amont" in "animate.view"'],
    ["[]", "the file must hold a JSON object"],
    ["{ nope", "not valid JSON"],
  ])("%s names the problem", async (text, detail) => {
    await expect(readConfig(appWith(text))).rejects.toThrow(`lusia.config.json: ${detail}`);
  });
});

describe("CLI merge", () => {
  test("the file sets the build options and flags win", async () => {
    const dir = appWith(
      JSON.stringify({ outdir: "out", minify: false, routes: { "/guide": "Guide.lusia" } }),
    );
    writePage(dir, "Guide.lusia");
    expect(await parseCommand(["build", dir], {})).toMatchObject({
      outdir: join(dir, "out"),
      minify: false,
      routes: { "/guide": "Guide.lusia" },
    });
    expect(await parseCommand(["build", dir, "--outdir", "flag"], {})).toMatchObject({
      outdir: resolve("flag"),
      routes: { "/guide": "Guide.lusia" },
    });
  });

  test("the file's outdir and the default follow the app folder", async () => {
    const app = appFolder();
    expect(await parseCommand(["build", app], {})).toMatchObject({
      outdir: join(app, "dist"),
    });
    expect(await parseCommand(["build"], {})).toMatchObject({ outdir: resolve("dist") });
  });

  test("the docs app builds into its own folder", async () => {
    const docs = new URL("../../../docs", import.meta.url).pathname;
    expect(await parseCommand(["build", docs], {})).toMatchObject({
      outdir: join(docs, "dist"),
    });
  });

  test("format.indentScriptAndStyle comes from the file", async () => {
    const dir = appWith(JSON.stringify({ format: { indentScriptAndStyle: false } }));
    expect(await parseCommand(["format", dir], {})).toMatchObject({ indentScriptAndStyle: false });
  });

  test("the animate config comes from the file", async () => {
    const dir = appWith(JSON.stringify({ animate: { duration: 500 } }));
    expect(await parseCommand(["build", dir], {})).toMatchObject({
      animate: { duration: 500 },
    });
    expect(await parseCommand(["dev", dir], {})).toMatchObject({
      animate: { duration: 500 },
    });
  });

  test("the lint rules come from the file", async () => {
    const dir = appWith(JSON.stringify({ lint: { rules: { "empty-expression": "off" } } }));
    expect(await parseCommand(["lint", dir], {})).toMatchObject({
      rules: { "empty-expression": "off" },
    });
    expect(await parseCommand(["lint"], {})).toMatchObject({ rules: undefined });
  });

  test("the old rule name maps to the new one", async () => {
    const dir = appWith(JSON.stringify({ lint: { rules: { "scroll-numeric-line": "off" } } }));
    expect(await parseCommand(["lint", dir], {})).toMatchObject({
      rules: { "scroll-old-form": "off" },
    });
  });

  test("the port comes from the flag, then PORT, then the file, then 3000", async () => {
    const dir = appWith(JSON.stringify({ dev: { port: 4000 } }));
    expect(await parseCommand(["dev", dir], {})).toMatchObject({ port: 4000 });
    expect(await parseCommand(["dev", dir], { PORT: "5000" })).toMatchObject({
      port: 5000,
    });
    expect(await parseCommand(["dev", dir, "--port", "6000"], { PORT: "5000" })).toMatchObject({
      port: 6000,
    });
    expect(await parseCommand(["dev"], {})).toMatchObject({ port: 3000 });
  });
});

describe("loadingPage and errorPage", () => {
  test("keep their files when the app has routes", async () => {
    const dir = appWith(
      JSON.stringify({
        routes: { "/guide": "src/pages/Guide.lusia" },
        loadingPage: "src/pages/Loading.lusia",
        errorPage: "src/pages/Error.lusia",
      }),
    );
    writePage(dir, "src/pages/Guide.lusia");
    writePage(dir, "src/pages/Loading.lusia");
    writePage(dir, "src/pages/Error.lusia");
    expect(await readConfig(dir)).toMatchObject({
      loadingPage: "src/pages/Loading.lusia",
      errorPage: "src/pages/Error.lusia",
    });
  });

  test("are left out of the config when not set", async () => {
    const dir = appWith(JSON.stringify({ routes: { "/guide": "Guide.lusia" } }));
    writePage(dir, "Guide.lusia");
    const config = await readConfig(dir);
    expect("loadingPage" in config).toBe(false);
    expect("errorPage" in config).toBe(false);
  });

  test("a missing page file is named", async () => {
    const dir = appWith(
      JSON.stringify({ routes: { "/guide": "Guide.lusia" }, errorPage: "Oops.lusia" }),
    );
    writePage(dir, "Guide.lusia");
    await expect(readConfig(dir)).rejects.toThrow(
      '"errorPage" points to a file that does not exist: Oops.lusia',
    );
  });

  test("the build and dev commands carry the two files", async () => {
    const dir = appWith(
      JSON.stringify({
        routes: { "/guide": "Guide.lusia" },
        errorPage: "Error.lusia",
      }),
    );
    writePage(dir, "Guide.lusia");
    writePage(dir, "Error.lusia");
    expect(await parseCommand(["build", dir], {})).toMatchObject({
      fallbacks: { errorPage: "Error.lusia" },
    });
    expect(await parseCommand(["dev", dir], {})).toMatchObject({
      fallbacks: { errorPage: "Error.lusia" },
    });
  });
});
