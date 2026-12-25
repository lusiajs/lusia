import { afterEach, describe, expect, test } from "bun:test";
import type { Server } from "bun";
import { bindPort, PORT_TRIES, portNotice } from "#cli/dev/bind-port.ts";

const open: Server<unknown>[] = [];

afterEach(() => {
  for (const server of open.splice(0)) server.stop(true);
});

// Takes a free port and keeps it, so the port is in use for the test.
function occupy(): number {
  const server = Bun.serve({ port: 0, fetch: () => new Response("taken") });
  open.push(server);
  return server.port!;
}

function bind(port: number): Server<unknown> {
  const server = Bun.serve({ port, fetch: () => new Response("dev") });
  open.push(server);
  return server;
}

describe("bindPort", () => {
  test("a chosen port that is in use stops with the port and the fix", () => {
    const taken = occupy();
    expect(() => bindPort(taken, true, bind)).toThrow(
      `Port ${taken} is in use. Another program has it open. Pick another with --port.`,
    );
  });

  test("a default port that is in use moves to the next free port", () => {
    const taken = occupy();
    const server = bindPort(taken, false, bind);
    expect(server.port).toBeGreaterThan(taken);
    expect(server.port).toBeLessThan(taken + PORT_TRIES);
  });

  test("a default port gives up after the tries with a clear error", () => {
    const taken = occupy();
    expect(() => bindPort(taken, false, bind, 1)).toThrow(
      `Ports ${taken} to ${taken} are in use. Stop a program on one of them, or pick a port with --port.`,
    );
  });

  test("errors other than a port in use pass through without a retry", () => {
    let calls = 0;
    expect(() =>
      bindPort(3000, false, () => {
        calls++;
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(calls).toBe(1);
  });
});

describe("portNotice", () => {
  test("says the default port was in use and names the port used", () => {
    expect(portNotice(3000, 3001)).toBe("Port 3000 is in use. Using 3001 instead.");
  });

  test("says nothing when the requested port was free", () => {
    expect(portNotice(3000, 3000)).toBeUndefined();
  });
});
