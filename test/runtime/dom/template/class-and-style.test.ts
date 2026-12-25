import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { compile } from "#compiler/index.ts";
import { mountSource, removeMounted, removeSources } from "../hot/mount-source.ts";

afterEach(removeMounted);
afterAll(removeSources);

function codeOf(markup: string): string | undefined {
  try {
    compile(
      `<script>\nimport Card from "./Card.lusia";\n</script>\n${markup}`,
      `${process.cwd()}/Sample.lusia`,
    );
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return undefined;
}

describe("class:name", () => {
  test("a class is on while its value is true, and adds to the class attribute", async () => {
    const { el } = await mountSource(
      `const on = variable(true); const size = variable("big");`,
      `<p class:active={on}>x</p>
<b class="card &amp;" class:active={on} class:w-1/2={!on.value}>x</b>
<i class:md:flex={on} class="row {size}">x</i>
<button onclick={() => { on.value = false; size.value = "small"; }}>x</button>`,
    );
    const classes = () => ["p", "b", "i"].map((tag) => [...el.querySelector(tag)!.classList]);
    expect(classes()).toEqual([["active"], ["card", "&", "active"], ["row", "big", "md:flex"]]);
    el.querySelector("button")!.click();
    expect(classes()).toEqual([[], ["card", "&", "w-1/2"], ["row", "small"]]);
  });

  test("works with scoped styles, props and EACH rows", async () => {
    const { el } = await mountSource(
      `const { open } = props(class { open = true; }); const rows = variable([{ on: true }, { on: false }]);`,
      `<p class:open={open}>x</p><EACH {rows} as={row}><b class:on={row.on}>x</b></EACH>
<button onclick={() => rows.value = [{ on: false }, { on: true }]}>x</button>
<style scoped>p, b { color: red; }</style>`,
    );
    const rows = () => [...el.querySelectorAll("b")].map((b) => b.classList.contains("on"));
    expect(el.querySelector("p")!.classList.contains("open")).toBe(true);
    expect(el.querySelector("p")!.classList).toHaveLength(2);
    expect(rows()).toEqual([true, false]);
    el.querySelector("button")!.click();
    expect(rows()).toEqual([false, true]);
    expect(el.querySelector("b")!.classList).toHaveLength(1);
  });
});

describe("style:name", () => {
  test("sets only its own properties, and null or false removes one", async () => {
    const { el } = await mountSource(
      `const color = variable("blue"); const gap = variable(4);`,
      `<p style="opacity: 0.5" style:color={color} style:--gap={gap} style:font-size={"12px"}>x</p>
<button onclick={() => { color.value = null; gap.value = 8; }}>x</button>`,
    );
    const { style } = el.querySelector("p")!;
    style.setProperty("transform", "none");
    const shown = () => [style.color, style.getPropertyValue("--gap"), style.fontSize];
    expect(shown()).toEqual(["blue", "4", "12px"]);
    el.querySelector("button")!.click();
    expect(shown()).toEqual(["", "8", "12px"]);
    expect([style.opacity, style.transform]).toEqual(["0.5", "none"]);
  });
});

describe("next to {...object}", () => {
  test("both add to what the object gives, also after it updates", async () => {
    const { el } = await mountSource(
      `const rest = variable({ class: "a", style: "opacity: 0.5" }); const on = variable(true);`,
      `<p class:active={on} style:color={"red"} {...rest}>x</p>
<button onclick={() => rest.value = { class: "b", style: "opacity: 1" }}>x</button>
<i onclick={() => on.value = false}></i><style scoped>p { margin: 0; }</style>`,
    );
    const p = el.querySelector("p")!;
    const has = (...names: string[]) => names.map((name) => p.classList.contains(name));
    expect([has("a", "active"), p.style.color, p.style.opacity]).toEqual([
      [true, true],
      "red",
      "0.5",
    ]);
    expect(p.classList).toHaveLength(3);
    el.querySelector("button")!.click();
    expect([has("a", "b", "active"), p.style.color, p.style.opacity]).toEqual([
      [false, true, true],
      "red",
      "1",
    ]);
    el.querySelector("i")!.click();
    expect(has("b", "active")).toEqual([true, false]);
    expect(p.classList).toHaveLength(2);
  });
});

describe("mistakes", () => {
  test("have their own messages", () => {
    expect(codeOf("<p class:active>x</p>")).toBe("L1073");
    expect(codeOf('<p class:active="yes">x</p>')).toBe("L1073");
    expect(codeOf("<p style:={a}>x</p>")).toBe("L1073");
    expect(codeOf("<p class:a={x} class:a={y}>x</p>")).toBe("L1021");
    expect(codeOf("<Card class:active={a} />")).toBe("L1074");
    expect(codeOf("<p class={{ active: a }}>x</p>")).toBe("L1075");
    expect(codeOf('<p class="card {{ active: a }}">x</p>')).toBe("L1075");
    expect(codeOf("<p class={[a, b]}>x</p>")).toBe("L1075");
    expect(codeOf("<p style={{ color }}>x</p>")).toBe("L1076");
    expect(codeOf("<p style={text} style:color={c}>x</p>")).toBe("L1077");
    expect(codeOf('<p style:color={c} style="top: {y}px">x</p>')).toBe("L1077");
  });

  test("a list that ends as a text is fine", () => {
    expect(codeOf('<p class={[a, b].join(" ")} style={text}>x</p>')).toBeUndefined();
  });
});
