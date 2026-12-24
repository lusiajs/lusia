import { describe, expect, test } from "bun:test";
import { parseDotenv } from "#config/env/parse-dotenv.ts";

describe("parseDotenv", () => {
  test("reads plain, spaced and export lines", () => {
    expect(parseDotenv("A=1\n B = two \nexport C=3\n")).toEqual({ A: "1", B: "two", C: "3" });
  });

  test("skips comments and blank lines", () => {
    expect(parseDotenv("# A=1\n\nB=2\n")).toEqual({ B: "2" });
  });

  test("strips an inline comment from an unquoted value", () => {
    expect(parseDotenv("A=value # note\nB=a#b\nC= # only a note\n")).toEqual({
      A: "value",
      B: "a#b",
      C: "",
    });
  });

  test("keeps the text of a single-quoted value as written", () => {
    expect(parseDotenv("A='x # y ${B}'\n")).toEqual({ A: "x # y ${B}" });
  });

  test("reads a double-quoted value with escapes", () => {
    expect(parseDotenv('A="line\\none \\"quoted\\""\n')).toEqual({ A: 'line\none "quoted"' });
  });

  test("reads a double-quoted value over several lines", () => {
    expect(parseDotenv('KEY="first\nsecond"\nNEXT=ok\n')).toEqual({
      KEY: "first\nsecond",
      NEXT: "ok",
    });
  });

  test("reads a backtick value as written", () => {
    expect(parseDotenv("A=`x\ny`\n")).toEqual({ A: "x\ny" });
  });

  test("expands ${NAME} from earlier lines and the lookup, but not in single quotes", () => {
    const lookup = (name: string) => (name === "SHELL_HOST" ? "example.org" : undefined);
    expect(
      parseDotenv("HOST=${SHELL_HOST}\nURL=\"https://${HOST}/api\"\nRAW='${HOST}'\n", lookup),
    ).toEqual({
      HOST: "example.org",
      URL: "https://example.org/api",
      RAW: "${HOST}",
    });
  });

  test("an unknown ${NAME} expands to an empty string", () => {
    expect(parseDotenv("A=x${MISSING}y\n")).toEqual({ A: "xy" });
  });

  test("handles CRLF line endings", () => {
    expect(parseDotenv("A=1\r\nB=2\r\n")).toEqual({ A: "1", B: "2" });
  });
});
