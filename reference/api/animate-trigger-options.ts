import type { ApiEntry } from "./types.ts";

export const animateTriggerOptionEntries: ApiEntry[] = [
  {
    id: "animate-options",
    name: "options",
    kind: "type",
    group: "motion",
    signature:
      "options?: { margin?: number | string | { top?, right?, bottom?, left? }; amount?: number; reverse?: boolean } | { area?: HoverArea; inDelay?: number; outDelay?: number; out?: Keyframes; outDuration?: number } | { start?: [number, number]; end?: [number, number]; follow?: Variable<Element | null>; part?: [number, number] } | { animateSpace?: boolean }",
    summary: "Options for the trigger an item uses. Each trigger accepts its own keys.",
    bullets: [
      'VIEW: margin (a number of px, a CSS length such as "10%", or one value per side: { top, right, bottom, left }; a missing side is 0; positive is inside the screen edge, negative outside. Units such as rem are turned into px when watching starts, so a later font or window size change does not update them), amount (share that must be visible, 0 to 1, default 0.15; an element bigger than the screen counts against the screen), reverse.',
      "HOVER: area (HOVER_AREA.FINAL, the default, checks the resting box; HOVER_AREA.ELEMENT checks the box as it is drawn now), inDelay and outDelay (ms to wait after enter or leave), out (keyframes for leaving) and outDuration (ms, default the item duration).",
      "SCROLL: start and end (each a pair [element edge, screen edge], default [EDGE.TOP, EDGE.BOTTOM] and [EDGE.BOTTOM, EDGE.TOP]) on the item's own box. follow: a variable of the element whose box is measured. Alone it is pinned to the screen; with start and end it runs from those points. part: [from, to] plays only that slice, without start and end.",
      "DETACH and ATTACH: animateSpace, default false. See animateSpace.",
      "Any other trigger that sets options is an error.",
    ],
    example: `<div animate={{\n  play: fadeUp,\n  on: ON.VIEW,\n  options: { margin: "10%", amount: 0.5, reverse: true },\n}}>...</div>`,
    examples: [
      {
        title: "Scroll through part of a section",
        code: `<div animate={{ play: fadeOut, on: ON.SCROLL, options: { part: [0, 0.5] } }}>...</div>`,
      },
      {
        title: "Skip the space under a sticky header",
        code: `<div animate={{ play: fadeUp, on: ON.VIEW, options: { margin: { top: "4rem" } } }}>...</div>`,
      },
    ],
    options: [
      {
        name: "margin",
        type: "number | string | { top?, right?, bottom?, left? }",
        default: "0px",
        summary:
          'VIEW. Margin around the screen for the check: px, a CSS length such as "10%", or sides such as { top: "4rem" }. Units are turned into px when watching starts.',
      },
      {
        name: "amount",
        type: "number",
        default: "0.15",
        summary: "VIEW. Share of the element that must be visible, from 0 to 1.",
      },
      {
        name: "reverse",
        type: "boolean",
        default: "false",
        summary: "VIEW. Replays the play each time the element enters the screen.",
      },
      {
        name: "area",
        type: "HoverArea",
        default: "HOVER_AREA.FINAL",
        summary: "HOVER. Where the hover is checked: the resting box or the box as drawn now.",
      },
      {
        name: "inDelay",
        type: "number",
        default: "0",
        summary: "HOVER. Ms to wait after the pointer enters.",
      },
      {
        name: "outDelay",
        type: "number",
        default: "0",
        summary: "HOVER. Ms to wait after the pointer leaves.",
      },
      {
        name: "out",
        type: "Keyframes",
        summary: "HOVER. Keyframes to play when the pointer leaves, in place of the play back.",
      },
      {
        name: "outDuration",
        type: "number",
        default: "the item duration",
        summary: "HOVER. Ms for the leave play.",
      },
      {
        name: "start",
        type: "[number, number]",
        default: "[EDGE.TOP, EDGE.BOTTOM]",
        summary: "SCROLL. Where the animation starts: [element edge, screen edge].",
      },
      {
        name: "end",
        type: "[number, number]",
        default: "[EDGE.BOTTOM, EDGE.TOP]",
        summary: "SCROLL. Where the animation ends: [element edge, screen edge].",
      },
      {
        name: "follow",
        type: "Variable<Element | null>",
        summary:
          "SCROLL. The element whose box is measured. Alone, the item is pinned to the screen.",
      },
      {
        name: "part",
        type: "[number, number]",
        default: "[0, 1]",
        summary:
          "SCROLL. The slice of the progress to play, from 0 to 1. Not used with start and end.",
      },
      {
        name: "animateSpace",
        type: "boolean",
        default: "false",
        summary:
          "ATTACH and DETACH. Slides the siblings into or out of the space the element takes.",
      },
    ],
  },
  {
    id: "animate-space",
    name: "animateSpace",
    kind: "type",
    group: "motion",
    signature: "options?: { animateSpace?: boolean }",
    summary: "Slides the siblings into the space an element takes or frees, instead of a jump.",
    bullets: [
      "Only ATTACH and DETACH accept it. On any other trigger it is an unknown key and throws error L2012.",
      "ATTACH: the siblings slide apart to open the space. DETACH: they slide closed to fill the space the element frees. false: they jump at once.",
      "Default false for both. The first one found wins: options.animateSpace on the item, then animate.attach.animateSpace or animate.detach.animateSpace in the config, then the library default false.",
      "The slide uses the same duration, delay and ease as the element's own animation. Several slides at once add up.",
      "It needs a layout box. An element with display: none has no space to slide.",
    ],
    example: `<li animate={{ play: fadeOut, on: ON.DETACH, options: { animateSpace: true } }}>...</li>`,
    options: [
      {
        name: "animateSpace",
        type: "boolean",
        default: "false",
        summary:
          "Slides the siblings into the space the element takes (ATTACH) or frees (DETACH). false: they jump.",
      },
    ],
  },
];
