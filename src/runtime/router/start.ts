import type { Component, Instance, Props } from "../dom/component/component.ts";
import { attachPage, holdsServerHtml } from "./attach-page.ts";
import type { FallbackHost, RouteFallbacks } from "./fallback-pages.ts";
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
  /** Set when lusia.config sets loadingPage or errorPage. */
  fallbacks?: RouteFallbacks;
}

const LOADING_DELAY_MS = 150;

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
  const fallbacks = options.fallbacks;
  let current: Instance | undefined;
  let loadingShown = false;
  // The leave of the page that was current. A new page waits for it, so two pages never overlap.
  let leaving: Promise<void> | undefined;
  // The navigation whose page is still loading. Zero once its page has arrived or failed.
  let waitingFor = 0;
  let navigation = 0;

  async function detachCurrent(): Promise<void> {
    const old = current;
    current = undefined;
    loadingShown = false;
    if (old) {
      const pending: Promise<void> = old.detach().finally(() => {
        if (leaving === pending) leaving = undefined;
      });
      leaving = pending;
    }
    await leaving;
  }

  function stopWaiting(id: number): void {
    if (waitingFor === id) waitingFor = 0;
  }

  function mount(component: Component, props?: Props, isLoading = false): void {
    loadingShown = isLoading;
    current = attachPage(component, target, props);
  }

  const host: FallbackHost = {
    isCurrent: (id) => id === navigation,
    isWaiting: (id) => waitingFor === id,
    // Server HTML is on screen until the first mount replaces it.
    serverHtmlShown: () => current === undefined && holdsServerHtml(target),
    loadingOnScreen: () => loadingShown,
    detach: detachCurrent,
    mount,
  };

  async function show(path: string): Promise<void> {
    const id = ++navigation;
    waitingFor = id;
    cancelHashScroll();
    const route = findRoute(keys, path);
    if (!route) {
      waitingFor = 0;
      await detachCurrent();
      return;
    }
    const timer = fallbacks
      ? setTimeout(() => void fallbacks.showLoading(host, id), LOADING_DELAY_MS)
      : undefined;
    try {
      const page = await chunks[route.key]?.load();
      clearTimeout(timer);
      stopWaiting(id);
      if (id !== navigation || !page) return;
      await detachCurrent();
      if (id !== navigation) return;
      mount(page);
    } catch (error) {
      clearTimeout(timer);
      stopWaiting(id);
      const retry = () => void show(path);
      if (fallbacks && (await fallbacks.failed(host, id, error, retry))) return;
      throw error;
    }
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
