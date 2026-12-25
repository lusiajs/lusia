import type { Component } from "../component/component.ts";
import { chunkImport } from "./chunk-import.ts";
import { createChunkLoader, type ChunkLoader } from "./chunk-load.ts";

export type LazyLoad = () => Promise<{ default: Component }>;

export function memoizeLoad(load: LazyLoad): ChunkLoader<Component> {
  const importChunk = chunkImport(load);
  return createChunkLoader(() => importChunk().then((module) => module.default));
}

export function whenIdle(task: () => void): void {
  requestAnimationFrame(() =>
    setTimeout(() => {
      if (typeof requestIdleCallback === "function") requestIdleCallback(task);
      else task();
    }),
  );
}

export function whenNear(element: Element, task: () => void): () => void {
  if (typeof IntersectionObserver !== "function") {
    task();
    return () => {};
  }
  const observer = new IntersectionObserver(
    (entries) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      task();
    },
    { rootMargin: "200px" },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
