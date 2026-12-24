import type { SizeFeature } from "../types.ts";

const BASE_MARKUP = `<p>Count {count}</p>
<button onclick={increment}>Add</button>`;

const BASE_BODY = `  const count = variable(0);

  function increment() {
    count.value++;
  }`;

export const MOTION_FEATURES: SizeFeature[] = [
  {
    name: "animate preset on ATTACH",
    source: `<script>
  import { ON, PRESET, variable } from "lusiajs";

${BASE_BODY}
</script>

${BASE_MARKUP}
<p animate={{ play: PRESET.FADE_IN, on: ON.ATTACH, duration: 400 }}>Hello</p>
`,
  },
  {
    name: "animate ON.SCROLL",
    source: `<script>
  import { EDGE, ON, PRESET, variable } from "lusiajs";

${BASE_BODY}
</script>

${BASE_MARKUP}
<div animate={{ play: PRESET.FADE_OUT, on: ON.SCROLL, options: { start: [EDGE.TOP, EDGE.CENTER], end: [EDGE.BOTTOM, EDGE.TOP] } }}>Scrolled</div>
`,
  },
  {
    name: "animate ON.MOVE in EACH",
    source: `<script>
  import { ON, variable } from "lusiajs";

${BASE_BODY}

  const items = variable([
    { id: 1, title: "One" },
    { id: 2, title: "Two" },
  ]);

  function reverse() {
    items.value = [...items.value].reverse();
  }
</script>

${BASE_MARKUP}
<button onclick={reverse}>Reverse</button>
<EACH {items} as={item} key={item.id}>
  <div animate={{ on: ON.MOVE, duration: 600 }}>{item.title}</div>
</EACH>
`,
  },
  {
    name: "setConfig",
    source: `<script>
  import { setConfig, variable } from "lusiajs";

  setConfig({ animate: { duration: 400 } });

${BASE_BODY}
</script>

${BASE_MARKUP}
`,
  },
];
