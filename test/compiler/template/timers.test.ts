import { afterAll, afterEach, beforeEach, describe, expect, jest, test } from "bun:test";
import { compile } from "#compiler/index.ts";
import { removeVersions, version } from "../../runtime/dom/hot/versions.ts";

const FILE = `${process.cwd()}/test/Timer.lusia`;
let ticks: string[];

beforeEach(() => {
  jest.useFakeTimers();
  ticks = [];
  (globalThis as { timerLog?: string[] }).timerLog = ticks;
});
afterEach(() => {
  jest.useRealTimers();
});
afterAll(removeVersions);

let sequence = 0;
async function mount(script: string, markup = "<p>x</p>") {
  const source = `<script>\nimport { keepRunning, onAttach, onDetach } from "lusiajs";\n${script}\n</script>\n${markup}`;
  const component = await version(`Timers${++sequence}`, source);
  const target = document.createElement("div");
  return { target, instance: component(target) };
}

describe("timers of a component", () => {
  test("fire while it is on the page and stop when it detaches", async () => {
    const { instance } = await mount(`setTimeout((name) => timerLog.push(name), 50, "early");
setTimeout(() => timerLog.push("late"), 500);
onAttach(() => { setInterval(() => timerLog.push("tick"), 100); });`);
    jest.advanceTimersByTime(250);
    expect(ticks).toEqual(["early", "tick", "tick"]);
    await instance.detach();
    jest.advanceTimersByTime(1000);
    expect(ticks).toEqual(["early", "tick", "tick"]);
  });

  test("a timer from a markup handler stops too", async () => {
    const { target, instance } = await mount(
      "",
      '<button on:click={() => setTimeout(() => timerLog.push("click"), 100)}>x</button>',
    );
    target.querySelector("button")!.click();
    await instance.detach();
    jest.advanceTimersByTime(1000);
    expect(ticks).toEqual([]);
  });

  test("clearTimeout and clearInterval work", async () => {
    await mount(`clearTimeout(setTimeout(() => timerLog.push("a"), 10));
const id = setInterval(() => { timerLog.push("b"); clearInterval(id); }, 10);`);
    jest.advanceTimersByTime(100);
    expect(ticks).toEqual(["b"]);
  });

  test("keepRunning and onDetach timers go on after detach", async () => {
    const { instance } =
      await mount(`keepRunning(() => { setInterval(() => timerLog.push("kept"), 100); });
onDetach(() => { setTimeout(() => timerLog.push("bye"), 50); });`);
    await instance.detach();
    jest.advanceTimersByTime(210);
    expect(ticks).toEqual(["bye", "kept", "kept"]);
  });
});

describe("the timers line", () => {
  const codeOf = (script: string, markup = "") =>
    compile(`<script>\n${script}\n</script>\n<p>x</p>${markup}`, FILE).code;

  test("is left out when no timer is used", () => {
    expect(codeOf('const text = "setTimeout"; window.setTimeout(run);')).not.toContain(
      "= __componentTimers(",
    );
  });

  test("leaves a name that the script declares or imports alone", () => {
    expect(codeOf("function setTimeout() {}\nsetTimeout();")).not.toContain("= __componentTimers(");
    expect(
      codeOf('import { setTimeout } from "node:timers/promises";\nsetTimeout(1);'),
    ).not.toContain("= __componentTimers(");
  });
});
