import type { Cleanup } from "../../../dom/template/bindings.ts";
import type { SpaceSpec } from "./space-spec.ts";
import { AttachSlide } from "./space-attach-slide.ts";
import { canMove } from "./space-detach.ts";

// Runs after the list is placed, so the siblings are measured where they will stay.
export function bindAttach(el: HTMLElement, spec: SpaceSpec, cleanups: Cleanup[]): void {
  let slide: AttachSlide | undefined;
  let stopped = false;
  queueMicrotask(() => {
    if (stopped || !el.isConnected || !canMove(el)) return;
    slide = new AttachSlide(el, spec);
    void slide.start();
  });
  cleanups.push(() => {
    stopped = true;
    slide?.cancel();
  });
}
