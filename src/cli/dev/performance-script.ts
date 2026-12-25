import { fileURLToPath } from "node:url";
import { RUNTIME_PATH } from "../build/runtime-module.ts";

export const PERFORMANCE_PATH = "/__lusia/performance.js";
/** The page's reload script listens for this event and passes its detail to the dev server. */
export const REPORT_EVENT = "lusia:report";

const PAGE_ENTRY = fileURLToPath(new URL("./page/index.ts", import.meta.url));

const START_CODE = `
import { onComponentTime } from "${RUNTIME_PATH}";
startPerformance(onComponentTime, (detail) => dispatchEvent(new CustomEvent("${REPORT_EVENT}", { detail })));
`;

export const PERFORMANCE_TAG = `<script type="module" src="${PERFORMANCE_PATH}"></script>`;

let built: Promise<Blob> | undefined;

/** The performance panel as one browser module. It uses the page's own runtime. */
export function performanceScript(): Promise<Blob> {
  built ??= buildScript();
  return built;
}

async function buildScript(): Promise<Blob> {
  const result = await Bun.build({
    entrypoints: [PAGE_ENTRY],
    format: "esm",
    target: "browser",
    throw: true,
  });
  const code = await result.outputs[0]!.text();
  return new Blob([code, START_CODE], { type: "text/javascript" });
}
