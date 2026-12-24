import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDotenv } from "#config/env/parse-dotenv.ts";
import type { EnvValues } from "#config/env/load-env.ts";

// Bun reads these from the current folder before lusia runs, whatever NODE_ENV is.
const BUN_FILES = [
  ".env",
  ".env.local",
  ".env.development",
  ".env.development.local",
  ".env.production",
  ".env.production.local",
  ".env.test",
  ".env.test.local",
];

interface StartupOptions {
  processEnv: EnvValues;
  cwd: string;
  /** The process's own starting environment, when the system can show it. */
  procEnviron?: EnvValues;
  /** True when the process started with --no-env-file, so Bun read no file. */
  noEnvFile?: boolean;
}

/** The environment the user started lusia with. Bun has already put the current folder's .env values into process.env. */
export function shellEnvironment(processEnv: EnvValues, cwd: string): EnvValues {
  return startupEnvironment({
    processEnv,
    cwd,
    procEnviron: readProcEnviron(),
    noEnvFile: process.execArgv.includes("--no-env-file"),
  });
}

export function startupEnvironment(options: StartupOptions): EnvValues {
  if (options.procEnviron) return options.procEnviron;
  if (options.noEnvFile) return { ...options.processEnv };
  return withoutBunFileValues(options.processEnv, options.cwd);
}

/** Sets process.env to the shell environment, so nothing Bun read from a file stays in it. */
export function restoreEnvironment(shell: EnvValues, target: EnvValues = process.env): void {
  for (const name of Object.keys(target)) {
    if (!Object.hasOwn(shell, name)) delete target[name];
  }
  for (const [name, value] of Object.entries(shell)) {
    if (value !== undefined) target[name] = value;
  }
}

// Linux shows the starting environment in /proc, which Bun's own .env loading does not change.
function readProcEnviron(): EnvValues | undefined {
  try {
    return parseEnviron(readFileSync("/proc/self/environ", "utf8"));
  } catch {
    return undefined;
  }
}

export function parseEnviron(text: string): EnvValues {
  return Object.fromEntries(
    text.split("\0").flatMap((entry) => {
      const equals = entry.indexOf("=");
      return equals > 0 ? [[entry.slice(0, equals), entry.slice(equals + 1)]] : [];
    }),
  );
}

// Without a way to see the start, a value equal to what Bun read from a file is taken as the file's.
function withoutBunFileValues(processEnv: EnvValues, cwd: string): EnvValues {
  const fileValues = new Map<string, Set<string>>();
  for (const name of BUN_FILES) {
    const path = join(cwd, name);
    if (!existsSync(path)) continue;
    for (const [key, value] of Object.entries(parseDotenv(readFileSync(path, "utf8")))) {
      const values = fileValues.get(key) ?? new Set<string>();
      values.add(value);
      fileValues.set(key, values);
    }
  }
  return Object.fromEntries(
    Object.entries(processEnv).filter(
      ([key, value]) => value !== undefined && !fileValues.get(key)?.has(value),
    ),
  );
}
