import { afterAll, afterEach, describe, expect, test } from "bun:test";
import { mountSource, removeMounted, removeSources } from "../hot/mount-source.ts";

afterEach(removeMounted);
afterAll(removeSources);

describe("class objects and lists", () => {
  test("a key is on while its value is true, and variables update it", async () => {
    const { el } = await mountSource(
      `const on = variable(true); const size = variable("big");`,
      `<p class={{ active: on, "two words": !on.value }}>x</p>
<b class="card {{ active: on }} {size}">x</b>
<i class={["row", size, on.value && "saved", { last: on }, null]}>x</i>
<button onclick={() => on.value = false}>x</button>`,
    );
    const classes = () => ["p", "b", "i"].map((tag) => el.querySelector(tag)!.className);
    expect(classes()).toEqual(["active", "card active big", "row big saved last"]);
    el.querySelector("button")!.click();
    expect(classes()).toEqual(["two words", "card  big", "row big"]);
  });

  test("works with scoped styles, props and {...object}", async () => {
    const { el } = await mountSource(
      `const { open } = props(class { open = true; });\nconst rest = { class: ["a", { b: true }], style: { color: "red" } };`,
      `<p class={{ open }}>x</p><b {...rest}>x</b>\n<style scoped>p, b { color: red; }</style>`,
    );
    const [p, b] = [el.querySelector("p")!, el.querySelector("b")!];
    expect(p.classList.contains("open")).toBe(true);
    expect(p.classList).toHaveLength(2);
    expect([b.classList.contains("a"), b.classList.contains("b"), b.classList.length]).toEqual([
      true,
      true,
      3,
    ]);
    expect(b.style.color).toBe("red");
  });
});

describe("style objects", () => {
  test("set only their own properties, and remove the ones that are gone", async () => {
    const { el } = await mountSource(
      `const look = variable({ backgroundColor: "red", "--gap": 4, opacity: null });
const color = variable("blue");`,
      `<p style={look}>x</p><b style={{ color, "font-size": "12px" }}>x</b>
<button onclick={() => { look.value = { opacity: 0.5 }; color.value = "green"; }}>x</button>`,
    );
    const p = el.querySelector("p")!;
    const b = el.querySelector("b")!;
    p.style.setProperty("transform", "none");
    expect(p.style.backgroundColor).toBe("red");
    expect(p.style.getPropertyValue("--gap")).toBe("4");
    expect([b.style.color, b.style.fontSize]).toEqual(["blue", "12px"]);
    el.querySelector("button")!.click();
    expect(p.style.backgroundColor).toBe("");
    expect([p.style.opacity, p.style.transform, b.style.color]).toEqual(["0.5", "none", "green"]);
  });

  test("a text still sets the whole attribute, and can swap with an object", async () => {
    const { el } = await mountSource(
      `const look = variable("color: red");`,
      `<p style={look}>x</p><button onclick={() => look.value = { opacity: 1 }}>x</button><i onclick={() => look.value = null}></i>`,
    );
    const p = el.querySelector("p")!;
    expect(p.style.color).toBe("red");
    el.querySelector("button")!.click();
    expect([p.style.color, p.style.opacity]).toEqual(["", "1"]);
    el.querySelector("i")!.click();
    expect(p.style.opacity).toBe("");
  });
});
