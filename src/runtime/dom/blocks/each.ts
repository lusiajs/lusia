import { untrack, watch } from "../../variable/graph.ts";
import { keepScope } from "../../config/scope.ts";
import { inRow, keepPlace } from "../hot/owner.ts";
import { variable, type Variable } from "../../variable/variable.ts";
import { runtimeError, withWhere } from "../../errors.ts";
import type { Cleanup } from "../template/bindings.ts";
import type { Leave } from "../component/leave.ts";
import { renderOrClean } from "./clean.ts";
import { mountBefore, moveBefore, type Mount } from "./mount.ts";
import { Outlet } from "./outlet.ts";
import { rowsThatStay } from "./stay.ts";

export type RowRender = (
  item: Variable<unknown>,
  index: Variable<number> | undefined,
  cleanups: Cleanup[],
  leaves: Leave[],
) => DocumentFragment;

export interface EachSpec {
  read: () => unknown;
  render: RowRender;
  /** Defaults to the item itself. The key sees the index as a number. */
  key?: (item: unknown, index: number) => unknown;
  indexed: boolean;
  where?: string;
}

type KeyedRender = (key: unknown, ...args: Parameters<RowRender>) => DocumentFragment;
export type KeyedSpec = Omit<EachSpec, "render"> & { render: KeyedRender };

export interface Row extends Mount {
  item: Variable<unknown>;
  key: unknown;
  index: Variable<number> | undefined;
  /** Its index the last time the rows were placed, or -1 when that is unknown. */
  place: number;
}

export function listOf(value: unknown): readonly unknown[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : Array.from(value as Iterable<unknown>);
}

/** Reads the old places and clears them, so a render that throws half way makes the next update place every row again. */
function takePlaces(plan: readonly (Row | undefined)[]): Int32Array {
  const places = new Int32Array(plan.length);
  for (let i = 0; i < plan.length; i++) {
    const row = plan[i];
    places[i] = row ? row.place : -1;
    if (row) row.place = -1;
  }
  return places;
}

/** Keyed rows between a marker and the nodes that follow it. A row with the same key is kept: it moves and takes the new item. */
export class EachBlock {
  /** The rows on the page, in order. */
  rows: readonly Row[] = [];
  private readonly outlet: Outlet;

  constructor(
    private readonly marker: Comment,
    private readonly spec: KeyedSpec,
    leaves: Leave[],
  ) {
    this.outlet = new Outlet(leaves);
  }

  /** `first` is the place of the first item in the whole list, when only a part of it is shown. */
  update(items: readonly unknown[], first = 0, playsLeave = true): void {
    untrack(() => withWhere(this.spec.where, () => this.reconcile(items, first, playsLeave)));
  }

  dispose(): void {
    this.outlet.disposeAll();
  }

  keyOf(item: unknown, index: number): unknown {
    return this.spec.key ? this.spec.key(item, index) : item;
  }

  private reconcile(items: readonly unknown[], first: number, playsLeave: boolean): void {
    const reusable = new Map<unknown, Row>();
    for (const row of this.rows) reusable.set(row.key, row);
    const seen = new Set<unknown>();
    const keys: unknown[] = new Array(items.length);
    const plan: (Row | undefined)[] = new Array(items.length);
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const key = this.keyOf(item, first + i);
      if (seen.has(key)) throw runtimeError("L2041", { key: String(key) });
      seen.add(key);
      keys[i] = key;
      const row = reusable.get(key);
      reusable.delete(key);
      if (row && row.item.peek() !== item) row.item.value = item;
      plan[i] = row;
    }
    for (const row of reusable.values()) {
      if (playsLeave) this.outlet.retire(row);
      else this.outlet.drop(row);
    }
    this.place(items, keys, plan, first);
  }

  /** Walks from the end so each row is placed before the row that follows it. */
  private place(
    items: readonly unknown[],
    keys: unknown[],
    plan: (Row | undefined)[],
    first: number,
  ): void {
    const next: Row[] = new Array(items.length);
    const stays = rowsThatStay(takePlaces(plan));
    let anchor: Node = this.marker;
    for (let i = items.length - 1; i >= 0; i--) {
      const kept = plan[i];
      const row = kept
        ? this.keep(kept, first + i, stays[i] === 1, anchor)
        : this.create(items[i], keys[i], first + i, anchor);
      next[i] = row;
      anchor = row.start;
    }
    for (let i = 0; i < next.length; i++) next[i]!.place = i;
    this.rows = next;
  }

  private keep(row: Row, index: number, stays: boolean, anchor: Node): Row {
    if (row.index) row.index.value = index;
    if (!stays) moveBefore(row, anchor);
    return row;
  }

  private create(item: unknown, key: unknown, index: number, anchor: Node): Row {
    const cleanups: Cleanup[] = [];
    const leaves: Leave[] = [];
    const indexVariable = this.spec.indexed ? variable(index) : undefined;
    const itemVariable = variable(item);
    const fragment = renderOrClean(cleanups, () =>
      this.spec.render(key, itemVariable, indexVariable, cleanups, leaves),
    );
    const row: Row = {
      ...mountBefore(anchor, fragment, cleanups, leaves),
      item: itemVariable,
      key,
      index: indexVariable,
      place: -1,
    };
    this.outlet.track(row);
    return row;
  }
}

/** Keeps a row's item local current, so its event handlers see the item the row now shows. */
export function followItem(item: Variable<unknown>, assign: (value: unknown) => void): Cleanup {
  return watch(() => assign(item.value));
}

/** Rows render again later, so they keep the scope and the place the EACH was made in. */
export function keyedSpec(spec: EachSpec): KeyedSpec {
  const render = keepPlace(
    keepScope((key: unknown, ...args: Parameters<RowRender>) =>
      inRow(key, () => spec.render(...args)),
    ),
  );
  return { ...spec, render };
}

/** Renders one row per item. The list is read in a watch, so a new array or variable value reconciles the rows. */
export function bindEach(
  marker: Comment,
  spec: EachSpec,
  cleanups: Cleanup[],
  leaves: Leave[],
): void {
  const block = new EachBlock(marker, keyedSpec(spec), leaves);
  cleanups.push(() => block.dispose());
  cleanups.push(watch(() => block.update(listOf(spec.read()))));
}
