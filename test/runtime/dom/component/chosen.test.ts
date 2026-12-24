import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test";
import { sourceFile } from "../hot/versions.ts";
import { mountSource, removeMounted, removeSources, settled, textOf } from "../hot/mount-source.ts";

afterEach(removeMounted);
afterAll(removeSources);

beforeAll(async () => {
  for (const name of ["ChosenA", "ChosenB"]) {
    await sourceFile(
      name,
      `<script>
import { onAttach, onDetach, props } from "lusiajs";
const { title } = props(class { title = "none"; });
onAttach(() => { globalThis.chosenLog.push("in ${name}"); });
onDetach(() => { globalThis.chosenLog.push("out ${name}"); });
</script>
<p>${name} {title} <CONTENT /></p>`,
    );
  }
});

const page = globalThis as unknown as { chosenLog: string[]; show: (value: unknown) => void };
const SCRIPT = `import ChosenA from "./ChosenA.lusia";
import ChosenB from "./ChosenB.lusia";
const title = variable("one");
const current = variable(ChosenA);
globalThis.show = (name) => { current.value = name === "A" ? ChosenA : name === "B" ? ChosenB : name; };`;

describe("COMPONENT", () => {
  test("shows the chosen component, swaps it, and shows nothing for null", async () => {
    page.chosenLog = [];
    const { el, detach } = await mountSource(
      SCRIPT,
      `<COMPONENT {current} title={title}>kids</COMPONENT><button onclick={() => title.value = "two"}>x</button>`,
    );
    expect(textOf(el.querySelector("p")!)).toBe("ChosenA one kids");
    page.show("B");
    expect([...el.querySelectorAll("p")].map(textOf)).toEqual(["ChosenB one kids"]);
    el.querySelector("button")!.click();
    expect(textOf(el.querySelector("p")!)).toBe("ChosenB two kids");
    page.show(null);
    expect(el.querySelector("p")).toBeNull();
    page.show("A");
    await detach();
    expect(page.chosenLog).toEqual([
      "in ChosenA",
      "out ChosenA",
      "in ChosenB",
      "out ChosenB",
      "in ChosenA",
      "out ChosenA",
    ]);
  });

  test("works for each item of a list", async () => {
    page.chosenLog = [];
    const { el } = await mountSource(
      `${SCRIPT}\nconst widgets = [{ view: ChosenA, title: "1" }, { view: ChosenB, title: "2" }];`,
      `<EACH {widgets} as={widget}><COMPONENT {widget.view} title={widget.title} /></EACH>`,
    );
    expect(textOf(el)).toBe("ChosenA 1 ChosenB 2");
  });

  test("anything else is an error", async () => {
    await expect(mountSource("", `<COMPONENT {"Home"} />`)).rejects.toThrow(
      "<COMPONENT> got a string, not a component",
    );
  });
});

describe("{...object} on a component", () => {
  test("passes every key, the last one written wins, and updates follow", async () => {
    page.chosenLog = [];
    const { el } = await mountSource(
      `${SCRIPT}\nconst options = variable({ title: "from object" });`,
      `<ChosenA {...options} /><ChosenA {...options} title="own" /><ChosenA title="own" {...options} />
<button onclick={() => options.value = {}}>x</button>`,
    );
    const texts = () => [...el.querySelectorAll("p")].map(textOf);
    expect(texts()).toEqual(["ChosenA from object", "ChosenA own", "ChosenA from object"]);
    el.querySelector("button")!.click();
    expect(texts()).toEqual(["ChosenA none", "ChosenA own", "ChosenA own"]);
  });
});
