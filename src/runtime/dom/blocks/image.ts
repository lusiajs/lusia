import { keepScope } from "../../config/scope.ts";
import { isServerRender } from "../../ssr/flag.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Leave } from "../component/leave.ts";
import { injectStyle } from "../component/styles.ts";
import { keepPlace } from "../hot/owner.ts";
import type { Mount } from "./mount.ts";
import { Outlet, type BodyRender } from "./outlet.ts";

type ImageState = "loading" | "loaded" | "failed";

const HIDDEN = "data-lusia-waiting";
// The image keeps a box, because a browser never loads a loading="lazy" image that has none.
const HIDDEN_CSS = `[${HIDDEN}]{position:absolute!important;visibility:hidden!important}`;

/** Shows LOADING while the image before `marker` loads, and FALLBACK when it fails. A new src starts again. */
export function bindImage(
  marker: Comment,
  loading: BodyRender | undefined,
  fallback: BodyRender | undefined,
  cleanups: Cleanup[],
  leaves: Leave[],
): void {
  if (isServerRender()) return;
  injectStyle("image", HIDDEN_CSS);
  const image = marker.previousSibling as HTMLImageElement;
  const outlet = new Outlet(leaves);
  const parts: Record<ImageState, BodyRender | undefined> = {
    loading: loading && keepPlace(keepScope(loading)),
    failed: fallback && keepPlace(keepScope(fallback)),
    loaded: undefined,
  };
  let state: ImageState | undefined;
  let shown: Mount | undefined;

  function show(next: ImageState): void {
    if (next === state) return;
    state = next;
    if (shown) outlet.retire(shown);
    const part = parts[next];
    image.toggleAttribute(HIDDEN, part !== undefined);
    shown = part && outlet.mount(marker, part);
  }

  const onLoad = (): void => show("loaded");
  const onError = (): void => show("failed");
  const observer = new MutationObserver(() => show(stateOf(image)));
  cleanups.push(() => {
    observer.disconnect();
    image.removeEventListener("load", onLoad);
    image.removeEventListener("error", onError);
    outlet.disposeAll();
  });
  image.addEventListener("load", onLoad);
  image.addEventListener("error", onError);
  observer.observe(image, { attributeFilter: ["src", "srcset"] });
  show(stateOf(image));
}

/** A cached image is ready at once. A broken one is told apart by its error event. */
function stateOf(image: HTMLImageElement): ImageState {
  return image.complete && image.naturalWidth > 0 ? "loaded" : "loading";
}
