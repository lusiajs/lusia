import type { SizeFeature } from "../types.ts";

export const BASIC_FEATURES: SizeFeature[] = [
  {
    name: "base",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
`,
  },
  {
    name: "IF",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<IF {count.value > 2}>
  <p>Over two</p>
<ELSE>
  <p>Two or less</p>
</IF>
`,
  },
  {
    name: "EACH with key",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const items = variable([
    { id: 1, title: "One" },
    { id: 2, title: "Two" },
  ]);
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<ul>
  <EACH {items} as={item} key={item.id}>
    <li>{item.title}</li>
  </EACH>
</ul>
`,
  },
  {
    name: "EACH lazy",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const items = variable([
    { id: 1, title: "One" },
    { id: 2, title: "Two" },
  ]);
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<ul>
  <EACH {items} as={item} key={item.id} lazy>
    <li>{item.title}</li>
  </EACH>
</ul>
`,
  },
  {
    name: "FOR",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<FOR {i} from={0} to={count.value}>
  <p>Row {i + 1}</p>
</FOR>
`,
  },
  {
    name: "bind-value",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const name = variable("");
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<input bind-value={name} />
<p>Hello {name}</p>
`,
  },
  {
    name: "global variable",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  variable.setGlobal("theme", "dark");
  const theme = variable.getGlobal<string>("theme");
</script>

<p>Count {count}</p>
<button onclick={increment}>Add</button>
<p>Theme {theme}</p>
`,
  },
];
