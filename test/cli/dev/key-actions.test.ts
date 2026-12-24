import { describe, expect, test } from "bun:test";
import { createKeyActions } from "#cli/dev/key-actions.ts";
import { formatShortcutGrid } from "#cli/dev/shortcuts.ts";
import { createUpdatePrinter } from "#cli/dev/update-printer.ts";
import type { Rebuild } from "#cli/dev/rebuild.ts";

const CLEAR_SCREEN = "\x1b[2J\x1b[H";
const URLS = [{ label: "Local", url: "http://localhost:3000/" }];

function setup(width: () => number = () => 100) {
  const written: string[] = [];
  const printer = createUpdatePrinter((text) => written.push(text), {
    color: false,
    showTiming: false,
  });
  const output = {
    write: (text: string) => {
      written.push(text);
      return true;
    },
  };
  const actions = createKeyActions({
    urls: URLS,
    localUrl: "http://localhost:3000/",
    startup: { boot: 0, types: 0, sass: 0, compile: 0, bundle: 0, server: 0, total: 0 },
    color: false,
    printer,
    rebuild: {} as Rebuild,
    onInterrupt: () => {},
    keys: { pause: () => {}, resume: () => {} },
    output,
    width,
  });
  return { written, actions };
}

describe("createKeyActions", () => {
  test("c clears the terminal, then prints the URLs and the key grid", () => {
    const { written, actions } = setup();
    actions.clear();
    expect(written).toEqual([
      CLEAR_SCREEN,
      "   ➜  Local    http://localhost:3000/",
      formatShortcutGrid(100, false),
    ]);
  });

  test("reads the width at each print, so a later clear uses the new width", () => {
    let width = 100;
    const { written, actions } = setup(() => width);
    width = 40;
    actions.clear();
    expect(written.at(-1)).toBe(formatShortcutGrid(40, false));
  });

  test("u prints only the URLs", () => {
    const { written, actions } = setup();
    actions.urls();
    expect(written).toEqual(["   ➜  Local    http://localhost:3000/"]);
  });
});
