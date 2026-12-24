import { describe, expect, test } from "bun:test";
import { api } from "#reference/api.ts";
import { EASE } from "#runtime/animate/modes/modes.ts";
import { HOVER_AREA } from "#runtime/animate/modes/hover-modes.ts";
import { MIDWAY } from "#runtime/animate/modes/midway-modes.ts";
import { ON } from "#runtime/animate/modes/trigger.ts";
import { EDGE } from "#runtime/animate/modes/edge.ts";
import { hoverDefault } from "#runtime/animate/options/hover-options.ts";
import { midwayDefault } from "#runtime/animate/options/midway-options.ts";
import { readSpace } from "#runtime/animate/options/space-options.ts";
import { readViewOptions } from "#runtime/animate/options/view-options.ts";
import { DEFAULT_END, DEFAULT_START } from "#runtime/animate/scroll/scroll-touch.ts";

const optionDefault = (id: string, name: string) =>
  api.find((entry) => entry.id === id)?.options?.find((option) => option.name === name)?.default;

describe("documented option defaults match the runtime", () => {
  test("midway defaults", () => {
    const midway = midwayDefault();
    expect(midway.mode).toBe(MIDWAY.SWITCH);
    expect(midway.duration).toBe(200);
    expect(midway.easeStyle).toBe(EASE.STYLE.CUBIC);
    expect(midway.ease).toBe(EASE.INOUT);
    expect(optionDefault("midway", "mode")).toBe("MIDWAY.SWITCH");
    expect(optionDefault("midway", "duration")).toBe("200");
  });

  test("view defaults", () => {
    const { view, reverse } = readViewOptions({});
    expect(view.amount).toBe(0.15);
    expect(view.rootMargin).toBe("0px");
    expect(reverse).toBe(false);
    expect(optionDefault("animate-options", "amount")).toBe("0.15");
    expect(optionDefault("animate-options", "reverse")).toBe("false");
  });

  test("hover defaults", () => {
    const hover = hoverDefault();
    expect(hover.area).toBe(HOVER_AREA.FINAL);
    expect(hover.inDelay).toBe(0);
    expect(hover.outDelay).toBe(0);
    expect(optionDefault("hover-area", "area")).toBe("HOVER_AREA.FINAL");
  });

  test("scroll edge defaults", () => {
    expect(DEFAULT_START).toEqual([EDGE.TOP, EDGE.BOTTOM]);
    expect(DEFAULT_END).toEqual([EDGE.BOTTOM, EDGE.TOP]);
    expect(optionDefault("edge", "start")).toBe("[EDGE.TOP, EDGE.BOTTOM]");
    expect(optionDefault("edge", "end")).toBe("[EDGE.BOTTOM, EDGE.TOP]");
  });

  test("animateSpace defaults to false for attach and detach", () => {
    expect(readSpace({}, ON.ATTACH).animateSpace).toBe(false);
    expect(readSpace({}, ON.DETACH).animateSpace).toBe(false);
    expect(optionDefault("animate-space", "animateSpace")).toBe("false");
  });
});
