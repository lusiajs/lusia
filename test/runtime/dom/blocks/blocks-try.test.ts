import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import type { Instance } from "lusiajs";
import { removeVersions, sourceFile, version } from "../hot/versions.ts";

let log: ReturnType<typeof spyOn>;
const mounted: Instance[] = [];
let count = 0;

beforeEach(() => {
  log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  for (const instance of mounted.splice(0)) await instance.detach();
  log.mockRestore();
});
afterAll(removeVersions);

async function mount(script: string, markup: string): Promise<HTMLElement> {
  const component = await version(
    `Try${++count}`,
    `<script>\nimport { variable } from "lusiajs";\n${script}\n</script>\n${markup}`,
  );
  const target = document.createElement("div");
  mounted.push(component(target));
  return target;
}

const text = (el: HTMLElement): string => el.textContent!.replace(/\s+/g, " ").trim();

describe("TRY shows CATCH when its content throws", () => {
  test("nothing changes while all is well", async () => {
    const el = await mount("", "<TRY><p>ok</p><CATCH>failed</TRY>");
    expect(text(el)).toBe("ok");
    expect(log).not.toHaveBeenCalled();
  });

  test("in the first render, with the error and the rest of the page", async () => {
    const el = await mount(
      'function boom() { throw new Error("no data"); }',
      "<b>top</b><TRY><p>a</p>{boom()}<CATCH as={error}><i>{error.message}</i></TRY><b>end</b>",
    );
    expect(text(el)).toBe("topno dataend");
    expect(log).toHaveBeenCalledTimes(1);
  });

  test("in a later update, and it stays on CATCH", async () => {
    const el = await mount(
      `const user = variable({ name: "Ada" });
function clear() { user.value = null; }
function back() { user.value = { name: "Bo" }; }`,
      "<button onclick={clear}></button><button onclick={back}></button><TRY><p>{user.value.name}</p><CATCH>gone</TRY>",
    );
    expect(text(el)).toBe("Ada");
    el.querySelectorAll("button")[0]!.click();
    expect(text(el)).toBe("gone");
    el.querySelectorAll("button")[1]!.click();
    expect(text(el)).toBe("gone");
    expect(log).toHaveBeenCalledTimes(1);
  });

  test("inside a branch or row that appears later", async () => {
    const el = await mount(
      `const rows = variable([1]);
function show(row) { if (row === 3) throw new Error("row"); return row; }
function add() { rows.value = [1, 2, 3]; }`,
      "<button onclick={add}></button><TRY><EACH {rows} as={row}><i>{show(row)}</i></EACH><CATCH>bad list</TRY>",
    );
    expect(text(el)).toBe("1");
    el.querySelector("button")!.click();
    expect(text(el)).toBe("bad list");
    expect(el.querySelectorAll("i")).toHaveLength(0);
  });

  test("runs the cleanups of what it removes, in the first render and later", async () => {
    const stopped: string[] = [];
    Object.assign(globalThis, { tryStopped: stopped });
    await sourceFile(
      "TryChild",
      `<script>
import { onAttach, props } from "lusiajs";
const { name } = props(class { name = ""; });
onAttach(() => () => tryStopped.push(name));
</script>
<p>{name}</p>`,
    );
    const el = await mount(
      `import TryChild from "./TryChild.lusia";
const user = variable({ name: "Ada" });
function clear() { user.value = null; }
function boom() { throw new Error("x"); }`,
      `<button onclick={clear}></button>
<TRY><TryChild name="first" />{boom()}<CATCH>1</TRY>
<TRY><TryChild name="later" />{user.value.name}<CATCH>2</TRY>`,
    );
    expect(stopped).toEqual(["first"]);
    expect(text(el)).toBe("1 laterAda");
    el.querySelector("button")!.click();
    expect(stopped).toEqual(["first", "later"]);
    expect(text(el)).toBe("1 2");
  });

  test("the inner TRY wins, and an error inside CATCH goes to the outer one", async () => {
    const boom = "function boom(name) { throw new Error(name); }";
    const inner = await mount(boom, "<TRY>x<TRY>{boom('a')}<CATCH>inner</TRY><CATCH>outer</TRY>");
    expect(text(inner)).toBe("xinner");
    const outer = await mount(
      boom,
      "<TRY>x<TRY>{boom('a')}<CATCH>{boom('b')}</TRY><CATCH as={error}>outer {error.message}</TRY>",
    );
    expect(text(outer)).toBe("outer b");
  });

  test("two updates that fail at once show CATCH once", async () => {
    const el = await mount(
      "const user = variable({ a: 1, b: 2 });\nfunction clear() { user.value = null; }",
      "<button onclick={clear}></button><TRY>{user.value.a}{user.value.b}<CATCH>once</TRY>",
    );
    el.querySelector("button")!.click();
    expect(text(el)).toBe("once");
    expect(log).toHaveBeenCalledTimes(1);
  });

  test("a click handler error is not caught, and the content stays", async () => {
    const el = await mount(
      'function boom() { throw new Error("click"); }',
      "<TRY><button onclick={boom}>x</button><CATCH>failed</TRY>",
    );
    try {
      el.querySelector("button")!.click();
    } catch {}
    expect(text(el)).toBe("x");
  });

  test("with no TRY the error is thrown as before", async () => {
    expect(mount('function boom() { throw new Error("plain"); }', "{boom()}")).rejects.toThrow(
      "plain",
    );
  });
});
