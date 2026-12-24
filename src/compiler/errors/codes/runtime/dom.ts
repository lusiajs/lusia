import type { ErrorCode } from "../../codes.ts";

export const RUNTIME_DOM_CODES = {
  L2041: {
    message: "EACH keys must be unique, but $key appears twice",
    hint: "Give each row a key that no other row has.",
  },
  L2042: {
    message: "FOR needs a step that is not 0",
    hint: "Use a step such as 1, or -1 to count down.",
  },
  L2043: {
    message: "$attr needs a writable variable",
    hint: "Bind to a variable made with variable(), not to a computed value.",
  },
  L2092: {
    message: "<COMPONENT> got a $value, not a component",
    hint: "Give it an imported .lusia component, or null to show nothing.",
  },
  L2093: {
    message: "<PORTAL> found no element for $target",
    hint: 'Check the target. It is a CSS selector, such as "body", "#popups" or ".layer".',
  },
  L2094: {
    message: "use got a $value, not a function",
    hint: "Pass the function itself: use={focusNow}, not use={focusNow()}. A call works only when it returns a function.",
  },
  L2095: {
    message: '"$name" cannot come from {...object}',
    hint: "Write $name={...} on the tag itself.",
  },
  L2096: {
    message: "<PORTAL> target got a $value",
    hint: 'Use a CSS selector, such as "body", or an element from bind-element.',
  },
} as const satisfies Record<string, ErrorCode>;
