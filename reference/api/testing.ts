import type { ApiEntry } from "./types.ts";

export const testingEntries: ApiEntry[] = [
  {
    id: "test-setup",
    name: "lusiajs/test/setup",
    kind: "value",
    group: "testing",
    signature: 'preload = ["lusiajs/test/setup"]',
    summary: "A bun test preload. It lets bun test load .lusia files and render them in the DOM.",
    bullets: [
      "Add it under [test] in bunfig.toml. Bun then runs it before every test file.",
      "It registers happy-dom as the DOM, and the Lusia Bun plugin, so a test can import a .lusia file.",
      "It removes every page that render() opened after each test, in every test file.",
      "Without it, render() fails: there is no DOM and no .lusia loader.",
    ],
    example: `// bunfig.toml\n// [test]\n// preload = ["lusiajs/test/setup"]`,
    examples: [
      {
        title: "A test file",
        code: `import { expect, test } from "bun:test";\nimport { render } from "lusiajs/test";\nimport Counter from "./Counter.lusia";\n\ntest("adds one on click", async () => {\n  const page = await render(Counter, { start: 1 });\n  await page.click("button");\n  expect(page.text()).toBe("Count 2 Add");\n});`,
      },
    ],
  },
  {
    id: "test-render",
    name: "render()",
    kind: "function",
    group: "testing",
    signature: "render(component: Component, props?: Record<string, unknown>): Promise<Page>",
    summary: "Mounts a component for a test and waits until it has settled.",
    bullets: [
      "Attaches the component to a new div at the end of document.body.",
      "A prop is a plain value, a function such as onRemove, or a variable that the test updates later.",
      "Waits for the lazy components it starts before it returns, so use={fn} functions and lazy components are ready.",
      "The page is removed after the test. A test does not need to clean up.",
    ],
    example: `import { render } from "lusiajs/test";\nimport Counter from "./Counter.lusia";\n\nconst page = await render(Counter, { start: 5 });\nconsole.log(page.text());`,
    parameters: [
      { name: "component", summary: "A .lusia component, imported in the test file." },
      { name: "props", summary: "Optional. The props, as plain values or variables." },
    ],
  },
  {
    id: "test-page",
    name: "Page",
    kind: "type",
    group: "testing",
    signature: "interface Page",
    summary: "The page that render() returns. It reads and changes the component in the DOM.",
    bullets: [
      'Selectors look inside the page first, then in document.body. So content of a <PORTAL target="body"> is found.',
      "A page does not find the elements of another page that is still open.",
      "find() throws when nothing matches. findAll() returns an empty array.",
      "find<HTMLInputElement>(selector) types the result. The default type is Element.",
      "text() is the text of the page, with whitespace joined. Hidden elements count too.",
    ],
    table: [
      ["Member", "What it does"],
      ["root", "The div the component is attached to."],
      ["text()", "The text of the page, with runs of whitespace joined and trimmed."],
      ["find(selector)", "The first match. Throws when nothing matches."],
      ["findAll(selector)", "Every match, in document order."],
      ["click(target)", "Clicks a selector or an element, then settles."],
      [
        "type(target, value)",
        "Fills a text field, a textarea or a select, then settles. Use click() on a checkbox.",
      ],
      ["remove()", "Detaches the component and removes the div."],
    ],
    example: `import { render } from "lusiajs/test";\nimport Form from "./Form.lusia";\n\nconst page = await render(Form);\nawait page.type("input.name", "Ada");\nawait page.click(".agree");\nconsole.log(page.find(".name-out").textContent);\nawait page.remove();`,
  },
  {
    id: "test-settle",
    name: "settle()",
    kind: "function",
    group: "testing",
    signature: "settle(): Promise<void>",
    summary: "Waits until the lazy components that start after the call have finished loading.",
    bullets: [
      "render(), click() and type() already settle. Call settle() right after something else that updates the page, such as setting a variable.",
      "Waits for each lazy component that starts after the call, and for the lazy components that load inside it.",
      "Gives up after 3 seconds with an error when a load never ends.",
      "Does not wait for a load that started before the call. render(), click() and type() wait for the loads they start.",
    ],
    example: `import { settle } from "lusiajs/test";\nimport { showChart } from "./state.ts";\n\nshowChart.value = true;\nawait settle();\nconsole.log(page.text());`,
  },
];
