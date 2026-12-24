/** How many ports the default port tries, counting itself, before it gives up. */
export const PORT_TRIES = 20;

/** Binds the requested port. A port the user chose stays fixed. The default moves up when it is taken. */
export function bindPort<T>(
  port: number,
  portChosen: boolean,
  bind: (port: number) => T,
  tries = PORT_TRIES,
): T {
  const lastPort = portChosen ? port : port + tries - 1;
  for (let candidate = port; ; candidate++) {
    try {
      return bind(candidate);
    } catch (error) {
      if (!isPortInUse(error)) throw error;
      if (candidate >= lastPort) throw portTakenError(port, lastPort, portChosen);
    }
  }
}

/** The line that tells the user the default port was taken. Undefined when the port is the one asked for. */
export function portNotice(requested: number, actual: number): string | undefined {
  if (requested === actual) return undefined;
  return `Port ${requested} is in use. Using ${actual} instead.`;
}

function isPortInUse(error: unknown): boolean {
  return (
    typeof error === "object" && error !== null && "code" in error && error.code === "EADDRINUSE"
  );
}

function portTakenError(port: number, lastPort: number, portChosen: boolean): Error {
  if (portChosen)
    return new Error(
      `Port ${port} is in use. Another program has it open. Pick another with --port.`,
    );
  return new Error(
    `Ports ${port} to ${lastPort} are in use. Stop a program on one of them, or pick a port with --port.`,
  );
}
