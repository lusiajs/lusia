import type { ErrorCode } from "../codes.ts";

/** The errors of lusiajs/test. Not in the runtime codes, since those ship in every app. */
export const TEST_CODES = {
  L2097: {
    message: 'No element matches "$selector"',
    hint: 'Check the selector, such as "button.save". The search covers the page, then the body, so content of a <PORTAL target="body"> is found.',
  },
  L2098: {
    message: "page.type() cannot fill $kind",
    hint: "Use page.click() on a checkbox or a radio. page.type() fills a text input, a number input, a textarea or a select.",
  },
  L2099: {
    message: 'The select has no option with the value "$value"',
    hint: "Pass the value attribute of one of its <option> tags.",
  },
  L2100: {
    message: "settle() gave up after $ms ms, but a lazy component is still loading",
    hint: "Check the component's import path, and that its file builds. A load that never ends blocks settle().",
  },
} as const satisfies Record<string, ErrorCode>;
