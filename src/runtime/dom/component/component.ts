import type { Variable } from "../../variable/variable.ts";
import type { Cleanup } from "../template/bindings.ts";
import { treeClassesOf } from "../template/classes.ts";
import { leaveThen, type Leave } from "./leave.ts";
import { injectStyle } from "./styles.ts";
import { collectAttachHooks, runAttach, type AttachHook } from "./lifecycle.ts";
import { attachHead } from "./head.ts";
import { runtimeError } from "../../errors.ts";
import { childScope, currentScope, inScope, keepScope, type Scope } from "../../config/scope.ts";
import { isServerRender } from "../../ssr/flag.ts";
import { placeSkipped } from "../../ssr/skip.ts";

export type Props = Record<string, () => unknown>;

/** The children a parent gave a component. `<CONTENT />` places them; they render in the parent's scope. */
export type Slot = (cleanups: Cleanup[], leaves: Leave[]) => DocumentFragment;

type Bound = Record<string, Variable<unknown>>;

export interface Host {
  scope?: Scope;
  props: Props;
  bound: Bound;
  content?: Slot;
  /** Tree classes of the ancestors, space-separated. The component's elements carry them. */
  inherited: string;
  /** The <head> nodes of the last render. The head option reads them. */
  head?: DocumentFragment;
}

export interface ComponentOptions {
  head?: Render;
  /** Set by <NO_SSR />: a server render skips the component and shows `fallback` instead. */
  noSsr?: boolean;
  fallback?: Component;
}

export interface Rendered {
  fragment: DocumentFragment;
  attachHooks: AttachHook[];
}

export type Render = (cleanups: Cleanup[], leaves: Leave[], host: Host) => DocumentFragment;

export interface Instance {
  root: Element;
  /** Resolves once the leave animations have finished and the nodes are removed. */
  detach(): Promise<void>;
}

export interface Component {
  (target: Element, props?: Props): Instance;
  readonly place: (parent: Node, anchor: Node | null, host: Host, leaves: Leave[]) => Cleanup;
}

let currentHost: Host | null = null;
let currentCleanups: Cleanup[] | null = null;

export function currentComponentHost(): Host {
  if (!currentHost) throw runtimeError("L2040");
  return currentHost;
}

/** The cleanups of the component being rendered, or null outside a component's script. */
export function currentComponentCleanups(): Cleanup[] | null {
  return currentCleanups;
}

export function renderWith(
  render: Render,
  host: Host,
  cleanups: Cleanup[],
  leaves: Leave[],
): Rendered {
  const attachHooks: AttachHook[] = [];
  const fragment = collectAttachHooks(attachHooks, () =>
    renderScript(render, host, cleanups, leaves),
  );
  return { fragment, attachHooks };
}

function renderScript(
  render: Render,
  host: Host,
  cleanups: Cleanup[],
  leaves: Leave[],
): DocumentFragment {
  const previousHost = currentHost;
  const previousCleanups = currentCleanups;
  currentHost = host;
  currentCleanups = cleanups;
  try {
    return inScope(childScope(host.scope), () => render(cleanups, leaves, host));
  } finally {
    currentHost = previousHost;
    currentCleanups = previousCleanups;
  }
}

export type Place = Component["place"];

/** Builds the callable form of a component from its `place`. Used by compiled components and by lazy. */
export function componentFrom(place: Place): Component {
  const component = (target: Element, props: Props = {}): Instance => {
    const leaves: Leave[] = [];
    const inherited = treeClassesOf(target);
    const remove = place(target, null, { props, bound: {}, inherited }, leaves);
    return { root: target, detach: () => leaveThen(leaves, remove) };
  };
  return Object.assign(component, { place });
}

export function defineComponent(
  id: string,
  css: string,
  render: Render,
  options: ComponentOptions = {},
): Component {
  return componentFrom((parent, anchor, host, leaves) => {
    if (options.noSsr && isServerRender()) {
      return placeSkipped(options.fallback, parent, anchor, host, leaves);
    }
    injectStyle(id, css);
    const cleanups: Cleanup[] = [];
    let nodes: ChildNode[] = [];
    const remove = (): void => {
      for (const cleanup of cleanups) cleanup();
      for (const node of nodes) node.remove();
    };
    try {
      const { fragment, attachHooks } = renderWith(render, host, cleanups, leaves);
      nodes = [...fragment.childNodes];
      parent.insertBefore(fragment, anchor);
      runAttach(attachHooks, parent, cleanups);
      attachHead(options.head, host, cleanups, leaves);
    } catch (error) {
      remove();
      throw error;
    }
    return remove;
  });
}

/** A child's leave animations join the parent's list, so the parent waits for them too. */
export function bindComponent(
  marker: Node,
  component: Component,
  props: Props,
  bound: Bound,
  cleanups: Cleanup[],
  leaves: Leave[],
  content: Slot | undefined,
  inherited: string,
): void {
  const host: Host = {
    props,
    bound,
    content: content && keepScope(content),
    scope: currentScope(),
    inherited,
  };
  cleanups.push(component.place(marker.parentNode!, marker, host, leaves));
  (marker as ChildNode).remove();
}
