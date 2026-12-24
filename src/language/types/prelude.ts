/** The helpers the generated code calls. Added once to a program, as a global declaration file. */
export const TYPES_PRELUDE = `
import type { Animate, EVENT, EventOf } from "lusiajs";
declare global {
  interface __Live<T> { readonly value: T; get(): T }
  type __Value<T> = T extends __Live<infer V> ? V : T;
  type __Item<T> = __Value<T> extends infer L ? (L extends Iterable<infer E> ? E : never) : never;
  type __Props<P> = { [K in keyof P]?: P[K] | __Live<P[K]> };
  type __Listen = { view: typeof EVENT.VIEW; scroll: typeof EVENT.SCROLL; size: typeof EVENT.SIZE; "click-outside": typeof EVENT.CLICK_OUTSIDE };
  type __EventName<K> = K extends \`:\${infer N}\` ? (N extends keyof __Listen ? __Listen[N] : N) : K;
  type __PropsOf<C> = C extends { readonly __props: infer P } ? __Props<P> : Record<string, unknown>;
  type __Use = ((element: any) => unknown) | false | null | undefined;
  function __read<T>(value: T): __Value<T>;
  function __items<T>(list: T): __Item<T>[];
  function __index(): import("lusiajs").Variable<number>;
  function __range(...limits: (number | __Live<number>)[]): number[];
  function __object<T>(value: T): __Value<T>;
  function __event<K extends string>(handler: ((event: EventOf<__EventName<K>>) => unknown) | false | null | undefined): void;
  function __animate(value: Animate | object | false | null | undefined): void;
  function __use(value: __Use | readonly __Use[]): void;
  function __component<C>(component: C, props: __PropsOf<NonNullable<C>>): void;
}
`;
