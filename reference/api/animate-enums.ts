import type { ApiEntry } from "./types.ts";

export const animateEnumEntries: ApiEntry[] = [
  {
    id: "midway",
    name: "MIDWAY",
    kind: "value",
    group: "motion",
    signature:
      "const MIDWAY: { readonly SWITCH: MidwayMode; readonly SWITCH_SMOOTH: MidwayMode; readonly SWITCH_STOP: MidwayMode; readonly WAIT: MidwayMode; readonly RESTART: MidwayMode; readonly JUMP_TO_END: MidwayMode; readonly KEEP_CURRENT: MidwayMode }",
    summary:
      "What happens when a new play is asked for while one is still running. ON.MOVE and ON.RESIZE glides ignore it: they always keep their speed.",
    bullets: [
      "Set it in an object: midway: { mode: MIDWAY.WAIT }. A bare MIDWAY member is an error.",
      "mode, duration (in ms, default 200) and ease are all optional. duration and ease shape a switch.",
      "SWITCH (default) changes at once from the current progress. SWITCH_SMOOTH keeps the current speed. SWITCH_STOP slows to rest first.",
      "WAIT lets the running play end, then runs only the newest request. RESTART starts the new play from its beginning. JUMP_TO_END jumps the running play to its end first. KEEP_CURRENT drops requests while a play runs.",
      "mode can also be a function (from, to, t, speed) => progress, for a custom change.",
    ],
    example: `import { ON, MIDWAY } from "lusiajs";\n\n<div animate={{ play: grow, on: ON.HOVER, midway: { mode: MIDWAY.WAIT } }}>...</div>`,
    examples: [
      {
        title: "Own switch curve",
        code: `import { ON } from "lusiajs";\n\n<div animate={{\n  play: grow,\n  on: ON.HOVER,\n  midway: { mode: (from, to, t) => (t < 100 ? from : to), duration: 100 },\n}}>...</div>`,
      },
    ],
    options: [
      {
        name: "mode",
        type: "MidwayMode | TurnFn",
        default: "MIDWAY.SWITCH",
        summary:
          "What happens to a play that is running when a new one is asked for. A function gives its own progress.",
      },
      {
        name: "duration",
        type: "number",
        default: "200",
        summary: "Ms the switch takes. Shapes a switch that is not instant.",
      },
      {
        name: "ease",
        type: "[EaseStyle, Ease] | [EaseStyle] | [Ease]",
        default: "[EASE.STYLE.CUBIC, EASE.INOUT]",
        summary: "The easing of the switch.",
      },
    ],
    members: [
      {
        name: "SWITCH",
        default: true,
        summary: "Switch at once from the current progress.",
      },
      {
        name: "SWITCH_SMOOTH",
        summary: "Keeps the current speed and bends into the new direction.",
      },
      {
        name: "SWITCH_STOP",
        summary: "Slows to rest over half of duration, then starts the new play.",
      },
      {
        name: "WAIT",
        summary: "Let the running play end, then run the newest request.",
      },
      {
        name: "RESTART",
        summary: "Start the new play from its own beginning.",
      },
      {
        name: "JUMP_TO_END",
        summary: "Jump the running play to its end, then run the new one.",
      },
      { name: "KEEP_CURRENT", summary: "Drop requests while a play runs." },
    ],
  },
  {
    id: "edge",
    name: "EDGE",
    kind: "value",
    group: "motion",
    signature: "const EDGE: { readonly TOP: 0; readonly CENTER: 0.5; readonly BOTTOM: 1 }",
    summary: "A point on an element or the screen, for start and end in ON.SCROLL.",
    bullets: [
      "Each value is a fraction of the height: 0 is the top, 1 the bottom. A plain number from 0 to 1 works too.",
      "start and end are pairs: [element edge, screen edge]. The first point is on the element, the second on the screen.",
      "Default: start [EDGE.TOP, EDGE.BOTTOM], end [EDGE.BOTTOM, EDGE.TOP].",
    ],
    example: `<div animate={{ play: fadeOut, on: ON.SCROLL, options: { start: [EDGE.TOP, EDGE.CENTER], end: [EDGE.BOTTOM, EDGE.TOP] } }}>...</div>`,
    options: [
      {
        name: "start",
        type: "[EDGE, EDGE]",
        default: "[EDGE.TOP, EDGE.BOTTOM]",
        summary: "Where ON.SCROLL starts: [element edge, screen edge].",
      },
      {
        name: "end",
        type: "[EDGE, EDGE]",
        default: "[EDGE.BOTTOM, EDGE.TOP]",
        summary: "Where ON.SCROLL ends: [element edge, screen edge].",
      },
    ],
    members: [
      { name: "TOP", summary: "The top edge, 0." },
      { name: "CENTER", summary: "The middle, 0.5." },
      { name: "BOTTOM", summary: "The bottom edge, 1." },
    ],
  },
  {
    id: "hover-area",
    name: "HOVER_AREA",
    kind: "value",
    group: "motion",
    signature: "const HOVER_AREA: { readonly FINAL: HoverArea; readonly ELEMENT: HoverArea }",
    summary: "Where a hover is checked.",
    bullets: [
      "Use it as options: { area: HOVER_AREA.ELEMENT } in ON.HOVER. The default is FINAL.",
      "FINAL reads the element's resting box. The pointer must be over that box to hover.",
      "ELEMENT reads the box as it is drawn now, so a transform moves the hover area with it.",
    ],
    example: `import { ON, HOVER_AREA, PRESET } from "lusiajs";\n\n<div animate={{ play: PRESET.ZOOM_IN, on: ON.HOVER, options: { area: HOVER_AREA.ELEMENT } }}>...</div>`,
    options: [
      {
        name: "area",
        type: "HoverArea",
        default: "HOVER_AREA.FINAL",
        summary:
          "Where the hover is checked. FINAL reads the resting box, ELEMENT the box as drawn now.",
      },
    ],
    members: [
      {
        name: "FINAL",
        default: true,
        summary: "The resting box, the box with no transform.",
      },
      {
        name: "ELEMENT",
        summary: "The box the element is drawn in right now.",
      },
    ],
  },
];
