import { chunkImport } from "../../../../../src/runtime/dom/lazy/chunk-import.ts";
import { createChunkLoader } from "../../../../../src/runtime/dom/lazy/chunk-load.ts";

// Loads a split page once when the page starts, and records the outcome on <body>.
const importPage = chunkImport(() => import("./chunk-page.ts"));
const loader = createChunkLoader(() => importPage().then((page) => page.value));

loader.load().then(
  (value) => document.body.setAttribute("data-result", value),
  (error: unknown) => document.body.setAttribute("data-error", String(error)),
);
