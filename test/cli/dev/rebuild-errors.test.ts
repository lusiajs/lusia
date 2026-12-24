import { afterEach, describe, expect, test } from "bun:test";
import { BROKEN_GREETING, greeting, startSession, type Session } from "./dev-harness.ts";

const MAIN_WITH_TWO = `import Greeting from "./Greeting.lusia";
import Other from "./Other.lusia";

Greeting(document.getElementById("app")!);
Other(document.getElementById("app")!);
`;

const OTHER = `<p class="other">Other original</p>\n`;

let session: Session | undefined;

afterEach(async () => {
  await session?.stop();
  session = undefined;
});

describe("hot swap after a failed build", () => {
  test("a fix after a broken build swaps the component instead of reloading", async () => {
    session = await startSession("lusia-fix-", {});
    await session.write("src/Greeting.lusia", greeting("Hot edit"));
    await session.waitFor(1);
    await session.write("src/Greeting.lusia", BROKEN_GREETING);
    await session.waitFor(2);
    await session.write("src/Greeting.lusia", greeting("Fixed edit"));
    await session.waitFor(3);

    expect(session.messages.map((message) => message.type)).toEqual(["hot", "error", "hot"]);
  });

  test("a file broken, then a second file edited, then the first fixed swaps both", async () => {
    session = await startSession("lusia-two-", {
      "src/main.ts": MAIN_WITH_TWO,
      "src/Other.lusia": OTHER,
    });
    await session.write("src/Greeting.lusia", BROKEN_GREETING);
    await session.waitFor(1);
    await session.write("src/Other.lusia", `<p class="other">Other edit</p>\n`);
    await session.waitFor(2);
    await session.write("src/Greeting.lusia", greeting("Hot edit"));
    await session.waitFor(4);

    const hot = session.messages.filter((message) => message.type === "hot");
    expect(session.messages.some((message) => message.type === "reload")).toBe(false);
    const bodies = await Promise.all(hot.map((message) => session!.hotBody(message.url!)));
    expect(bodies.some((body) => body.includes("Hot edit"))).toBe(true);
    expect(bodies.some((body) => body.includes("Other edit"))).toBe(true);
  });

  test("reverting a broken file clears the error without a reload", async () => {
    session = await startSession("lusia-revert-", {});
    await session.write("src/Greeting.lusia", BROKEN_GREETING);
    await session.waitFor(1);
    await session.write("src/Greeting.lusia", greeting("Hello from the fixture"));
    await session.waitFor(2);

    const types = session.messages.map((message) => message.type);
    expect(types[0]).toBe("error");
    expect(types).not.toContain("reload");
    expect(types.at(-1)).toMatch(/^(clear|hot)$/);
  });

  test("the first build failing reloads on the first good build", async () => {
    session = await startSession("lusia-first-", { "src/Greeting.lusia": BROKEN_GREETING });
    await session.write("src/Greeting.lusia", greeting("Fixed edit"));
    await session.waitFor(2);

    expect(session.messages.map((message) => message.type)).toEqual(["error", "reload"]);
  });

  test("a failed config read reloads on the next good build", async () => {
    session = await startSession("lusia-config-", {});
    await session.write("src/Greeting.lusia", greeting("Hot edit"));
    await session.waitFor(1);
    await session.write("lusia.config.json", "{ not json");
    await session.waitFor(2);
    await session.write("src/Greeting.lusia", greeting("Fixed edit"));
    await session.waitFor(3);

    expect(session.messages.map((message) => message.type)).toEqual(["hot", "error", "reload"]);
  });
});
