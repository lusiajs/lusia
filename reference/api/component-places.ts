import type { ApiEntry } from "./types.ts";

export const componentPlaceEntries: ApiEntry[] = [
  {
    id: "content-part",
    name: "<CONTENT_PART>",
    kind: "markup",
    group: "components",
    signature: '<CONTENT_PART id="header"> ... </CONTENT_PART>',
    summary: "Gives children to one named place in a component, such as a header or footer.",
    bullets: [
      'The component marks the place with <CONTENT id="header" />. The parent fills it with <CONTENT_PART id="header">.',
      "Everything outside a CONTENT_PART goes to the plain <CONTENT />.",
      "Write it directly inside the component's tags. An IF or EACH can go inside it, not around it.",
      "The id only matches the two. It is plain text, it is not added to the page, and each id is used once.",
      "The children use the parent's variables, events and scoped styles. A place that gets nothing stays empty.",
    ],
    example: `<script>\n  import { variable } from "lusiajs";\n  import Card from "./Card.lusia";\n\n  const open = variable(true);\n\n  function close() {\n    open.value = false;\n  }\n</script>\n\n<IF {open}>\n  <Card>\n    <CONTENT_PART id="header">\n      <h2>Hi</h2>\n      <button onclick={close}>Close</button>\n    </CONTENT_PART>\n    <p>Body</p>\n  </Card>\n</IF>`,
    examples: [
      {
        title: "Card.lusia",
        code: `<section>\n  <header>\n    <CONTENT id="header" />\n  </header>\n  <CONTENT />\n</section>`,
      },
    ],
  },
  {
    id: "component-choice",
    name: "<COMPONENT>",
    kind: "markup",
    group: "components",
    signature: '<COMPONENT {current} prop="text" />',
    summary: "Shows a component that is chosen while the app runs, such as the open tab.",
    bullets: [
      "The first {expression} is the component. The rest of the tag works like any component tag: props, bind-<prop> and children.",
      "When the value updates, the old component is removed and the new one is created, so its variables start again.",
      "null or false shows nothing.",
      "For two or three fixed choices, <IF> and <ELSEIF> are easier to read.",
    ],
    example: `<script>\n  import { variable } from "lusiajs";\n  import Home from "./Home.lusia";\n  import About from "./About.lusia";\n\n  const current = variable(Home);\n\n  function showHome() {\n    current.value = Home;\n  }\n\n  function showAbout() {\n    current.value = About;\n  }\n</script>\n\n<button onclick={showHome}>Home</button>\n<button onclick={showAbout}>About</button>\n<COMPONENT {current} title="Hi" />`,
  },
  {
    id: "spread",
    name: "{...object}",
    kind: "markup",
    group: "components",
    signature: "<Button {...options} />",
    summary: "Passes every key of an object as a prop or an attribute.",
    bullets: [
      "On a component each key is a prop. On an element each key is an attribute, and a function with an on name, such as onclick, is a listener.",
      "The last one written wins, as in JavaScript. Put defaults before it, and fixed values after it.",
      "The object can be a variable. New values update, and a key that is gone removes its attribute.",
      "animate, use and bind-* cannot come from the object. Write them on the tag.",
    ],
    example: `<script>\n  import { variable } from "lusiajs";\n\n  const options = variable({ title: "Save the file", disabled: true });\n\n  function unlock() {\n    options.value = { title: "Save the file" };\n  }\n</script>\n\n<button type="button" {...options}>Save</button>\n<button onclick={unlock}>Unlock</button>`,
  },
  {
    id: "child-to-parent",
    name: "Child tells parent",
    kind: "markup",
    group: "components",
    signature: "<Row onRemove={remove} />",
    summary: "A parent passes a function as a prop, and the child calls it.",
    bullets: [
      "There is no special syntax. A function is a normal prop.",
      "Start the name with on, such as onRemove, so it reads like an event.",
      "The child can pass a value: onRemove(name). Give the prop an empty function as its default, so the child works without a parent.",
      "To share one value both ways, use bind-<prop>={variable} instead.",
    ],
    example: `<script>\n  import { props } from "lusiajs";\n\n  const { name, onRemove } = props(class {\n    name = "";\n    onRemove = (name: string) => {};\n  });\n</script>\n\n<li>\n  {name}\n  <button onclick={() => onRemove(name)}>Remove</button>\n</li>`,
    examples: [
      {
        title: "The parent",
        code: `<script>\n  import { variable } from "lusiajs";\n  import Row from "./Row.lusia";\n\n  const names = variable(["Ada", "Grace"]);\n\n  function remove(name: string) {\n    names.value = names.value.filter((other) => other !== name);\n  }\n</script>\n\n<ul>\n  <EACH {names} as={name}>\n    <Row name={name} onRemove={remove} />\n  </EACH>\n</ul>`,
      },
    ],
  },
  {
    id: "portal",
    name: "<PORTAL>",
    kind: "markup",
    group: "components",
    signature: '<PORTAL target="body"> ... </PORTAL>',
    summary: "Keeps the code here, but shows its content in another place on the page.",
    bullets: [
      "Use it for popups, tooltips and toasts. Inside a box with overflow: hidden they are cut off. In body they are not.",
      'target is a CSS selector: "body", "#popups" for an id, or ".layer" for the first element with that class. It can also be an element from bind-element.',
      "Variables, events, styles and animations work as if the content were still here. It leaves together with this component.",
      "Clicks inside it go up through the target's parents, not through the elements around the PORTAL.",
      "If no element matches, you get an error. A page made on the server leaves the content out until the page starts.",
    ],
    example: `<script>\n  import { variable } from "lusiajs";\n\n  const open = variable(false);\n\n  function toggle() {\n    open.value = !open.value;\n  }\n</script>\n\n<button onclick={toggle}>Show popup</button>\n\n<IF {open}>\n  <PORTAL target="body">\n    <div class="popup">\n      Saved!\n      <button onclick={toggle}>Close</button>\n    </div>\n  </PORTAL>\n</IF>\n\n<style scoped>\n  .popup {\n    position: fixed;\n    right: 16px;\n    bottom: 16px;\n  }\n</style>`,
  },
  {
    id: "use",
    name: "use",
    kind: "markup",
    group: "components",
    signature: "use={fn} or use={[fn, other]}",
    summary: "Adds behavior to an element with a function you can use again on other elements.",
    bullets: [
      "The function gets the element once it is on the page. There you can focus it, measure it, or add a listener.",
      "Return a function to clean up. It runs when the element is removed, like onAttach.",
      "Pass a list to use more than one. They run in the order you write them. false and null are skipped: use={[ripple, big && glow]}.",
      'To give it a setting, write a function that returns the function: use={tooltip("Save")}.',
      "use adds behavior to an element. If you also need markup, make a component. use works on elements only, and it does not run on the server.",
    ],
    example: `<script>\n  function focusNow(element: HTMLElement) {\n    element.focus();\n  }\n</script>\n\n<input use={focusNow} placeholder="Ready to type">`,
    examples: [
      {
        title: "Clean up when the element is removed",
        code: `<script>\n  function logSize(element: Element) {\n    const observer = new ResizeObserver(() => console.log(element.clientWidth));\n    observer.observe(element);\n    return () => observer.disconnect();\n  }\n</script>\n\n<textarea use={logSize}></textarea>`,
      },
      {
        title: "A setting, and more than one function",
        code: `<script>\n  function tooltip(text: string) {\n    return (element: HTMLElement) => {\n      element.title = text;\n    };\n  }\n\n  function selectAll(element: HTMLInputElement) {\n    element.select();\n  }\n</script>\n\n<input value="Copy me" use={[tooltip("Press Ctrl+C"), selectAll]}>`,
      },
    ],
  },
];
