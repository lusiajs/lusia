import { describe, expect, test } from "bun:test";
import { formatHeader } from "#cli/log/dev-header.ts";
import { stripAnsi } from "#cli/log/color.ts";

const HEADER = {
  urls: [{ label: "Local", url: "http://localhost:3000/" }],
  version: "v0.1.1-beta",
  startup: { boot: 180, types: 5, sass: 830, compile: 170, bundle: 270, server: 40, total: 1495 },
  details: {},
  quiet: false,
  watching: "src/",
  width: () => 80,
};

describe("formatHeader", () => {
  test("a box in plain ASCII when color is off", () => {
    expect(formatHeader({ ...HEADER, color: false })).toBe(
      [
        "+- lusia dev -------------- v0.1.1-beta -+",
        "|                                        |",
        "|   ➜  Local    http://localhost:3000/   |",
        "|                                        |",
        "|   watching src/                        |",
        "|                                        |",
        "|   boot        180 ms                   |",
        "|   types         5 ms                   |",
        "|   styles      830 ms                   |",
        "|   compile     170 ms                   |",
        "|   bundle      270 ms                   |",
        "|   server       40 ms                   |",
        "|   ------------------                   |",
        "|   total      1495 ms                   |",
        "+----------------------------------------+",
      ].join("\n"),
    );
  });

  test("has no shortcut hint, so the keys are shown by the key grid", () => {
    const text = formatHeader({ ...HEADER, color: false });
    expect(text).not.toContain("press h");
    expect(text).not.toContain("shortcuts");
  });

  test("quiet shows only the total row", () => {
    const text = formatHeader({ ...HEADER, quiet: true, color: false });
    expect(text).not.toContain("boot");
    expect(text).not.toContain("|   ---");
    expect(text).toContain("|   total      1495 ms                   |");
  });

  test("a part's details sit under it, with tree pipes, in plain ASCII", () => {
    const text = formatHeader({
      ...HEADER,
      details: {
        boot: ["config 9 ms"],
        styles: ["145 blocks: 145 cached, 0 compiled"],
        bundle: ["412 modules (388 from packages), 2.3 MB", "last line"],
      },
      color: false,
    });
    expect(text).toContain("|   boot        180 ms");
    expect(text).toContain("|     ` config 9 ms");
    expect(text).toContain("|     ` 145 blocks: 145 cached, 0 compiled");
    expect(text).toContain("|     | 412 modules (388 from packages), 2.3 MB");
    expect(text).toContain("|     ` last line");
  });

  test("a single detail uses the box-drawing end mark when color is on", () => {
    const text = stripAnsi(
      formatHeader({ ...HEADER, details: { boot: ["config 9 ms"] }, color: true }),
    );
    expect(text).toContain("│     └ config 9 ms");
  });

  test("every line has the same width", () => {
    const lines = formatHeader({ ...HEADER, color: false }).split("\n");
    expect(new Set(lines.map((line) => line.length)).size).toBe(1);
  });

  test("color adds codes and keeps the text", () => {
    const colored = formatHeader({ ...HEADER, color: true });
    expect(colored).toContain("\x1b[");
    expect(stripAnsi(colored)).toContain("➜  Local    http://localhost:3000/");
  });

  test("shows the notice under the URLs", () => {
    const lines = stripAnsi(
      formatHeader({
        ...HEADER,
        urls: [{ label: "Local", url: "http://localhost:3001/" }],
        notice: "Port 3000 is in use. Using 3001 instead.",
        color: false,
      }),
    ).split("\n");
    const urlRow = lines.findIndex((line) => line.includes("http://localhost:3001/"));
    expect(lines[urlRow + 2]).toContain("Port 3000 is in use. Using 3001 instead.");
  });
});

describe("formatHeader at any width", () => {
  const WIDTHS = [20, 30, 40, 60, 80, Infinity];
  for (const color of [false, true]) {
    for (const width of WIDTHS) {
      test(`width ${width}, color ${color}: no line is wider than the terminal, except a bare URL`, () => {
        const text = formatHeader({ ...HEADER, width: () => width, color });
        expect(text).toContain("http://localhost:3000/");
        for (const line of stripAnsi(text).split("\n")) {
          if (line.includes("http://")) continue;
          expect(line.length).toBeLessThanOrEqual(width);
        }
      });
    }
  }

  test("drops the box when a URL does not fit, and prints plain rows", () => {
    const text = stripAnsi(formatHeader({ ...HEADER, width: () => 20, color: false }));
    expect(text.split("\n")[0]).not.toMatch(/^\+/);
    expect(text).toContain("http://localhost:3000/");
  });
});
