import { parseArgs } from "node:util";
import { loadEnvFrom } from "#config/env/load-env.ts";
import type { Command } from "./command.ts";
import { readConfig } from "./config.ts";
import { appDir, configDir, pathsOf } from "./paths.ts";
import { cacheOf, DEFAULT_PORT, fallbacksOf, lazyOf, outdirOf } from "./settings.ts";
import { UsageError, withUsageErrors } from "./usage-error.ts";
import { parseMaxWarnings, parsePort } from "./values.ts";
import type { EnvValues } from "#config/env/load-env.ts";

export { UsageError };
export type { Command };

const DEV_MODE = "dev";
const PRODUCTION_MODE = "production";
const MODE_NAME = /^[\w-]+(\.[\w-]+)*$/;

// --mode names the env files to read. Each command has its own default.
function modeOf(flag: string | undefined, fallback: string): string {
  if (flag === undefined) return fallback;
  if (!MODE_NAME.test(flag)) {
    throw new UsageError(`--mode takes a name such as staging, got "${flag}"`);
  }
  return flag;
}

export async function parseCommand(
  argv: string[],
  env: Record<string, string | undefined>,
): Promise<Command> {
  const [name, ...rest] = argv;
  if (!name || name === "help" || name === "--help" || name === "-h") return { name: "help" };
  if (name === "build") return parseBuild(rest, env);
  if (name === "dev") return parseDev(rest, env);
  if (name === "clean") return { name: "clean", ...parseDirAndQuiet(rest) };
  if (name === "format") return parseFormat(rest);
  if (name === "lint") return parseLint(rest);
  if (name === "check") return { name: "check", ...parseDirAndQuiet(rest) };
  throw new UsageError(`unknown command "${name}"`);
}

function parseDirAndQuiet(args: string[]): { dir: string; quiet: boolean } {
  const { values, positionals } = withUsageErrors(() =>
    parseArgs({
      args,
      allowPositionals: true,
      options: {
        quiet: { type: "boolean" },
      },
    }),
  );
  return {
    dir: appDir(positionals),
    quiet: values.quiet ?? false,
  };
}

async function parseBuild(args: string[], env: EnvValues): Promise<Command> {
  const { values, positionals } = withUsageErrors(() =>
    parseArgs({
      args,
      allowPositionals: true,
      options: {
        outdir: { type: "string" },
        "no-minify": { type: "boolean" },
        quiet: { type: "boolean" },
        "no-cache": { type: "boolean" },
        mode: { type: "string" },
      },
    }),
  );
  const dir = appDir(positionals);
  const mode = modeOf(values.mode, PRODUCTION_MODE);
  const config = await readConfig(dir);
  return {
    name: "build",
    dir,
    mode,
    env: loadEnvFrom(dir, mode, env),
    outdir: outdirOf(dir, values.outdir, config),
    minify: values["no-minify"] ? false : (config.minify ?? true),
    routes: config.routes ?? {},
    fallbacks: fallbacksOf(config),
    ssr: config.ssr ?? true,
    quiet: values.quiet ?? false,
    lazy: lazyOf(config),
    animate: config.animate ?? {},
    screens: config.screens,
    cache: cacheOf(config, values["no-cache"] === true),
  };
}

async function parseDev(args: string[], env: EnvValues): Promise<Command> {
  const { values, positionals } = withUsageErrors(() =>
    parseArgs({
      args,
      allowPositionals: true,
      options: {
        port: { type: "string" },
        quiet: { type: "boolean" },
        "no-cache": { type: "boolean" },
        mode: { type: "string" },
      },
    }),
  );
  const dir = appDir(positionals);
  const mode = modeOf(values.mode, DEV_MODE);
  const config = await readConfig(dir);
  const chosenPort = values.port ?? env.PORT;
  const port = chosenPort === undefined ? config.dev?.port : parsePort(chosenPort);
  return {
    name: "dev",
    dir,
    mode,
    env: loadEnvFrom(dir, mode, env),
    port: port ?? DEFAULT_PORT,
    portChosen: port !== undefined,
    quiet: values.quiet ?? false,
    lazy: lazyOf(config),
    animate: config.animate ?? {},
    screens: config.screens,
    routes: config.routes ?? {},
    fallbacks: fallbacksOf(config),
    cache: cacheOf(config, values["no-cache"] === true),
  };
}

async function parseFormat(args: string[]): Promise<Command> {
  const { values, positionals } = withUsageErrors(() =>
    parseArgs({
      args,
      allowPositionals: true,
      options: {
        check: { type: "boolean" },
        quiet: { type: "boolean" },
        "no-cache": { type: "boolean" },
      },
    }),
  );
  const config = await readConfig(configDir(positionals));
  return {
    name: "format",
    paths: pathsOf(positionals),
    check: values.check ?? false,
    quiet: values.quiet ?? false,
    cache: values["no-cache"] !== true,
    indentScriptAndStyle: config.format?.indentScriptAndStyle ?? true,
  };
}

async function parseLint(args: string[]): Promise<Command> {
  const { values, positionals } = withUsageErrors(() =>
    parseArgs({
      args,
      allowPositionals: true,
      options: {
        fix: { type: "boolean" },
        "max-warnings": { type: "string" },
        quiet: { type: "boolean" },
      },
    }),
  );
  const config = await readConfig(configDir(positionals));
  return {
    name: "lint",
    paths: pathsOf(positionals),
    fix: values.fix ?? false,
    maxWarnings: parseMaxWarnings(values["max-warnings"]),
    quiet: values.quiet ?? false,
    rules: config.lint?.rules,
  };
}
