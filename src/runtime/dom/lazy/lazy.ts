import type { Cleanup } from "../template/bindings.ts";
import { componentFrom, type Component, type Host, type Place } from "../component/component.ts";
import type { Leave } from "../component/leave.ts";
import { runtimeError } from "../../errors.ts";
import { memoizeLoad, whenIdle, whenNear, type LazyLoad } from "./lazy-load.ts";
import type { ChunkLoader } from "./chunk-load.ts";
import { placementPrefetch } from "./placement-prefetch.ts";
import { placeServerLoad } from "./lazy-server.ts";
import { currentGuard, runGuarded } from "../../variable/guard.ts";
import { keepPlace } from "../hot/owner.ts";
import { isServerRender } from "../../ssr/flag.ts";
import { trackLoad } from "./loading.ts";

export type { LazyLoad } from "./lazy-load.ts";
export type LazyPrefetch = "idle" | "view" | "none";

interface Loader {
  fetch: ChunkLoader<Component>;
  fallback: Component | undefined;
  prefetch: LazyPrefetch;
  remember: (component: Component) => void;
}

const noop: Cleanup = () => {};

// The compiler makes this for an imported component split into its own file.
export function lazyComponent(
  load: LazyLoad,
  fallback: Component | undefined,
  prefetch: LazyPrefetch,
): Component {
  const chunk = memoizeLoad(load);
  let loaded: Component | undefined;
  const loader: Loader = {
    fetch: chunk,
    fallback,
    prefetch,
    remember: (component) => {
      loaded = component;
    },
  };
  if (prefetch === "idle") whenIdle(() => chunk.prefetch());
  const place: Place = (parent, anchor, host, leaves) => {
    if (isServerRender()) return placeServerLoad(chunk.load, parent, anchor, host, leaves);
    const prefetch = placementPrefetch(host.scope, loader.prefetch);
    if (loaded && prefetch !== "view") return loaded.place(parent, anchor, host, leaves);
    return placeLoading(loader, prefetch, parent, anchor, host, leaves);
  };
  return componentFrom(place);
}

/** Removed in favor of imports. Calling it tells the author what to do instead. */
export function lazy(): never {
  throw runtimeError("L2059");
}

function placeLoading(
  loader: Loader,
  prefetch: LazyPrefetch,
  parent: Node,
  anchor: Node | null,
  host: Host,
  leaves: Leave[],
): Cleanup {
  // The marker keeps the position while the fallback and then the component come and go.
  const marker = document.createComment("");
  parent.insertBefore(marker, anchor);
  let removeFallback: Cleanup = loader.fallback
    ? loader.fallback.place(
        parent,
        marker,
        { props: {}, bound: {}, scope: host.scope, inherited: host.inherited },
        [],
      )
    : noop;
  let removeLoaded: Cleanup = noop;
  let detached = false;
  let sentinel: Element | undefined;
  let stopWatch: Cleanup = noop;

  const placeLoaded = keepPlace((component: Component) =>
    component.place(marker.parentNode!, marker, host, leaves),
  );

  // The code arrives later, so a failure goes to the TRY block around this spot.
  const guard = currentGuard();

  const show = () => {
    sentinel?.remove();
    sentinel = undefined;
    trackLoad(
      loader.fetch.load().then(
        (component) => {
          loader.remember(component);
          if (detached) return;
          removeFallback();
          removeFallback = noop;
          // The parent may have changed since placement: it can be a fragment that was already emptied.
          runGuarded(guard, () => {
            removeLoaded = placeLoaded(component);
          });
        },
        (error: unknown) => {
          if (detached) return;
          const failure = runtimeError("L2057", { message: messageOf(error) });
          if (guard) guard(failure);
          else reportError(failure);
        },
      ),
    );
  };

  if (prefetch === "view") {
    // Every placement waits until its spot is near the screen, with or without a fallback.
    sentinel = document.createElement("span");
    parent.insertBefore(sentinel, marker);
    stopWatch = whenNear(sentinel, show);
  } else if (prefetch === "idle" && loader.prefetch !== "idle") {
    // A compiled "idle" is already fetching from module load, so only a scope's "idle" waits here.
    whenIdle(() => {
      if (!detached) show();
    });
  } else {
    show();
  }

  return () => {
    detached = true;
    stopWatch();
    sentinel?.remove();
    removeFallback();
    removeLoaded();
    marker.remove();
  };
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
