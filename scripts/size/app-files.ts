import type { SizeFeature } from "./types.ts";

const MAIN_SOURCE = `import { attach } from "lusiajs";
import App from "./App.lusia";

attach(App, document.body);
`;

function indexPage(body: string): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Size</title>
  </head>
  <body>${body}</body>
</html>
`;
}

/** The files of one app, by path relative to the app folder. A routed app has no main.ts: its pages are the entries. */
export function appFiles(feature: SizeFeature): Record<string, string> {
  const pages = { "src/App.lusia": feature.source, ...feature.files };
  if (feature.routes) return { ...pages, "index.html": indexPage("") };
  return {
    ...pages,
    "src/main.ts": MAIN_SOURCE,
    "index.html": indexPage(`\n    <script type="module" src="./src/main.ts"></script>\n  `),
  };
}
