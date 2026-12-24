import { afterEach, describe, expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";
import {
  currentBundle,
  fetchText,
  greeting,
  startSession,
  waitForBundle,
  type Session,
} from "./dev-harness.ts";

let session: Session | undefined;

afterEach(async () => {
  await session?.stop();
  session = undefined;
});

describe("startDev", () => {
  test("serves the page, public files and the bundle, then rebuilds on edit", async () => {
    session = await startSession("lusia-dev-", {});
    const { base, dir } = session;

    const html = await fetchText(base);
    expect(html).toContain("/__lusia/reload");
    expect(await currentBundle(base)).toContain("Hello from the fixture");
    expect(await fetchText(new URL("/robots.txt", base))).toBe("User-agent: *\n");

    const component = join(dir, "src/Greeting.lusia");
    await writeFile(
      component,
      (await readFile(component, "utf8")).replace("Hello from the fixture", "Edited in dev"),
    );
    await waitForBundle(base, "Edited in dev");
  });
});

describe("hot updates", () => {
  test("a component edit sends a hot message, not a reload, and serves the new module", async () => {
    session = await startSession("lusia-hot-", {});
    await session.write("src/Greeting.lusia", greeting("Hot edit"));
    await session.waitFor(1);

    expect(session.messages.map((message) => message.type)).toEqual(["hot"]);
    expect(await session.hotBody(session.messages[0]!.url!)).toContain("Hot edit");
  });
});
