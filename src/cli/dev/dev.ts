import { basename, resolve, sep } from "node:path";
import type { LazySettings } from "#bun-plugin/children.ts";
import type { AnimateConfig } from "#runtime/animate/options/config.ts";
import type { Screens } from "#runtime/screen/screens.ts";
import { version } from "../../../package.json" with { type: "json" };
import { colorEnabled } from "../log/color.ts";
import { formatBrowserError, formatBuildError } from "../log/dev-block.ts";
import { formatHeader } from "../log/dev-header.ts";
import { entryPath } from "../build/bundle.ts";
import { now } from "../build/timings.ts";
import { emptyReport } from "../build/build-report.ts";
import { startupDetails } from "../log/dev-detail.ts";
import { prepareStyles } from "../build/sass-warm.ts";
import { openBuildCache } from "../build/build-cache.ts";
import type { CacheSettings } from "../args/settings.ts";
import { createCacheSaver } from "./cache-saver.ts";
import { DEFAULT_SCREENS } from "#runtime/screen/screens.ts";
import { formatSlowSpot } from "./slow-spot.ts";
import { createDevServer } from "./dev-server.ts";
import { portNotice } from "./bind-port.ts";
import { startShortcuts } from "./key-actions.ts";
import { createRebuild } from "./rebuild.ts";
import { serverUrls } from "./server-urls.ts";
import { startupSteps } from "./startup.ts";
import { createUpdatePrinter } from "./update-printer.ts";
import { watchFolder } from "./watch.ts";
import { writeScreenTypes } from "../types/screen-types.ts";
import { terminalWidth } from "../log/terminal-width.ts";
import type { FallbackPages } from "../args/config-types.ts";

const INTERRUPT_EXIT_CODE = 130;

export interface DevOptions {
  dir: string;
  /** The env file mode, dev by default. Its values are read again when an env file changes. */
  mode: string;
  /** The LUSIA_PUBLIC_ values for the mode. */
  env: Record<string, string>;
  port: number;
  portChosen: boolean;
  /** Hides the timing lines. Errors and file changes still show. */
  quiet?: boolean;
  lazy: LazySettings;
  animate?: AnimateConfig;
  screens?: Screens;
  routes?: Record<string, string>;
  fallbacks?: FallbackPages;
  /** Time spent reading lusia.config, shown under the boot step. */
  configMs?: number;
  cache: CacheSettings;
}

export interface DevHandle {
  url: URL;
  stop(): void;
}

export async function startDev({
  dir,
  mode,
  env,
  port,
  portChosen,
  quiet = false,
  lazy,
  animate,
  screens,
  routes = {},
  fallbacks = {},
  configMs,
  cache: cacheSettings,
}: DevOptions): Promise<DevHandle> {
  const started = now();
  const root = resolve(dir);
  const color = colorEnabled();
  entryPath(root);
  const typesStart = now();
  await writeScreenTypes(root, screens);
  const types = now() - typesStart;

  const printer = createUpdatePrinter((text) => process.stderr.write(`${text}\n`), {
    color,
    showTiming: !quiet,
  });
  const server = createDevServer({
    dir: root,
    port,
    portChosen,
    onReady: (ms) => printer.ready(ms),
    onBrowserError: (error) =>
      printer.print(formatBrowserError({ time: new Date(), ...error }, color)),
    onSlowSpot: quiet ? undefined : (spot) => printer.print(formatSlowSpot(spot, color)),
  });
  const cacheStart = now();
  const cache = await openBuildCache(root, "development", cacheSettings);
  const cacheMs = now() - cacheStart;
  const styles = await prepareStyles(root, screens ?? DEFAULT_SCREENS);
  const cacheSaver = createCacheSaver(cache);
  const rebuild = createRebuild({
    root,
    cache,
    server,
    mode,
    env,
    lazy,
    animate,
    screens,
    routes,
    fallbacks,
    startStyles: styles.blocks,
    onUpdate: (update) => printer.show(update),
    onBuildError: (messages) =>
      printer.print(formatBuildError(new Date(), relativeTo(root, messages), color)),
    onBuilt: () => cacheSaver.schedule(),
  });
  const firstBuild = (await rebuild.startup()) ?? {
    steps: {},
    report: emptyReport(root),
  };
  const startup = startupSteps({
    started,
    types,
    cache: cacheMs,
    styles: styles.ms,
    build: firstBuild.steps,
    total: now(),
    configMs,
  });
  void cache.save();

  const urls = serverUrls(server.url);
  printer.print(
    formatHeader({
      urls,
      version: `v${version}`,
      startup,
      details: startupDetails(firstBuild.report, startup),
      notice: portChosen ? undefined : portNotice(port, Number(server.url.port)),
      quiet,
      watching: `${basename(root)}/`,
      width: terminalWidth,
      color,
    }),
  );
  const watcher = watchFolder(root, (files, waitMs) => {
    void rebuild.request({ files, waitMs });
  });

  const keys = startShortcuts({
    quiet,
    urls,
    localUrl: server.url.href,
    startup,
    color,
    printer,
    rebuild,
    onInterrupt: () => {
      stop();
      process.exit(INTERRUPT_EXIT_CODE);
    },
  });
  function stop(): void {
    keys?.stop();
    watcher.close();
    server.stop();
  }
  return { url: server.url, stop };
}

/** Build messages show paths from the app folder, not the whole disk path. */
function relativeTo(root: string, messages: string[]): string[] {
  const prefix = `${root}${sep}`;
  return messages.map((message) => message.split(prefix).join(""));
}
