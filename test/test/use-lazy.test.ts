import { describe, expect, test } from "bun:test";
import { attach, type Component } from "lusiajs";
import { render, settle } from "lusiajs/test";
import { lazyComponent } from "#runtime/dom/lazy/lazy.ts";
import Counter from "./fixtures/Counter.lusia";
import Ready from "./fixtures/Ready.lusia";

describe("use and lazy components", () => {
  test("a use function has run when render() returns", async () => {
    const page = await render(Ready);
    expect(page.find(".ready").getAttribute("data-ready")).toBe("yes");
  });

  test("render() waits for a lazy component that is still loading", async () => {
    const Slow = lazyComponent(
      () => new Promise((done) => setTimeout(() => done({ default: Counter }), 30)),
      undefined,
      "none",
    );
    const page = await render(Slow, { start: 4 });
    expect(page.text()).toBe("Count 4 Add");
  });

  test("a load that never ends does not block a later render", async () => {
    let release!: (value: { default: Component }) => void;
    const Stuck = lazyComponent(
      () => new Promise<{ default: Component }>((done) => (release = done)),
      undefined,
      "none",
    );
    const stuckRoot = document.body.appendChild(document.createElement("div"));
    attach(Stuck, stuckRoot);
    const page = await render(Counter);
    expect(page.text()).toBe("Count 0 Add");
    release({ default: Counter });
    await settle();
    stuckRoot.remove();
  });

  test("settle() waits for a lazy load that starts after it is called", async () => {
    const root = document.body.appendChild(document.createElement("div"));
    const Slow = lazyComponent(
      () => new Promise((done) => setTimeout(() => done({ default: Counter }), 30)),
      undefined,
      "none",
    );
    setTimeout(() => attach(Slow, root), 0);
    await settle();
    expect(root.textContent?.replace(/\s+/g, " ").trim()).toBe("Count 0 Add");
    root.remove();
  });
});
