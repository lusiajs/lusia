import type { Component, Instance } from "../dom/component/component.ts";
import { attachPage } from "./attach-page.ts";
import { findRoute } from "./find.ts";
import { pathState } from "./location.ts";
import { routeKeys } from "./params.ts";
import { followLinks } from "./links.ts";
import { createChunkLoader } from "../dom/lazy/chunk-load.ts";
import { addPrefetchHandler } from "./prefetch.ts";
import { cancelHashScroll, scrollToHash, watchTraversal } from "./scroll.ts";

export type RoutePages = Record<string, () => Promise<{ default: Component }>>;

export interface RouteOptions {
  /** False when lazy.prefetch is "none" in lusia.config. Default true. */
  prefetch?: boolean;
}

/** Shows the page for the address in `target`. Pages load when first needed. Resolves after the first page is attached. */
export function startRoutes(
  pages: RoutePages,
  target: Element,
  options: RouteOptions = {},
): Promise<void> {
  const keys = Object.keys(pages);
  routeKeys.set(keys);
  const chunks = Object.fromEntries(
    keys.map((key) => [key, createChunkLoader(() => pages[key]!().then((page) => page.default))]),
  );
  let current: Instance | undefined;
  let navigation = 0;

  async function detachCurrent(): Promise<void> {
    const old = current;
    current = undefined;
    await old?.detach();
  }

  async function show(path: string): Promise<void> {
    const id = ++navigation;
    cancelHashScroll();
    const route = findRoute(keys, path);
    if (!route) {
      await detachCurrent();
      return;
    }
    const page = await chunks[route.key]?.load();
    if (id !== navigation || !page) return;
    await detachCurrent();
    if (id !== navigation) return;
    current = attachPage(page, target);
    scrollToHash();
  }

  followLinks();
  if (options.prefetch !== false) {
    addPrefetchHandler((path) => {
      const route = findRoute(keys, path);
      if (route) chunks[route.key]?.prefetch();
    });
  }
  watchTraversal();
  pathState.onUpdate((now) => void show(now), { onInit: false });
  return show(pathState.peek());
}
