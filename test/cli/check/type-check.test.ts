import { afterEach, beforeEach, describe, expect, test } from "bun:test";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import * as typescript from "typescript";
import { checkTypes } from "#cli/check/type-check.ts";

// Inside the repo, so the generated files can import "lusiajs".
const ROOT = join(import.meta.dir, "../../../node_modules/.cache/lusia-check-test");
const CHECK_MS = 30_000;
let folder = "";

beforeEach(() => {
  mkdirSync(ROOT, { recursive: true });
  folder = mkdtempSync(join(ROOT, "app-"));
  writeFileSync(
    join(folder, "tsconfig.json"),
    '{ "compilerOptions": { "strict": true, "target": "ESNext", "module": "ESNext", "moduleResolution": "bundler", "types": [] } }',
  );
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

const CHILD = `<script>
  import { props } from "lusiajs";
  let { label, count, tone, onPick } = props(class {
    label = "New";
    count?: number;
    tone: "warm" | "cool" = "warm";
    onPick = (name: string) => {};
  });
  function reset() { label = ""; }
</script>
<button onclick={() => { reset(); onPick(label); }}>{label} {count}</button>`;

async function errorsOf(files: Record<string, string>): Promise<string[]> {
  for (const [name, text] of Object.entries(files)) writeFileSync(join(folder, name), text);

  const paths = Object.keys(files)
    .filter((name) => name.endsWith(".lusia"))
    .map((name) => join(folder, name));
  return checkTypes(typescript, folder, paths).issues.map(
    ({ file, line, column, code }) => `${basename(file)}:${line}:${column} ${code}`,
  );
}

const page = (script: string, markup: string) => `<script>
  import { listen, variable } from "lusiajs";
  import Child from "./Child.lusia";
  ${script}
</script>
${markup}`;

describe("lusia check", () => {
  test(
    "a correct app has no errors",
    async () => {
      const markup = `<IF {user.value}><p>{user.value.name.length}</p><ELSE><p>{user.value === null}</p></IF>
<IF {open}><p>{open.value}</p><ELSE><p>{open.value ? 1 : 2}</p></IF>
<EACH {users} as={person} index={place} key={person.name}><i>{person.name.length + place.value}</i></EACH>
<FOR {step} from={1} to={3}><i>{step.toFixed()}</i></FOR>
<TRY><b>x</b><CATCH as={error}>{error.message}</TRY>
<Child label={title} count={2} tone="cool" onPick={(name) => name.length} />
<Child bind-label={title} {...rest} />
<input bind-value={title} onkeydown={(event) => event.key.length} on:view={({ in: seen }) => seen} />
<RENDER {current} label="x" />
<div class:on={open} use={(element) => element.focus()}></div>`;
      const script = `const user = variable<{ name: string } | null>(null);
  const users = variable([{ name: "Ada" }]);
  const open = variable(false); const title = variable("Hi");
  const rest = { count: 1 }; const current = variable<typeof Child | null>(Child);`;
      expect(await errorsOf({ "Child.lusia": CHILD, "Page.lusia": page(script, markup) })).toEqual(
        [],
      );
    },
    CHECK_MS,
  );

  test(
    "mistakes in the script, markup and props are shown at their place",
    async () => {
      const markup = `<p>{count.value.toUpper()}</p>
<EACH {[1]} as={item}>{item.name}</EACH>
<Child count="3" />
<Child tone="hot" />
<Child labl="x" />
<button onclick={(event) => event.key}>x</button>
<IF {maybe.value}>{maybe.value.length}</IF>{maybe.value.length}`;
      const script = `const count = variable("a"); const wrong: number = "x";
  const maybe = variable<string | null>(null);`;
      expect(await errorsOf({ "Child.lusia": CHILD, "Page.lusia": page(script, markup) })).toEqual([
        "Page.lusia:4:38 2322",
        "Page.lusia:7:17 2339",
        "Page.lusia:8:29 2339",
        "Page.lusia:9:8 2322",
        "Page.lusia:10:8 2322",
        "Page.lusia:11:8 2353",
        "Page.lusia:12:35 2339",
        "Page.lusia:13:45 18047",
      ]);
    },
    CHECK_MS,
  );

  test(
    "a class:name value with a missing name is shown at its place",
    async () => {
      const markup = `<p class:on={missing.value}>x</p>`;
      expect(await errorsOf({ "Child.lusia": CHILD, "Page.lusia": page("", markup) })).toEqual([
        "Page.lusia:6:14 2304",
      ]);
    },
    CHECK_MS,
  );

  test(
    "a component that does not parse is reported once, and its parents still work",
    async () => {
      writeFileSync(join(folder, "Child.lusia"), "<IF {a}>x");
      writeFileSync(join(folder, "Page.lusia"), page("", "<Child any={1} />"));
      const paths = ["Child.lusia", "Page.lusia"].map((name) => join(folder, name));
      const { issues, parseErrors } = checkTypes(typescript, folder, paths);
      expect(issues).toEqual([]);
      expect([...parseErrors.values()].map(({ error }) => error.code)).toEqual(["L1001"]);
    },
    CHECK_MS,
  );

  test(
    "the project's own TypeScript files are checked too",
    async () => {
      const files = {
        "a.ts": 'import Child from "./Child.lusia";\nexport const a: number = Child;',
      };
      expect(await errorsOf({ "Child.lusia": CHILD, ...files })).toEqual(["a.ts:2:14 2322"]);
    },
    CHECK_MS,
  );
});
