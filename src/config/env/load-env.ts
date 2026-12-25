import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDotenv, type EnvLookup } from "./parse-dotenv.ts";

export type EnvValues = Record<string, string | undefined>;

export const PUBLIC_PREFIX = "LUSIA_PUBLIC_";

/** The files read for a mode, lowest priority first, as Vite reads them. A later file wins. */
export function envFileNames(mode: string): string[] {
  return [".env", ".env.local", `.env.${mode}`, `.env.${mode}.local`];
}

/** Tells whether a file name in the app folder is an env file. */
export function isEnvFileName(name: string): boolean {
  return name === ".env" || name.startsWith(".env.");
}

/** Values from the files of `names`, later files winning. A `${NAME}` reads `shell` when no file has it. */
export function readFilesInOrder(
  dir: string,
  names: string[],
  shell: EnvValues,
): Record<string, string> {
  const merged: Record<string, string> = {};
  for (const name of names) {
    const path = join(dir, name);
    if (!existsSync(path)) continue;
    const lookup: EnvLookup = (key) => merged[key] ?? shell[key];
    Object.assign(merged, parseDotenv(readFileSync(path, "utf8"), lookup));
  }
  return merged;
}

/** Every value for a mode: the files, with the shell's values on top. */
export function envValuesFor(dir: string, mode: string, shell: EnvValues): Record<string, string> {
  const values = readFilesInOrder(dir, envFileNames(mode), shell);
  for (const [name, value] of Object.entries(shell)) {
    if (value !== undefined) values[name] = value;
  }
  return values;
}

/** The values a client bundle may see: only names with the prefix. */
export function loadEnvFrom(
  dir: string,
  mode: string,
  shell: EnvValues,
  prefix = PUBLIC_PREFIX,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(envValuesFor(dir, mode, shell)).filter(([name]) => name.startsWith(prefix)),
  );
}
