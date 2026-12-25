import type { SizeFeature } from "../types.ts";

const BASE_SCRIPT = `  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }`;

const BASE_MARKUP = `<p>Count {count}</p>
<button onclick={increment}>Add</button>`;

export const ELEMENT_FEATURES: SizeFeature[] = [
  {
    name: "TRY",
    source: `<script>
${BASE_SCRIPT}
</script>

${BASE_MARKUP}
<TRY>
  <p>Hello {count.value}</p>
<CATCH as={error}>
  <p>This part stopped: {error.message}</p>
</TRY>
`,
  },
  {
    name: "image loading",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const url = variable("/cat.jpg");
</script>

${BASE_MARKUP}
<img src={url} alt="A cat" width="320" height="200">
  <LOADING>
    <p>Loading the picture</p>
  </LOADING>
  <FALLBACK>
    <p>The picture is missing</p>
  </FALLBACK>
</img>
`,
  },
  {
    name: "PORTAL",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const open = variable(false);

  function toggle() {
    open.value = !open.value;
  }
</script>

${BASE_MARKUP}
<button onclick={toggle}>Show popup</button>
<IF {open}>
  <PORTAL target="body">
    <div class="popup">
      Saved!
      <button onclick={toggle}>Close</button>
    </div>
  </PORTAL>
</IF>
`,
  },
  {
    name: "use",
    source: `<script>
${BASE_SCRIPT}

  function focusNow(element: HTMLElement) {
    element.focus();
  }
</script>

${BASE_MARKUP}
<input use={focusNow} placeholder="Ready to type">
`,
  },
  {
    name: "spread object",
    source: `<script>
  import { variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const options = variable({ title: "Save the file", disabled: false });
</script>

${BASE_MARKUP}
<button type="button" {...options}>Save</button>
`,
  },
  {
    name: "listen",
    source: `<script>
  import { listen, onAttach, variable } from "lusiajs";

  const count = variable(0);

  function increment() {
    count.value++;
  }

  const message = variable("Waiting");

  onAttach((root) => {
    const card = root.querySelector("article")!;
    listen(card, "click", () => {
      message.value = "Card clicked";
    });
  });
</script>

${BASE_MARKUP}
<article>
  <p>{message}</p>
</article>
`,
  },
];
