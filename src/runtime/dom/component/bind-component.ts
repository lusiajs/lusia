import { currentScope, keepScope } from "../../config/scope.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Bound, Component, Host, Props, Slot, Slots } from "./component.ts";
import type { Leave } from "./leave.ts";

/** The host of a child component. Its slots render in the scope of the parent that is rendering now. */
export function childHost(
  props: Props,
  bound: Bound,
  slots: Slots | undefined,
  inherited: string,
): Host {
  return {
    props,
    bound,
    content: slots?.content && keepScope(slots.content),
    parts: slots?.parts && keepPartScopes(slots.parts),
    scope: currentScope(),
    inherited,
  };
}

function keepPartScopes(parts: Record<string, Slot>): Record<string, Slot> {
  const kept = Object.entries(parts).map(([id, slot]) => [id, keepScope(slot)]);
  return Object.fromEntries(kept);
}

/** A child's leave animations join the parent's list, so the parent waits for them too. */
export function bindComponent(
  marker: Node,
  component: Component,
  props: Props,
  bound: Bound,
  cleanups: Cleanup[],
  leaves: Leave[],
  slots: Slots | undefined,
  inherited: string,
): void {
  const host = childHost(props, bound, slots, inherited);
  cleanups.push(component.place(marker.parentNode!, marker, host, leaves));
  (marker as ChildNode).remove();
}
