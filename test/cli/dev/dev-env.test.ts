import { afterEach, describe, expect, test } from "bun:test";
import { currentBundle, startSession, waitForBundle, type Session } from "./dev-harness.ts";

const LABEL = `<script>
  const label = process.env.LUSIA_PUBLIC_LABEL ?? "no label";
</script>

<p class="greeting">{label}</p>
`;

let session: Session | undefined;

afterEach(async () => {
  await session?.stop();
  session = undefined;
});

describe("env files in lusia dev", () => {
  test("an edited .env reloads the page with the new public value", async () => {
    session = await startSession("lusia-dev-env-", {
      ".env": "LUSIA_PUBLIC_LABEL=first-value\n",
      "src/Greeting.lusia": LABEL,
    });
    await waitForBundle(session.base, "first-value");

    await session.write(".env", "LUSIA_PUBLIC_LABEL=second-value\n");
    await session.waitFor(1);
    expect(session.messages.map((message) => message.type)).toEqual(["reload"]);
    await waitForBundle(session.base, "second-value");
    expect(await currentBundle(session.base)).not.toContain("first-value");
  });
});
