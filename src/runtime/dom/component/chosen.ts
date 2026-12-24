import { watch } from "../../variable/graph.ts";
import { runtimeError, withWhere } from "../../errors.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Mount } from "../blocks/mount.ts";
import { Outlet } from "../blocks/outlet.ts";
import { keepPlace } from "../hot/owner.ts";
import { childHost } from "./bind-component.ts";
import type { Bound, Component, Props, Slots } from "./component.ts";
import type { Leave } from "./leave.ts";

/** `<COMPONENT {current} />`: shows the component `read` gives, and swaps it when that updates. */
export function bindChosen(
  marker: Comment,
  read: () => unknown,
  props: Props,
  bound: Bound,
  cleanups: Cleanup[],
  leaves: Leave[],
  slots: Slots | undefined,
  inherited: string,
  where?: string,
): void {
  const outlet = new Outlet(leaves);
  const host = childHost(props, bound, slots, inherited);
  let shown: Component | null = null;
  let active: Mount | undefined;

  const place = keepPlace((component: Component, own: Cleanup[], ownLeaves: Leave[]) => {
    const fragment = document.createDocumentFragment();
    own.push(component.place(fragment, null, host, ownLeaves));
    return fragment;
  });

  cleanups.push(() => outlet.disposeAll());
  cleanups.push(
    watch(() => {
      const value = read();
      const component = withWhere(where, () => componentOf(value));
      if (component === shown) return;
      shown = component;
      if (active) outlet.retire(active);
      active = component
        ? outlet.mount(marker, (own, ownLeaves) => place(component, own, ownLeaves))
        : undefined;
    }),
  );
}

/** Nothing is shown for null, undefined and false. */
function componentOf(value: unknown): Component | null {
  if (value == null || value === false) return null;
  if (typeof value === "function" && "place" in value) return value as unknown as Component;
  throw runtimeError("L2092", { value: typeof value });
}
