import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cacheOf } from "#cli/args/settings.ts";
import { openBuildCache } from "#cli/build/build-cache.ts";
import { buildDev } from "#cli/build/dev-build.ts";
import { createHotBuilder } from "#cli/build/hot-build.ts";

const REPO = new URL("../../../", import.meta.url).pathname;
const LAZY = { mode: "smart", prefetch: "idle" } as const;
const BADGE = `<script>
  const label = process.env.LUSIA_PUBLIC_LABEL ?? "no label";
</script>

<p>{label}</p>
`;

let workRoot: string;
let app: string;

beforeAll(async () => {
  workRoot = await mkdtemp(join(tmpdir(), "lusia-env-dev-"));
  app = join(workRoot, "app");
  await mkdir(join(app, "src"), { recursive: true });
  await mkdir(join(app, "node_modules"));
  await symlink(REPO, join(app, "node_modules", "lusiajs"), "dir");
  await writeFile(
    join(app, "index.html"),
    '<!doctype html><html><body><script type="module" src="./src/main.ts"></script></body></html>',
  );
  await writeFile(
    join(app, "src", "main.ts"),
    'import Badge from "./Badge.lusia";\n\nconsole.log(Badge);\n',
  );
  await writeFile(join(app, "src", "Badge.lusia"), BADGE);
});

afterAll(async () => {
  await rm(workRoot, { recursive: true, force: true });
});

// Only the scripts: a source map quotes the original source, so it can hold the code text.
async function assetText(result: Awaited<ReturnType<typeof buildDev>>): Promise<string> {
  if (!result.ok) throw new Error(result.messages.join("\n"));
  const scripts = [...result.assets].filter(([name]) => name.endsWith(".js"));
  const texts = await Promise.all(scripts.map(([, blob]) => blob.text()));
  return texts.join("\n");
}

describe("env in the dev build", () => {
  test("a dev build uses the env it is given, and a later build uses the new one", async () => {
    const cache = await openBuildCache(app, "development", cacheOf({}, true));
    const first = await buildDev(
      app,
      cache,
      LAZY,
      undefined,
      undefined,
      {},
      {
        LUSIA_PUBLIC_LABEL: "dev-first",
      },
    );
    const firstText = await assetText(first);
    expect(firstText).toContain("dev-first");
    expect(firstText).not.toContain("process.env.LUSIA_PUBLIC_LABEL");

    const second = await buildDev(
      app,
      cache,
      LAZY,
      undefined,
      undefined,
      {},
      {
        LUSIA_PUBLIC_LABEL: "dev-second",
      },
    );
    const secondText = await assetText(second);
    expect(secondText).toContain("dev-second");
    expect(secondText).not.toContain("dev-first");
  });

  test("a hot module gets the same public values", async () => {
    const builder = createHotBuilder(undefined, undefined, { LUSIA_PUBLIC_LABEL: "hot-value" });
    const result = await builder.build(join(app, "src", "Badge.lusia"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const body = await result.module.body.text();
    expect(body).toContain("hot-value");
    expect(body).not.toContain("process.env");
  });
});
