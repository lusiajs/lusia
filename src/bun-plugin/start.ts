import type { PluginBuilder } from "bun";

export interface RoutePages {
  /** The app's index.html. Only this page gets the start script. */
  entry: string;
  /** Absolute page file for each route key, in config order. */
  pages: Record<string, string>;
  /** Absolute loading page file. Shown while a page loads. */
  loadingPage?: string;
  /** Absolute error page file. Shown when a page cannot load. */
  errorPage?: string;
}

const START_SPECIFIER = "lusia:start";
const START_NAMESPACE = "lusia-start";
const START_TAG = `<script type="module" src="${START_SPECIFIER}"></script>`;

type FallbackFiles = Pick<RoutePages, "loadingPage" | "errorPage">;

export function startModule(
  pages: Record<string, string>,
  prefetch = true,
  fallbacks: FallbackFiles = {},
): string {
  const entries = Object.entries(pages).map(
    ([route, file]) => `${JSON.stringify(route)}: () => import(${JSON.stringify(file)})`,
  );
  const hasFallbacks = fallbacks.loadingPage !== undefined || fallbacks.errorPage !== undefined;
  const names = hasFallbacks ? "startRoutes, fallbackPages" : "startRoutes";
  const imports = `import { ${names} } from "lusiajs/internal";\n${fallbackImports(fallbacks)}`;
  const options = startOptions(prefetch, fallbacks);
  return `${imports}startRoutes({ ${entries.join(", ")} }, document.body${options});\n`;
}

// The fallback pages are static imports, not chunks: the network may be down when the error page is needed.
function fallbackImports(fallbacks: FallbackFiles): string {
  const lines: string[] = [];
  if (fallbacks.loadingPage)
    lines.push(`import lusiaLoadingPage from ${JSON.stringify(fallbacks.loadingPage)};`);
  if (fallbacks.errorPage)
    lines.push(`import lusiaErrorPage from ${JSON.stringify(fallbacks.errorPage)};`);
  return lines.map((line) => `${line}\n`).join("");
}

function startOptions(prefetch: boolean, fallbacks: FallbackFiles): string {
  const parts: string[] = [];
  if (!prefetch) parts.push("prefetch: false");
  const pages: string[] = [];
  if (fallbacks.loadingPage) pages.push("loadingPage: lusiaLoadingPage");
  if (fallbacks.errorPage) pages.push("errorPage: lusiaErrorPage");
  if (pages.length > 0) parts.push(`fallbacks: fallbackPages({ ${pages.join(", ")} })`);
  return parts.length === 0 ? "" : `, { ${parts.join(", ")} }`;
}

export function withStartTag(html: string): string {
  return html.replace(/<\/body>/i, `${START_TAG}$&`);
}

export function setupStart(
  build: PluginBuilder,
  routes: RoutePages | undefined,
  prefetch = true,
): void {
  if (!routes) return;
  build.onLoad({ filter: /index\.html$/ }, async ({ path }) => {
    if (path !== routes.entry) return undefined;
    return { contents: withStartTag(await Bun.file(path).text()), loader: "html" };
  });
  build.onResolve({ filter: /^lusia:start$/ }, () => ({
    path: START_SPECIFIER,
    namespace: START_NAMESPACE,
  }));
  build.onLoad({ filter: /.*/, namespace: START_NAMESPACE }, () => ({
    contents: startModule(routes.pages, prefetch, routes),
    loader: "ts",
  }));
}
