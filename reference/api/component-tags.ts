import type { ApiEntry } from "./types.ts";

export const componentTagEntries: ApiEntry[] = [
  {
    id: "on-attach",
    name: "onAttach()",
    kind: "function",
    group: "components",
    signature: "onAttach(hook: (root: ParentNode) => unknown): void",
    summary: "Runs code after the component is placed on the page.",
    bullets: [
      'Import it from "lusiajs" and call it at the top level of <script>.',
      "The hook receives root, the node the component was placed in.",
      "root can be a fragment, so use root.querySelector().",
      "Return a function from the hook to run it when the component is detached.",
      "Call it more than once to add more hooks. They run in call order.",
    ],
    example: `import { onAttach } from "lusiajs";\n\nonAttach((root) => {\n  const button = root.querySelector("button")!;\n  const add = () => console.log("clicked");\n  button.addEventListener("click", add);\n  return () => button.removeEventListener("click", add);\n});`,
    parameters: [
      {
        name: "hook",
        summary: "Runs after placement. Gets root, the node the component was placed in.",
      },
    ],
  },
  {
    id: "on-detach",
    name: "onDetach()",
    kind: "function",
    group: "components",
    signature: "onDetach(hook: (root: ParentNode) => unknown): void",
    summary: "Runs code when the component is detached from the page.",
    bullets: [
      'Import it from "lusiajs" and call it at the top level of <script>.',
      "The hook receives root, the node the component was placed in.",
      "Use it to clean up when the component leaves the page.",
    ],
    example: `import { onDetach } from "lusiajs";\n\nonDetach(() => console.log("gone"));`,
    parameters: [
      { name: "hook", summary: "Runs on detach. Gets root, the node the component was placed in." },
    ],
  },
  {
    id: "component-tag",
    name: "<Name />",
    kind: "markup",
    group: "components",
    signature: '<Name prop="text" prop={expr} flag />',
    summary: "Places an imported .lusia component in markup.",
    bullets: [
      "The tag name must match the import name exactly. Any name works, except an HTML or SVG tag name such as button or svg.",
      "A string attribute passes the string.",
      "A {expr} attribute passes the variable's value and updates it.",
      "A bare attribute passes true. bind-<prop>={variable} links the prop both ways.",
      "Markup between its tags is the children. The component places it with <CONTENT />.",
    ],
    example: `<script>\nimport Badge from "./badge.lusia";\n</script>\n\n<Badge label={mailLabel} tone="warn" />`,
  },
  {
    id: "recursive-components",
    name: "Recursive components",
    kind: "markup",
    group: "components",
    signature: "<Folder item={child} /> inside Folder.lusia",
    summary: "A component can import itself and place its own tag inside its markup.",
    bullets: [
      'Import the file in itself, with the same name as the tag: import Folder from "./Folder.lusia".',
      "The recursion stops when the data ends, or when an IF hides the tag.",
      "Give each EACH row a key from the data, such as a name or id. Keys must be unique among siblings.",
      "There is no depth limit. Add one with a prop and an IF, as the comments demo does.",
      "Each instance has its own state, so each folder keeps its own open flag.",
    ],
    example: `<script>\n  import { props, variable } from "lusiajs";\n  import Folder from "./Folder.lusia";\n\n  const { item } = props(class {\n    item = { name: "" };\n  });\n  const open = variable(true);\n  const children = variable.compute(() => item.children ?? []);\n\n  function toggle() {\n    open.value = !open.value;\n  }\n</script>\n\n<li>\n  <IF {item.children}>\n    <button onclick={toggle}>{item.name}</button>\n    <IF {open}>\n      <ul>\n        <EACH {children} as={child} key={child.name}>\n          <Folder item={child} />\n        </EACH>\n      </ul>\n    </IF>\n  <ELSE>\n    <span>{item.name}</span>\n  </IF>\n</li>`,
  },
  {
    id: "content",
    name: "<CONTENT />",
    kind: "markup",
    group: "components",
    signature: "<CONTENT />",
    summary: "Places the children a parent gave this component.",
    bullets: [
      "Write it in a component's markup. The children come from the parent's tags: <Card>...</Card>.",
      "The children use the parent's variables, events and scoped styles.",
      "With no children, CONTENT renders nothing.",
      'A component has one plain CONTENT, and it must self-close. For more places, give each an id: <CONTENT id="header" />. The parent fills it with <CONTENT_AT id="header">.',
    ],
    example: `<!-- Card.lusia -->\n<section>\n  <CONTENT />\n</section>\n\n<!-- Parent.lusia -->\n<Card>\n  <p>{count} clicks</p>\n</Card>`,
  },
  {
    id: "loading",
    name: "<LOADING>",
    kind: "markup",
    group: "components",
    signature: "<LOADING> ... </LOADING>",
    summary:
      "Shows in a component's place while its code loads, and on the server for ssr={false}.",
    bullets: [
      "Write it at the top level of the file. It is optional.",
      "Use plain elements and text only. {expr}, events and components are not allowed.",
      "The scoped <style> rules for its elements apply to it.",
      "Without it, the place is blank while the component loads.",
      "Inside an <img>, LOADING means something else: it shows until the image has loaded. See <img> loading.",
    ],
    example: `<LOADING>\n  <p class="loading">Loading chart...</p>\n</LOADING>\n\n<section>...</section>`,
  },
  {
    id: "options",
    name: "<OPTIONS />",
    kind: "markup",
    group: "components",
    signature: "<OPTIONS lazy={false} ssr={false} embed />",
    summary: "Sets build options for the component in this file: lazy, ssr and embed.",
    bullets: [
      "Write it at the top level of the file, once. It takes no children.",
      "Each option takes {true}, {false}, or its bare name, which means {true}. A variable does not work, because the build reads options without running code.",
      "Put every option in this one tag, such as <OPTIONS lazy={false} ssr={false} />.",
    ],
    example: `<OPTIONS ssr={false} />\n\n<LOADING>\n  <p>Loading editor...</p>\n</LOADING>\n\n<textarea rows="6"></textarea>`,
    members: [
      {
        name: "lazy",
        summary:
          "lazy={false} keeps the component in the file that imports it, so it is never split out. It wins over lazy.mode in lusia.config.",
      },
      {
        name: "ssr",
        summary:
          "ssr={false} leaves the component out of pages built on the server. Its LOADING shows there instead, and the browser renders the component after the page loads. Use it for parts that need the browser, such as an editor.",
      },
      {
        name: "embed",
        summary:
          "embed writes the component into index.html, so it shows before the JavaScript loads. Use it for a loader or a start screen. Only one component in the app can have it, and no other file has to import it. Its events and variables do not run, and it goes away when the app appears. Pages built on the server already show before the JavaScript, so it does nothing there. lusia dev does not show it.",
      },
    ],
  },
  {
    id: "head",
    name: "<head>",
    kind: "markup",
    group: "components",
    signature: "<head> ... </head>",
    summary: "Sets the page title and meta tags while this component is attached.",
    bullets: [
      "Write it at the top level of the file. It is optional.",
      "A title or meta tag replaces the one in the page with the same name or property, and puts it back when the component is detached.",
      "Other tags are added to the page head, and removed when the component is detached.",
      "{expr} works, so the title can follow a variable.",
    ],
    example: `<head>\n  <title>{title}</title>\n  <meta name="description" content="A short page summary." />\n</head>\n\n<main>...</main>`,
  },
];
