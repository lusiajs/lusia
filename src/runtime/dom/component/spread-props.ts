import { unwrap } from "../../variable/reactive.ts";
import type { Props } from "./component.ts";

/** Props written on the tag, or a read of a `{...object}`. */
export type PropSource = Props | (() => unknown);

/** Joins the props of a tag that has a `{...object}`. The last source that has a key gives its value. */
export function spreadProps(sources: PropSource[]): Props {
  const read = (key: string): unknown => {
    for (let i = sources.length - 1; i >= 0; i--) {
      const source = sources[i]!;
      if (typeof source !== "function") {
        if (Object.hasOwn(source, key)) return source[key]!();
        continue;
      }
      const values = source() as Record<string, unknown> | null | undefined;
      if (values != null && Object.hasOwn(values, key)) return unwrap(values[key]);
    }
    return undefined;
  };
  return new Proxy({} as Props, { get: (_, key) => () => read(String(key)) });
}
