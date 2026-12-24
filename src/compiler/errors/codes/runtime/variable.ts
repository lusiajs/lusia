import type { ErrorCode } from "../../codes.ts";

export const RUNTIME_VARIABLE_CODES = {
  L2053: {
    message: "a computed variable cannot be set",
    hint: "Set the variables it reads, or use variable(...) for a value you can set.",
  },
  L2101: {
    message: "update() has already finished",
    hint: "The value can be edited only inside the function, before it returns. With async work, wait first, then call update().",
  },
  L2102: {
    message: "update() got no next value",
    hint: "Only plain objects, lists, Map and Set can be edited in place. For this value, return the next one.",
  },
} as const satisfies Record<string, ErrorCode>;
