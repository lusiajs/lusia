import { describe, expect, test } from "bun:test";
import { scriptHover } from "#integrations/vscode-support/hover/script.ts";
import type { HoverResult } from "#integrations/vscode-support/hover.ts";

const noSymbols = () => [];

function apiId(result: HoverResult | undefined): string | undefined {
  return result?.kind === "api" ? result.entry.id : undefined;
}

function hoverOn(text: string, offset: number): HoverResult | undefined {
  return scriptHover(text, offset, noSymbols);
}

describe("script hover needs a lusiajs import", () => {
  test("shows nothing for a method on a local object", () => {
    const text = "<script>\nconst panel = make();\npanel.detach();\n</script>";
    expect(hoverOn(text, text.indexOf("detach") + 2)).toBeUndefined();
  });

  test("shows nothing for a local function that has an API name", () => {
    const text = "<script>\nfunction listen() {}\nlisten();\n</script>";
    expect(hoverOn(text, text.indexOf("listen();") + 2)).toBeUndefined();
  });

  test("shows nothing for a member that shares a name with an import", () => {
    const text =
      '<script>\nimport { listen } from "lusiajs";\nconst panel = make();\npanel.listen();\n</script>';
    expect(hoverOn(text, text.indexOf("panel.listen") + 8)).toBeUndefined();
  });

  test("shows the entry for an imported name", () => {
    const text = '<script>\nimport { listen } from "lusiajs";\nlisten();\n</script>';
    expect(apiId(hoverOn(text, text.indexOf("listen();") + 2))).toBe("listen");
  });

  test("shows the entry for an imported name on its import line", () => {
    const text = '<script>\nimport { listen } from "lusiajs";\n</script>';
    expect(apiId(hoverOn(text, text.indexOf("listen") + 2))).toBe("listen");
  });

  test("shows the entry under an alias", () => {
    const text = '<script>\nimport { listen as on } from "lusiajs";\non();\n</script>';
    expect(apiId(hoverOn(text, text.indexOf("on();") + 1))).toBe("listen");
  });

  test("shows the entry for a member of a namespace import", () => {
    const text = '<script>\nimport * as Lusia from "lusiajs";\nLusia.listen();\n</script>';
    const start = text.indexOf("Lusia.listen");
    const result = hoverOn(text, text.indexOf("listen();") + 2);
    expect(apiId(result)).toBe("listen");
    expect(result?.range).toEqual({ start, end: start + "Lusia.listen".length });
  });

  test("shows the entry for a dotted name through an alias, with the whole range", () => {
    const text =
      '<script>\nimport { variable as v } from "lusiajs";\nconst value = v.compute(() => 0);\n</script>';
    const start = text.indexOf("v.compute");
    const result = hoverOn(text, start + 3);
    expect(apiId(result)).toBe("variable-compute");
    expect(result?.range).toEqual({ start, end: start + "v.compute".length });
  });

  test("shows nothing for a local name that shares an API name, with a lusiajs import elsewhere", () => {
    const text = '<script>\nimport { variable } from "lusiajs";\nconst detach = 1;\n</script>';
    expect(hoverOn(text, text.indexOf("detach") + 2)).toBeUndefined();
  });

  test("a plain .ts file with a lusiajs import shows the entry", () => {
    const text = 'import { variable } from "lusiajs";\nconst value = variable(0);';
    expect(apiId(hoverOn(text, text.indexOf("variable(0)") + 2))).toBe("variable");
  });

  test("a plain .ts file without the import shows nothing", () => {
    const text = "const value = variable(0);";
    expect(hoverOn(text, text.indexOf("variable") + 2)).toBeUndefined();
  });

  test("an import from another package does not give Lusia docs", () => {
    const text = '<script>\nimport { listen } from "other-package";\nlisten();\n</script>';
    expect(hoverOn(text, text.indexOf("listen();") + 2)).toBeUndefined();
  });

  test("an imported name after a spread shows its docs", () => {
    const text = 'import { variable } from "lusiajs";\nconst all = [...variable([]).value];';
    expect(apiId(hoverOn(text, text.lastIndexOf("variable") + 2))).toBe("variable");
  });
});
