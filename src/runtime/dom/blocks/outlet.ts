import { leaveThen, type Leave } from "../component/leave.ts";
import type { Cleanup } from "../template/bindings.ts";
import { untrack } from "../../variable/graph.ts";
import { renderOrClean } from "./clean.ts";
import { disposeMount, mountBefore, type Mount } from "./mount.ts";

export type BodyRender = (cleanups: Cleanup[], leaves: Leave[]) => DocumentFragment;

async function leaveMount(mount: Mount): Promise<void> {
  await Promise.all(mount.leaves.map((leave) => leave()));
}

// Removed mounts play their leaves first. Blocks without leaves stay synchronous.
export class Outlet {
  private readonly live = new Set<Mount>();
  private readonly leavingDone = new Set<Promise<void>>();
  private hooked = false;

  constructor(private readonly parentLeaves: Leave[]) {}

  /** Renders a block body and places it before `marker`. */
  mount(marker: Node, render: BodyRender): Mount {
    const cleanups: Cleanup[] = [];
    const leaves: Leave[] = [];
    const fragment = untrack(() => renderOrClean(cleanups, () => render(cleanups, leaves)));
    const mounted = mountBefore(marker, fragment, cleanups, leaves);
    this.track(mounted);
    return mounted;
  }

  track(mount: Mount): void {
    this.live.add(mount);
    if (!this.hooked && mount.leaves.length > 0) this.hookParent();
  }

  /** Removes a mount at once, without its leave animations. */
  drop(mount: Mount): void {
    this.live.delete(mount);
    disposeMount(mount);
  }

  retire(mount: Mount): void {
    this.live.delete(mount);
    if (mount.leaves.length === 0) {
      disposeMount(mount);
      return;
    }
    const done = leaveThen(mount.leaves, () => disposeMount(mount));
    this.leavingDone.add(done);
    void done.then(() => {
      this.leavingDone.delete(done);
    });
  }

  disposeAll(): void {
    for (const mount of this.live) disposeMount(mount);
    this.live.clear();
  }

  private hookParent(): void {
    this.hooked = true;
    this.parentLeaves.push(async () => {
      await Promise.all([...this.live].map(leaveMount));
      await Promise.all(this.leavingDone);
    });
  }
}
