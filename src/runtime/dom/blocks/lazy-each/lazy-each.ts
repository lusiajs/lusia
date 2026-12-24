import { runGuarded, currentGuard } from "../../../variable/guard.ts";
import { untrack, watch } from "../../../variable/graph.ts";
import { isServerRender } from "../../../ssr/flag.ts";
import type { Cleanup } from "../../template/bindings.ts";
import type { Leave } from "../../component/leave.ts";
import { EachBlock, keyedSpec, listOf, type EachSpec } from "../each.ts";
import { LazyRows } from "./lazy-rows.ts";

/** `<EACH {rows} as={row} lazy>`: creates only the rows near the screen, and measures them itself. */
export function bindLazyEach(
  marker: Comment,
  spec: EachSpec,
  cleanups: Cleanup[],
  leaves: Leave[],
): void {
  // Without a key the place is the key, since two rows can hold the same value.
  const keyed = keyedSpec({ ...spec, key: spec.key ?? ((_, index) => index) });
  const block = new EachBlock(marker, keyed, leaves);
  const rows = new LazyRows(marker, block);
  cleanups.push(() => {
    rows.stop();
    block.dispose();
  });
  cleanups.push(
    watch(() => {
      const items = listOf(spec.read());
      untrack(() => rows.setItems(items));
    }),
  );
  if (isServerRender()) return;
  const guard = currentGuard();
  rows.start((update) => runGuarded(guard, update));
}
