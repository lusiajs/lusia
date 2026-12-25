import { keepScope } from "../../config/scope.ts";
import { currentGuard, runGuarded, withGuard } from "../../variable/guard.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Leave } from "../component/leave.ts";
import { keepPlace } from "../hot/owner.ts";
import type { Mount } from "./mount.ts";
import { Outlet, type BodyRender } from "./outlet.ts";

type CatchRender = (error: unknown, cleanups: Cleanup[], leaves: Leave[]) => DocumentFragment;

/** Shows the body. When it throws, now or in a later update, the body is removed and CATCH takes its place. */
export function bindTry(
  marker: Comment,
  renderBody: BodyRender,
  renderCatch: CatchRender,
  cleanups: Cleanup[],
  leaves: Leave[],
): void {
  const outlet = new Outlet(leaves);
  const outer = currentGuard();
  const showCatch = keepPlace(keepScope(renderCatch));
  let body: Mount | undefined;
  let done = false;

  // The error is handled, but a developer still has to see it.
  const fail = (error: unknown): void => {
    if (done) return;
    done = true;
    console.error(error);
    if (body) outlet.drop(body);
    runGuarded(outer, () => {
      outlet.mount(marker, (ownCleanups, ownLeaves) => showCatch(error, ownCleanups, ownLeaves));
    });
  };

  cleanups.push(() => {
    done = true;
    outlet.disposeAll();
  });
  try {
    body = withGuard(fail, () => outlet.mount(marker, renderBody));
  } catch (error) {
    fail(error);
  }
  // An update during the first render can fail before the body is known here.
  if (done && body) outlet.drop(body);
}
