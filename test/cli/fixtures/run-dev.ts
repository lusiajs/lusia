import { loadEnvFrom } from "#config/env/load-env.ts";
import { cacheOf } from "#cli/args/settings.ts";
import { startDev } from "#cli/dev/dev.ts";

const dir = Bun.argv[2]!;
const dev = await startDev({
  dir,
  mode: "dev",
  env: loadEnvFrom(dir, "dev", process.env),
  port: 0,
  portChosen: true,
  lazy: { mode: "smart", prefetch: "idle" },
  cache: cacheOf({}, false),
});
console.log(dev.url.href);
