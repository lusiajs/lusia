import { watch } from "../../variable/graph.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Leave } from "../component/leave.ts";
import { Outlet, type BodyRender } from "./outlet.ts";
import type { Mount } from "./mount.ts";
import { keepScope } from "../../config/scope.ts";
import { keepPlace } from "../hot/owner.ts";

export interface IfBranch {
  /** Missing for ELSE. */
  test?: () => unknown;
  render: BodyRender;
}

function pickBranch(branches: IfBranch[]): number {
  for (let i = 0; i < branches.length; i++) {
    const test = branches[i]!.test;
    if (!test || test()) return i;
  }
  return -1;
}

/** Shows one branch at a time. The old branch plays its leave animations while the new one is inserted. */
export function bindIf(
  marker: Comment,
  branches: IfBranch[],
  cleanups: Cleanup[],
  leaves: Leave[],
): void {
  const outlet = new Outlet(leaves);
  const scoped = branches.map(withKeptScope);
  let active: Mount | undefined;
  let activeIndex = -1;
  cleanups.push(() => outlet.disposeAll());
  cleanups.push(
    watch(() => {
      const index = pickBranch(scoped);
      if (index === activeIndex) return;
      activeIndex = index;
      if (active) outlet.retire(active);
      active = index === -1 ? undefined : outlet.mount(marker, scoped[index]!.render);
    }),
  );
}

function withKeptScope(branch: IfBranch): IfBranch {
  return { test: branch.test, render: keepPlace(keepScope(branch.render)) };
}
