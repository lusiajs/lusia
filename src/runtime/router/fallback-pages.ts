import type { Component, Props } from "../dom/component/component.ts";

/** What the router lends the fallback pages: the screen, and the navigation that is still current. */
export interface FallbackHost {
  isCurrent(id: number): boolean;
  isWaiting(id: number): boolean;
  serverHtmlShown(): boolean;
  loadingOnScreen(): boolean;
  detach(): Promise<void>;
  mount(component: Component, props?: Props, isLoading?: boolean): void;
}

export interface RouteFallbacks {
  showLoading(host: FallbackHost, id: number): Promise<void>;
  /** Resolves true when the error page took the screen. False means the caller must report the error. */
  failed(host: FallbackHost, id: number, error: unknown, retry: () => void): Promise<boolean>;
}

/** The loading and error pages from lusia.config. Only an app that sets one of them includes this code. */
export function fallbackPages(pages: {
  loadingPage?: Component;
  errorPage?: Component;
}): RouteFallbacks {
  return {
    async showLoading(host, id) {
      if (!pages.loadingPage || !host.isWaiting(id) || host.serverHtmlShown()) return;
      await host.detach();
      if (host.isWaiting(id)) host.mount(pages.loadingPage, undefined, true);
    },
    async failed(host, id, error, retry) {
      const errorPage = pages.errorPage;
      if (!errorPage) {
        if (host.loadingOnScreen() && host.isCurrent(id)) await host.detach();
        return false;
      }
      if (!host.isCurrent(id)) return true;
      await host.detach();
      if (host.isCurrent(id)) {
        console.error(error);
        host.mount(errorPage, { error: () => toError(error), retry: () => retry });
      }
      return true;
    },
  };
}

function toError(error: unknown): Error {
  return error instanceof Error ? error : new Error(String(error));
}
