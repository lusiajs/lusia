import { keepScope } from "../../config/scope.ts";
import { runtimeError, withWhere } from "../../errors.ts";
import { isServerRender } from "../../ssr/flag.ts";
import { currentGuard, runGuarded } from "../../variable/guard.ts";
import { watch } from "../../variable/graph.ts";
import type { Leave } from "../component/leave.ts";
import { keepPlace } from "../hot/owner.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Mount } from "./mount.ts";
import { Outlet, type BodyRender } from "./outlet.ts";

/** `<PORTAL target="body">`: places the body at the end of another element. A server render skips it. */
export function bindPortal(
  _marker: Comment,
  readTarget: () => unknown,
  render: BodyRender,
  cleanups: Cleanup[],
  leaves: Leave[],
  where?: string,
): void {
  if (isServerRender()) return;
  const outlet = new Outlet(leaves);
  const renderBody = keepPlace(keepScope(render));
  const guard = currentGuard();
  let shown: Element | null = null;
  let active: Mount | undefined;
  let latest: unknown;
  let removed = false;

  const showIn = (target: Element | null): void => {
    if (target === shown) return;
    shown = target;
    if (active) outlet.retire(active);
    active = target ? mountAtEnd(outlet, target, renderBody) : undefined;
  };

  // The target can be part of the page that is rendering now, so a missing one is looked up again.
  const retry = (value: unknown): void => {
    if (removed || value !== latest) return;
    runGuarded(guard, () => {
      const target = withWhere(where, () => findTarget(value));
      if (target === undefined) {
        throw withWhere(where, () => runtimeError("L2093", { target: String(value) }));
      }
      showIn(target);
    });
  };

  cleanups.push(() => {
    removed = true;
    outlet.disposeAll();
  });
  cleanups.push(
    watch(() => {
      const value = readTarget();
      latest = value;
      const target = withWhere(where, () => findTarget(value));
      if (target === undefined) queueMicrotask(() => retry(value));
      else showIn(target);
    }),
  );
}

function mountAtEnd(outlet: Outlet, target: Element, render: BodyRender): Mount {
  const end = target.appendChild(document.createComment(""));
  try {
    return outlet.mount(end, render);
  } finally {
    end.remove();
  }
}

/** null means show nothing. undefined means no element matches the selector. */
function findTarget(value: unknown): Element | null | undefined {
  if (value == null || value === false) return null;
  if (value instanceof Element) return value;
  if (typeof value === "string") return document.querySelector(value) ?? undefined;
  throw runtimeError("L2096", { value: typeof value });
}
