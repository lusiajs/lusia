import { describe, expect, test } from "bun:test";
import { variable } from "lusiajs";

const start = () => ({
  name: "Ada",
  address: { city: "London", tags: ["a", "b"] },
  friends: [{ name: "Grace" }, { name: "Alan" }],
});

describe("update()", () => {
  test("edits a deep field, keeps the old value and shares what was not edited", () => {
    const user = variable(start());
    const before = user.value;
    const seen: unknown[] = [];
    user.onUpdate((now, old) => seen.push([now.address.city, old?.address.city]), {
      onInit: false,
    });
    user.update((one) => {
      one.address.city = "Paris";
      one.friends[1]!.name = "Alan T.";
    });
    expect(user.value).toEqual({
      name: "Ada",
      address: { city: "Paris", tags: ["a", "b"] },
      friends: [{ name: "Grace" }, { name: "Alan T." }],
    });
    expect(before).toEqual(start());
    expect(user.value.address.tags).toBe(before.address.tags);
    expect(user.value.friends[0]).toBe(before.friends[0]!);
    expect(user.value.friends[1]).not.toBe(before.friends[1]!);
    expect(seen).toEqual([["Paris", "London"]]);
  });

  test("list methods work, and moved rows stay the same objects", () => {
    const rows = variable([{ id: 3 }, { id: 1 }, { id: 2 }]);
    const [three, one, two] = rows.value;
    rows.update((list) => {
      list.sort((a, b) => a.id - b.id);
      list.push({ id: 4 });
      list.splice(1, 1);
    });
    expect(rows.value).toEqual([{ id: 1 }, { id: 3 }, { id: 4 }]);
    expect(rows.value[0]).toBe(one!);
    expect(rows.value[1]).toBe(three!);
    rows.update((list) => {
      list.push(two!);
      list[2]!.id = 5;
      delete (list[0] as Partial<{ id: number }>).id;
    });
    expect(rows.value).toEqual([{}, { id: 3 }, { id: 5 }, { id: 2 }] as never);
    expect(one).toEqual({ id: 1 });
  });

  test("a filtered list and an object moved into a new one hold plain values", () => {
    const state = variable<Record<string, any>>({ items: [{ id: 1 }, { id: 2 }] });
    const second = state.value.items[1];
    state.update((one) => {
      one.items = one.items.filter((item: { id: number }) => item.id > 1);
      one.selected = { item: one.items[0] };
      one.items[0].isOn = true;
    });
    expect(state.value.selected.item).toEqual({ id: 2, isOn: true });
    expect(structuredClone(state.value)).toEqual(state.value);
    expect(second).toEqual({ id: 2 });
  });

  test("no edit, or an edit with the same value, does not run watchers", () => {
    const user = variable(start());
    let runs = 0;
    user.onUpdate(() => runs++, { onInit: false });
    user.update((one) => {
      one.name = "Ada";
      void one.address.tags[0];
    });
    expect(runs).toBe(0);
  });

  test("numbers, Map and Set", () => {
    const count = variable(1);
    count.update((now) => now + 1);
    expect(count.value).toBe(2);

    const picked = variable(new Set(["a"]));
    const old = picked.value;
    picked.update((set) => set.add("b"));
    expect([...picked.value]).toEqual(["a", "b"]);
    expect(old.size).toBe(1);

    const nested = variable({ scores: new Map([["a", 1]]) });
    const scores = nested.value.scores;
    nested.update((one) => one.scores.set("b", 2));
    expect([nested.value.scores.size, scores.size]).toEqual([2, 1]);
  });

  test("a class instance needs a next value, and a late edit is an error", async () => {
    const day = variable(new Date(0));
    expect(() => day.update((date) => void date.setFullYear(2000))).toThrow("got no next value");
    const user = variable(start());
    let late!: ReturnType<typeof start>;
    user.update((one) => {
      late = one;
    });
    expect(() => (late.name = "x")).toThrow("update() has already finished");
  });

  test("an error inside leaves the value as it was", () => {
    const user = variable(start());
    const before = user.value;
    expect(() =>
      user.update((one) => {
        one.name = "x";
        throw new Error("no");
      }),
    ).toThrow("no");
    expect(user.value).toBe(before);
    expect(before.name).toBe("Ada");
  });
});
