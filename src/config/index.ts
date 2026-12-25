import { loadEnvFrom, PUBLIC_PREFIX } from "./env/load-env.ts";

export { defineConfig, type LusiaConfigInput } from "./define-config.ts";

/** The `LUSIA_PUBLIC_` values for a mode: the env files of `dir`, with the shell's values on top. */
export function loadEnv(
  mode: string,
  dir: string,
  prefix: string = PUBLIC_PREFIX,
): Record<string, string> {
  return loadEnvFrom(dir, mode, process.env, prefix);
}
