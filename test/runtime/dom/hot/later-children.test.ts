import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import type { Instance } from "lusiajs";
import { swapComponent, type HotComponent } from "lusiajs/internal";
import { removeVersions, sourceFile, version } from "./versions.ts";

const mounted: Instance[] = [];

beforeAll(() =>
  sourceFile(
    "LaterChild",
    `<script>
import { props, variable } from "lusiajs";
const { name } = props(class {
  name = "";
});
const ticks = variable(0);
function tick() { ticks.value += 1; }
</script>
<i onclick={tick}>{name}{ticks}</i>`,
  ),
);

afterEach(async () => {
  for (const instance of mounted.splice(0)) await instance.detach();
  document.body.innerHTML = "";
});

afterAll(removeVersions);

function mount(component: HotComponent): HTMLElement {
  const target = document.createElement("div");
  document.body.append(target);
  mounted.push(component(target));
  return target;
}

function childTexts(target: HTMLElement): string[] {
  return [...target.querySelectorAll("i")].map((child) => child.textContent);
}

function tick(target: HTMLElement, index: number, times: number): void {
  for (let i = 0; i < times; i++) target.querySelectorAll("i")[index]!.click();
}

function parent(script: string, markup: string): (label: string) => string {
  return (label) => `<script>
import LaterChild from "./LaterChild.lusia";
import { variable } from "lusiajs";
${script}
</script>
<b>${label}</b>${markup}`;
}

async function swap(name: string, source: string): Promise<void> {
  swapComponent(await version(name, source));
}

describe("hot swap keeps the state of children created after the first render", () => {
  test("a child that IF shows later", async () => {
    const source = parent(
      "const open = variable(false);\nfunction show() { open.value = true; }",
      '<button onclick={show}></button><IF {open.value}><LaterChild name="a" /></IF>',
    );
    const target = mount(await version("LaterIf", source("one")));
    target.querySelector("button")!.click();
    tick(target, 0, 2);
    await swap("LaterIf", source("two"));
    expect(target.querySelector("b")!.textContent).toBe("two");
    expect(childTexts(target)).toEqual(["a2"]);
    await swap("LaterIf", source("three"));
    expect(childTexts(target)).toEqual(["a2"]);
  });

  test("two branches shown in the opposite order keep their own state", async () => {
    const source = parent(
      `const first = variable(false);
const second = variable(false);
function showSecond() { second.value = true; }
function showFirst() { first.value = true; }`,
      `<button onclick={showSecond}></button><button onclick={showFirst}></button>
<IF {first.value}><LaterChild name="a" /></IF><IF {second.value}><LaterChild name="b" /></IF>`,
    );
    const target = mount(await version("LaterOrder", source("one")));
    target.querySelectorAll("button").forEach((button) => button.click());
    tick(target, 0, 1);
    tick(target, 1, 5);
    await swap("LaterOrder", source("two"));
    expect(childTexts(target)).toEqual(["a1", "b5"]);
  });

  test("EACH rows added, moved and removed keep the state of their key", async () => {
    const source = parent(
      `const names = variable(["a", "b"]);
function update() { names.value = ["c", "b", "d", "a"]; }`,
      `<button onclick={update}></button>
<EACH {names} as={name}><LaterChild name={name} /></EACH>`,
    );
    const target = mount(await version("LaterRows", source("one")));
    tick(target, 0, 1);
    tick(target, 1, 2);
    target.querySelector("button")!.click();
    tick(target, 0, 3);
    tick(target, 2, 4);
    await swap("LaterRows", source("two"));
    expect(childTexts(target)).toEqual(["c3", "b2", "d4", "a1"]);
  });

  test("rows over objects made again by the script keep their place", async () => {
    const source = parent(
      'const items = [{ name: "a" }, { name: "b" }];',
      `<EACH {items} as={item}>
  <LaterChild name={item.name} /><LaterChild name={item.name.toUpperCase()} />
</EACH>`,
    );
    const target = mount(await version("LaterObjects", source("one")));
    [1, 2, 3, 4].forEach((times, index) => tick(target, index, times));
    await swap("LaterObjects", source("two"));
    expect(childTexts(target)).toEqual(["a1", "A2", "b3", "B4"]);
  });

  test("a row whose key is new starts fresh", async () => {
    const rows = (list: string): string =>
      parent("", `<EACH {${list}} as={name}><LaterChild name={name} /></EACH>`)("x");
    const target = mount(await version("LaterFresh", rows('["a", "b"]')));
    tick(target, 0, 1);
    tick(target, 1, 2);
    await swap("LaterFresh", rows('["b", "z"]'));
    expect(childTexts(target)).toEqual(["b2", "z0"]);
  });
});

test("attach animations show their end state during a swap", async () => {
  const source = (label: string): string => `<script>
import { ON } from "lusiajs";
const fade = { 0: { opacity: 0 }, 1: { opacity: 1 } };
</script>
<p animate={{ play: fade, on: ON.ATTACH, duration: 400, keep: true }}>${label}</p>`;
  const target = mount(await version("SwapAttach", source("one")));
  expect(target.querySelector("p")!.style.opacity).toBe("0");
  swapComponent(await version("SwapAttach", source("two")));
  expect(target.querySelector("p")!.textContent).toBe("two");
  expect(target.querySelector("p")!.style.opacity).toBe("1");
});
