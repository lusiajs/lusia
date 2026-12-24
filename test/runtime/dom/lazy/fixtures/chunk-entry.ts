import { createChunkLoader } from "../../../../../src/runtime/dom/lazy/chunk-load.ts";

// Loads a split page once when the page starts, and records the outcome on <body>.
const loader = createChunkLoader(() => import("./chunk-page.ts").then((page) => page.value));

loader.load().then(
  (value) => document.body.setAttribute("data-result", value),
  (error: unknown) => document.body.setAttribute("data-error", String(error)),
);
