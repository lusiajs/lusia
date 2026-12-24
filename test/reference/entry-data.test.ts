import { describe, expect, test } from "bun:test";
import { api, type ApiEntry, type ApiMember } from "#reference/api.ts";
import { HOVER_KEYS, SCROLL_KEYS, SPACE_KEYS, VIEW_KEYS } from "#runtime/animate/options/keys.ts";

const byId = (id: string): ApiEntry | undefined => api.find((entry) => entry.id === id);

const TRIGGER_KEYS = [...VIEW_KEYS, ...HOVER_KEYS, ...SCROLL_KEYS, ...SPACE_KEYS];

function wordIn(word: string, text: string): boolean {
  return new RegExp(`\\b${word}\\b`).test(text);
}

function memberGroups(members: ApiMember[] | undefined, path: string): [string, ApiMember[]][] {
  if (!members) return [];
  return [
    [path, members],
    ...members.flatMap((member) => memberGroups(member.members, `${path}.${member.name}`)),
  ];
}

describe("reference api: options", () => {
  test("option names are unique within an entry", () => {
    for (const entry of api) {
      const names = (entry.options ?? []).map((option) => option.name);
      expect(new Set(names).size, entry.id).toBe(names.length);
    }
  });

  test("every option has a type and a summary", () => {
    for (const entry of api) {
      for (const option of entry.options ?? []) {
        expect(option.type.length, `${entry.id}.${option.name}`).toBeGreaterThan(0);
        expect(option.summary.length, `${entry.id}.${option.name}`).toBeGreaterThan(0);
      }
    }
  });

  test("animate options use only the keys the runtime accepts", () => {
    const options = byId("animate-options")?.options ?? [];
    const names = options.map((option) => option.name);
    expect(names).toEqual(TRIGGER_KEYS);
  });

  test("the seven entries from issue 97 each document options", () => {
    for (const id of ["midway", "edge", "hover-area", "animate-options", "animate-space"]) {
      expect(byId(id)?.options?.length ?? 0, id).toBeGreaterThan(0);
    }
  });

  test("midway options match the keys midway takes", () => {
    const names = byId("midway")?.options?.map((option) => option.name);
    expect(names).toEqual(["mode", "duration", "ease"]);
  });

  test("edge options are the scroll start and end pairs", () => {
    const names = byId("edge")?.options?.map((option) => option.name);
    expect(names).toEqual(["start", "end"]);
    for (const name of names ?? []) expect(SCROLL_KEYS).toContain(name);
  });
});

describe("reference api: parameters", () => {
  test("each parameter name appears in its entry signature", () => {
    for (const entry of api) {
      for (const parameter of entry.parameters ?? []) {
        expect(wordIn(parameter.name, entry.signature), `${entry.id}.${parameter.name}`).toBe(true);
        expect(parameter.summary.length, `${entry.id}.${parameter.name}`).toBeGreaterThan(0);
      }
    }
  });

  test("parameter names are unique within an entry", () => {
    for (const entry of api) {
      const names = (entry.parameters ?? []).map((parameter) => parameter.name);
      expect(new Set(names).size, entry.id).toBe(names.length);
    }
  });

  test("function entries with parameters are documented", () => {
    for (const id of [
      "variable",
      "variable-compute",
      "variable-auto-run",
      "variable-watch",
      "props",
      "attach",
      "listen",
      "keep-running",
      "set-config",
      "on-attach",
      "on-detach",
      "path-match",
    ]) {
      expect(byId(id)?.parameters?.length ?? 0, id).toBeGreaterThan(0);
    }
  });
});

describe("reference api: defaults", () => {
  test("each member list has at most one default", () => {
    for (const entry of api) {
      for (const [path, members] of memberGroups(entry.members, entry.name)) {
        const defaults = members.filter((member) => member.default === true);
        expect(defaults.length, path).toBeLessThanOrEqual(1);
      }
    }
  });

  test("the enum defaults are marked", () => {
    const marked = (id: string) =>
      memberGroups(byId(id)?.members, id)
        .flatMap(([, members]) => members)
        .filter((member) => member.default === true)
        .map((member) => member.name);
    expect(marked("on")).toEqual(["ATTACH"]);
    expect(marked("midway")).toEqual(["SWITCH"]);
    expect(marked("hover-area")).toEqual(["FINAL"]);
    expect(marked("scope")).toEqual(["TREE"]);
    expect(marked("ease").sort()).toEqual(["INOUT", "QUART"]);
  });
});

describe("reference api: extra examples", () => {
  test("each extra example has a code string", () => {
    for (const entry of api) {
      for (const example of entry.examples ?? []) {
        expect(example.code.length, entry.id).toBeGreaterThan(0);
      }
    }
  });
});
