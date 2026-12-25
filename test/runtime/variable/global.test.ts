import { describe, expect, test } from "bun:test";
import { controller, variable } from "lusiajs";

describe("variable.setGlobal and variable.getGlobal", () => {
  test("a name that was not set is undefined", () => {
    expect(variable.getGlobal("global-missing")).toBeUndefined();
  });

  test("gives the value that was set, whatever it is", () => {
    const flash = controller();
    variable.setGlobal("global-flash", flash);
    expect(variable.getGlobal<typeof flash>("global-flash")).toBe(flash);
  });

  test("a tracked read updates when the name is set, also for the first time", () => {
    const seen: unknown[] = [];
    const stop = variable.autoRun(() => void seen.push(variable.getGlobal("global-user")));
    variable.setGlobal("global-user", "Ada");
    variable.setGlobal("global-user", "Ada");
    variable.setGlobal("global-user", "Grace");
    stop();
    variable.setGlobal("global-user", "Edsger");
    expect(seen).toEqual([undefined, "Ada", "Grace"]);
  });

  test("a variable can be shared", () => {
    const count = variable(1);
    variable.setGlobal("global-count", count);
    variable.getGlobal<typeof count>("global-count")!.value++;
    expect(count.value).toBe(2);
  });
});
