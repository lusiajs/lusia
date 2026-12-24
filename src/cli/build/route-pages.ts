import type { RoutePages } from "#bun-plugin/start.ts";
import { resolve } from "node:path";
import type { FallbackPages } from "#cli/args/config-types.ts";
import { entryPath } from "./bundle.ts";

export function routePages(
  dir: string,
  routes: Record<string, string>,
  fallbacks: FallbackPages = {},
): RoutePages | undefined {
  if (Object.keys(routes).length === 0) return undefined;
  const root = resolve(dir);
  const pages = Object.entries(routes).map(([route, file]) => [route, resolve(root, file)]);
  return {
    entry: entryPath(root),
    pages: Object.fromEntries(pages),
    loadingPage: absoluteFile(root, fallbacks.loadingPage),
    errorPage: absoluteFile(root, fallbacks.errorPage),
  };
}

function absoluteFile(root: string, file: string | undefined): string | undefined {
  return file === undefined ? undefined : resolve(root, file);
}
