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

describe("PORTAL", () => {
  test("places its body in the target and stays live", async () => {
    const { el, detach } = await mountSource(
      `const count = variable(0);`,
      `<PORTAL target="body"><div class="popup" onclick={() => count.value++}>{count}</div></PORTAL><p>{count}</p>`,
    );
    const popup = document.querySelector<HTMLElement>("body > .popup")!;
    popup.click();
    expect([textOf(popup), textOf(el)]).toEqual(["1", "1"]);
    await detach();
    expect(document.querySelector(".popup")).toBeNull();
    expect(popup.isConnected).toBe(false);
  });

  test("comes and goes with an IF", async () => {
    const { el } = await mountSource(
      `const open = variable(false);`,
      `<button onclick={() => open.value = !open.value}>x</button><IF {open}><PORTAL target="body"><div class="popup">x</div></PORTAL></IF>`,
    );
    const button = el.querySelector("button")!;
    const count = () => document.querySelectorAll("body > .popup").length;
    button.click();
    expect(count()).toBe(1);
    button.click();
    expect(count()).toBe(0);
  });

  test("the target can be in the same component, after the PORTAL", async () => {
    const { el } = await mountSource(
      "",
      `<PORTAL target="#popups"><b>Saved</b></PORTAL><div id="popups"></div>`,
    );
    await settled();
    expect(el.querySelector("#popups")!.textContent).toBe("Saved");
  });

  test("an element from bind-element works, and it moves to a new target", async () => {
    const { el } = await mountSource(
      `const left = variable(null); const right = variable(null); const side = variable(true);`,
      `<i bind-element={left}></i><u bind-element={right}></u><button onclick={() => side.value = false}>x</button>
<PORTAL target={side.value ? left.value : right.value}><b>x</b></PORTAL>`,
    );
    expect(el.querySelector("i b")).not.toBeNull();
    el.querySelector("button")!.click();
    expect(el.querySelector("i b")).toBeNull();
    expect(el.querySelector("u b")).not.toBeNull();
  });

  test("a target that is not on the page goes to the TRY around it", async () => {
    const { el } = await mountSource(
      "",
      `<TRY><PORTAL target="#nowhere">x</PORTAL><CATCH as={error}>{error.message}</TRY>`,
    );
    await settled();
    expect(textOf(el)).toStartWith("<PORTAL> found no element for #nowhere");
  });

  test("a page made on the server leaves it out", async () => {
    const scope = globalThis as { __LUSIA_SSR__?: boolean };
    scope.__LUSIA_SSR__ = true;
    try {
      const { el } = await mountSource(
        "",
        `<PORTAL target="body"><b class="popup">x</b></PORTAL>ok`,
      );
      expect(textOf(el)).toBe("ok");
      expect(document.querySelector(".popup")).toBeNull();
    } finally {
      scope.__LUSIA_SSR__ = false;
    }
  });
});
