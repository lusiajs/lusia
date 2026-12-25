import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// Runs the real CLI in a subprocess, the way a user does, so Bun's own .env loading is in play.
const CLI = new URL("../../../src/cli/index.ts", import.meta.url).pathname;
const SSR_APP = new URL("../fixtures/ssr-app", import.meta.url).pathname;
const REPO = new URL("../../../", import.meta.url).pathname;
const HOME_PAGE = `<script>
  import Layout from "../Layout.lusia";

  const label = process.env.LUSIA_PUBLIC_LABEL ?? "no label";
  const secret = process.env.APP_SECRET ?? "no secret";
</script>

<head>
  <title>Home</title>
</head>

<Layout>
  <h1>{label}</h1>
  <p>{secret}</p>
</Layout>
`;
const SECRET = "s3cr3t-value-7731";
const APP_MAIN = `const label = process.env.LUSIA_PUBLIC_LABEL ?? "no label";
const missing = process.env.LUSIA_PUBLIC_UNSET;
const secret = process.env.APP_SECRET ?? "no secret";
document.body.dataset.label = label;
document.body.dataset.missing = String(missing);
document.body.dataset.secret = secret;
`;

let root: string;
let count = 0;

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "lusia-env-cli-"));
});

afterAll(async () => {
  await rm(root, { recursive: true, force: true });
});

async function makeApp(files: Record<string, string>): Promise<string> {
  const dir = join(root, `app-${count++}`);
  await mkdir(join(dir, "src"), { recursive: true });
  await writeFile(
    join(dir, "index.html"),
    '<!doctype html><html><body><script type="module" src="./src/main.ts"></script></body></html>',
  );
  await writeFile(join(dir, "src", "main.ts"), APP_MAIN);
  for (const [name, text] of Object.entries(files)) await writeFile(join(dir, name), text);
  return dir;
}

interface RunOptions {
  cwd: string;
  args: string[];
  env?: Record<string, string>;
  /** Launch the file directly, so its shebang runs. Otherwise bun runs it. */
  direct?: boolean;
}

async function runCli({ cwd, args, env = {}, direct = false }: RunOptions): Promise<number> {
  const base = { PATH: process.env.PATH ?? "", HOME: process.env.HOME ?? "" };
  const command = direct ? [CLI, ...args] : [process.execPath, CLI, ...args];
  const proc = Bun.spawn(command, {
    cwd,
    env: { ...base, ...env },
    stdout: "pipe",
    stderr: "pipe",
  });
  const code = await proc.exited;
  if (code !== 0) console.error(await new Response(proc.stderr).text());
  return code;
}

async function bundleText(outdir: string): Promise<string> {
  const names = await readdir(outdir);
  const texts = await Promise.all(names.map((name) => readFile(join(outdir, name), "utf8")));
  return texts.join("\n");
}

async function build(
  dir: string,
  options: { env?: Record<string, string>; direct?: boolean; cwd?: string; mode?: string } = {},
): Promise<string> {
  const outdir = join(dir, "..", `out-${count++}`);
  const args = ["build", dir, "--outdir", outdir, "--no-cache", "--quiet"];
  if (options.mode) args.push("--mode", options.mode);
  const code = await runCli({
    cwd: options.cwd ?? dir,
    args,
    env: options.env,
    direct: options.direct,
  });
  expect(code).toBe(0);
  return bundleText(outdir);
}

describe("lusia build with env files, through the real CLI", () => {
  test("a file value is used when the shell does not set it", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=from-file\n" });
    expect(await build(dir)).toContain("from-file");
  });

  test("a shell value wins over the file", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=from-file\n" });
    const text = await build(dir, { env: { LUSIA_PUBLIC_LABEL: "from-shell" } });
    expect(text).toContain("from-shell");
    expect(text).not.toContain("from-file");
  });

  test("a shell value wins when the CLI is launched through its shebang", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=from-file\n" });
    const text = await build(dir, { env: { LUSIA_PUBLIC_LABEL: "from-shell" }, direct: true });
    expect(text).toContain("from-shell");
    expect(text).not.toContain("from-file");
  });

  test("the current folder's .env does not leak into an app in another folder", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=from-app\n" });
    const elsewhere = join(root, `elsewhere-${count++}`);
    await mkdir(elsewhere, { recursive: true });
    await writeFile(join(elsewhere, ".env"), "LUSIA_PUBLIC_LABEL=from-cwd\n");
    const outdir = join(root, `out-${count++}`);
    const code = await runCli({
      cwd: elsewhere,
      args: ["build", dir, "--outdir", outdir, "--no-cache", "--quiet"],
    });
    expect(code).toBe(0);
    const text = await bundleText(outdir);
    expect(text).toContain("from-app");
    expect(text).not.toContain("from-cwd");
  });

  test("the app folder's .env is read when the CLI runs from the app folder", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=from-file\n" });
    expect(await build(dir, { cwd: dir, env: {}, direct: true })).toContain("from-file");
  });

  test("--mode reads that mode's file and wins over .env.local", async () => {
    const dir = await makeApp({
      ".env": "LUSIA_PUBLIC_LABEL=base\n",
      ".env.local": "LUSIA_PUBLIC_LABEL=local\n",
      ".env.staging": "LUSIA_PUBLIC_LABEL=staging\n",
      ".env.staging.local": "LUSIA_PUBLIC_LABEL=staging-local\n",
    });
    expect(await build(dir, { mode: "staging" })).toContain("staging-local");
  });

  test("a secret never reaches the output, and an unset public name is undefined", async () => {
    const dir = await makeApp({ ".env": `APP_SECRET=${SECRET}\nLUSIA_PUBLIC_LABEL=shown\n` });
    const outdir = join(dir, "..", `out-${count++}`);
    expect(
      await runCli({
        cwd: dir,
        args: ["build", dir, "--outdir", outdir, "--no-cache", "--quiet"],
        env: { APP_SECRET: SECRET },
      }),
    ).toBe(0);
    const names = await readdir(outdir, { recursive: true });
    for (const name of names) {
      const text = await readFile(join(outdir, name), "utf8").catch(() => "");
      expect(text).not.toContain(SECRET);
    }
    const scripts = names.filter((name) => name.endsWith(".js"));
    const text = (
      await Promise.all(scripts.map((name) => readFile(join(outdir, name), "utf8")))
    ).join("\n");
    expect(text).toContain("shown");
    expect(text).not.toContain("process.env");
  });

  test("a cached rebuild shows an edited value, not the one in the disk cache", async () => {
    const dir = await makeApp({ ".env": "LUSIA_PUBLIC_LABEL=first\n" });
    const outdir = join(dir, "..", `out-${count++}`);
    const run = () => runCli({ cwd: dir, args: ["build", dir, "--outdir", outdir, "--quiet"] });
    expect(await run()).toBe(0);
    expect(await bundleText(outdir)).toContain("first");
    await writeFile(join(dir, ".env"), "LUSIA_PUBLIC_LABEL=second\n");
    expect(await run()).toBe(0);
    const text = await bundleText(outdir);
    expect(text).toContain("second");
    expect(text).not.toContain("first");
  });

  test("the SSR render sees the public values only, not the app's secret", async () => {
    const dir = join(root, `ssr-${count++}`);
    await cp(SSR_APP, dir, { recursive: true });
    await mkdir(join(dir, "node_modules"));
    await symlink(REPO, join(dir, "node_modules", "lusiajs"), "dir");
    await writeFile(join(dir, "src", "pages", "Home.lusia"), HOME_PAGE);
    await writeFile(join(dir, ".env"), `APP_SECRET=${SECRET}\nLUSIA_PUBLIC_LABEL=ssr-public\n`);
    const outdir = join(dir, "dist");
    expect(await runCli({ cwd: dir, args: ["build", dir, "--quiet", "--no-cache"] })).toBe(0);
    const html = await readFile(join(outdir, "index.html"), "utf8");
    expect(html).toContain("ssr-public");
    expect(html).toContain("no secret");
    expect(html).not.toContain(SECRET);
  });
});
