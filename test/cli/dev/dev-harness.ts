import type { Subprocess } from "bun";
import http from "node:http";
import { cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

const FIXTURE = new URL("../fixtures/app", import.meta.url).pathname;
const RUNNER = new URL("../fixtures/run-dev.ts", import.meta.url).pathname;
const REPO = new URL("../../../", import.meta.url).pathname;
const SCRIPT_SRC = /src="(\.\/[^"]+\.js)"/;
export const TIMEOUT_MS = 5000;

export interface Message {
  type: string;
  url?: string;
}

export interface Session {
  dir: string;
  base: URL;
  messages: Message[];
  /** Writes a file under the app folder. The dev server rebuilds it. */
  write(relativePath: string, text: string): Promise<void>;
  waitFor(count: number): Promise<void>;
  /** Fetches a hot module the page was told to import. */
  hotBody(url: string): Promise<string>;
  stop(): Promise<void>;
}

/** Copies the fixture app into a new folder, then writes the given files over it. */
export async function startSession(
  prefix: string,
  files: Record<string, string>,
): Promise<Session> {
  const dir = await mkdtemp(join(tmpdir(), prefix));
  await cp(FIXTURE, dir, { recursive: true, filter: (source) => !source.includes("node_modules") });
  await mkdir(join(dir, "node_modules"));
  await symlink(REPO, join(dir, "node_modules", "lusiajs"), "dir");
  for (const [path, text] of Object.entries(files)) await write(dir, path, text);
  const child = Bun.spawn([process.execPath, RUNNER, dir], { stdout: "pipe", stderr: "ignore" });
  const base = await readUrl(child);
  const messages: Message[] = [];
  const socket = new WebSocket(`ws://${base.host}/__lusia/reload`);
  socket.onmessage = (event) => messages.push(JSON.parse(String(event.data)));
  await new Promise((resolve) => (socket.onopen = resolve));
  return {
    dir,
    base,
    messages,
    write: (relativePath, text) => write(dir, relativePath, text),
    async waitFor(count) {
      const deadline = Date.now() + TIMEOUT_MS;
      while (messages.length < count && Date.now() < deadline) await Bun.sleep(50);
    },
    hotBody: async (url) => (await get(new URL(url, base))).text,
    async stop() {
      socket.close();
      child.kill();
      await rm(dir, { recursive: true, force: true });
    },
  };
}

async function write(dir: string, relativePath: string, text: string): Promise<void> {
  const path = join(dir, relativePath);
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, text);
}

async function readUrl(child: Subprocess<"ignore", "pipe", "ignore">): Promise<URL> {
  const reader = child.stdout.getReader();
  const decoder = new TextDecoder();
  let text = "";
  while (!text.includes("\n")) {
    const { value, done } = await reader.read();
    if (done) throw new Error("dev server exited before it started");
    text += decoder.decode(value);
  }
  reader.releaseLock();
  return new URL(text.trim());
}

// happy-dom also replaces the global URL, so requests go through node:http with plain strings.
export function get(url: URL): Promise<{ status: number; text: string }> {
  return new Promise((resolve, reject) => {
    http
      .get(String(url), (response) => {
        let text = "";
        response.setEncoding("utf8");
        response.on("data", (chunk: string) => (text += chunk));
        response.on("end", () => resolve({ status: response.statusCode ?? 0, text }));
      })
      .on("error", reject);
  });
}

export async function fetchText(url: URL): Promise<string> {
  return (await get(url)).text;
}

/** The bundle the page currently references. */
export async function currentBundle(base: URL): Promise<string> {
  const html = await fetchText(base);
  const src = SCRIPT_SRC.exec(html)?.[1];
  if (!src) throw new Error(`no script in page: ${html}`);
  return fetchText(new URL(src, base));
}

export async function waitForBundle(base: URL, text: string): Promise<void> {
  const deadline = Date.now() + TIMEOUT_MS;
  while (!(await currentBundle(base)).includes(text)) {
    if (Date.now() > deadline) throw new Error(`bundle never contained "${text}"`);
    await Bun.sleep(50);
  }
}

export function greeting(text: string): string {
  return `<p class="greeting">${text}</p>\n\n<style>\n.greeting {\n  color: rebeccapurple;\n}\n</style>\n`;
}

export const BROKEN_GREETING = `<script>\n  const = ;\n</script>\n\n<p class="greeting">Broken</p>\n`;
