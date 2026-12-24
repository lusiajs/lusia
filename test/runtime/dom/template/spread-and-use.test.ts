import { afterAll, afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { mountSource, removeMounted, removeSources, settled, textOf } from "../hot/mount-source.ts";

// TRY also writes the error to the console.
let log: ReturnType<typeof spyOn>;
beforeEach(() => {
  log = spyOn(console, "error").mockImplementation(() => {});
});
afterEach(async () => {
  log.mockRestore();
  await removeMounted();
});
afterAll(removeSources);

describe("{...object} on an element", () => {
  test("sets, updates and removes attributes, and keeps the scope class", async () => {
    const { el } = await mountSource(
      `const rest = variable({ title: "a", hidden: true, class: "big" });`,
      `<p id="1" title="own" {...rest} data-x="&amp;">x</p><button onclick={() => rest.value = { title: "b" }}>x</button>
<style scoped>p { color: red; }</style>`,
    );
    const p = el.querySelector("p")!;
    const scope = [...p.classList].find((name) => name.startsWith("_"));
    expect(scope).toBeDefined();
    expect(p.classList.contains("big")).toBe(true);
    expect([p.id, p.title, p.hidden, p.dataset.x]).toEqual(["1", "a", true, "&"]);
    el.querySelector("button")!.click();
    expect(p.className).toBe(scope!);
    expect([p.title, p.hidden]).toEqual(["b", false]);
  });

  test("on events are listeners, with only the newest one called", async () => {
    const { el, detach } = await mountSource(
      `const log = variable([]);
const rest = variable({ onclick: () => log.value = [...log.value, "a"] });
const next = () => rest.value = { onclick: () => log.value = [...log.value, "b"] };`,
      `<a {...rest}>x</a><button onclick={next}>x</button><i>{log.value.join()}</i>`,
    );
    const link = el.querySelector("a")!;
    const log = el.querySelector("i")!;
    link.click();
    el.querySelector("button")!.click();
    link.click();
    expect(log.textContent).toBe("a,b");
    expect(link.hasAttribute("onclick")).toBe(false);
    await detach();
    link.click();
    expect(log.textContent).toBe("a,b");
  });

  test("keys that need the compiler are an error", async () => {
    await expect(
      mountSource(`const rest = { "bind-value": 1 };`, `<p {...rest}>x</p>`),
    ).rejects.toThrow('"bind-value" cannot come from {...object}');
  });
});

const page = globalThis as unknown as { useLog: string[] };

describe("use", () => {
  test("runs each function on the element once it is on the page, and cleans up", async () => {
    page.useLog = [];
    const { el, detach } = await mountSource(
      `const log = (name) => (element) => {
  globalThis.useLog.push(name + " " + element.localName + " " + element.isConnected);
  return () => globalThis.useLog.push("clean " + name);
};
const wide = false;`,
      `<p use={log("one")}>x</p><b use={[log("two"), wide && log("no"), log("three")]}>x</b>`,
    );
    await settled();
    expect(page.useLog).toEqual(["one p true", "two b true", "three b true"]);
    page.useLog = [];
    await detach();
    expect(page.useLog).toEqual(["clean one", "clean two", "clean three"]);
    expect(el.innerHTML).toBe("");
  });

  test("does not run for an element that is removed at once", async () => {
    page.useLog = [];
    const { el } = await mountSource(
      `const open = variable(false);`,
      `<button onclick={() => open.value = !open.value}>x</button><IF {open}><p use={() => globalThis.useLog.push("ran")}>x</p></IF>`,
    );
    const button = el.querySelector("button")!;
    button.click();
    button.click();
    await settled();
    expect(page.useLog).toEqual([]);
  });

  test("an error in it goes to the TRY around it", async () => {
    const { el } = await mountSource(
      `const fail = () => { throw new Error("no size"); };`,
      `<TRY><p use={fail}>x</p><CATCH as={error}><b>{error.message}</b></TRY>`,
    );
    await settled();
    expect(textOf(el)).toBe("no size");
  });

  test("a value that is not a function is an error", async () => {
    await expect(mountSource("", `<p use={"x"}>x</p>`)).rejects.toThrow("use got a string");
  });
});
