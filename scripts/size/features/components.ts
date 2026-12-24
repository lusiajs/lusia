import type { SizeFeature } from "../types.ts";

const BASE_SCRIPT = `  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }`;

const BASE_MARKUP = `<p>Count {count}</p>
<button onclick={increment}>Add</button>`;

export const COMPONENT_FEATURES: SizeFeature[] = [
  {
    name: "props with child component",
    source: `<script>
${BASE_SCRIPT}

  import Badge from "./Badge.lusia";

  const label = variable("Clicks");
</script>

${BASE_MARKUP}
<Badge label={label} />
`,
    files: {
      "src/Badge.lusia": `<script>
  import { props } from "lusiajs";

  const { label } = props(class {
    label = "";
  });
</script>

<span>{label}</span>
`,
    },
  },
  {
    name: "CONTENT_PART",
    source: `<script>
${BASE_SCRIPT}

  import Card from "./Card.lusia";
</script>

${BASE_MARKUP}
<Card>
  <CONTENT_PART id="header">
    <h2>Title</h2>
  </CONTENT_PART>
  <p>Body</p>
</Card>
`,
    files: {
      "src/Card.lusia": `<section>
  <header>
    <CONTENT id="header" />
  </header>
  <CONTENT />
</section>
`,
    },
  },
  {
    name: "COMPONENT",
    source: `<script>
${BASE_SCRIPT}

  import Home from "./Home.lusia";
  import About from "./About.lusia";

  const current = variable(Home);

  function showHome() {
    current.value = Home;
  }

  function showAbout() {
    current.value = About;
  }
</script>

${BASE_MARKUP}
<button onclick={showHome}>Home</button>
<button onclick={showAbout}>About</button>
<COMPONENT {current} />
`,
    files: {
      "src/Home.lusia": `<p>Home page</p>\n`,
      "src/About.lusia": `<p>About page</p>\n`,
    },
  },
  {
    name: "routes",
    source: `<script>
${BASE_SCRIPT}
</script>

${BASE_MARKUP}
<a href="/about">About</a>
`,
    files: {
      "src/About.lusia": `<p>About page</p>\n`,
    },
    routes: {
      "/": "src/App.lusia",
      "/about": "src/About.lusia",
    },
  },
];
