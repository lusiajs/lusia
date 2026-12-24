import type { Instance } from "lusiajs";
import { removeVersions, version } from "./versions.ts";

const mounted: Instance[] = [];

/** Compiles a component from its script and markup and mounts it on the page. */
export async function mountSource(
  script: string,
  markup: string,
): Promise<{ el: HTMLElement; detach: () => Promise<void> }> {
  const component = await version(
    // Test files share the module cache, so the name comes from the source.
    `Source${Bun.hash(script + markup)}`,
    `<script>\nimport { props, variable } from "lusiajs";\n${script}\n</script>\n${markup}`,
  );
  const el = document.body.appendChild(document.createElement("div"));
  const instance = component(el);
  mounted.push(instance);
  return { el, detach: () => instance.detach() };
}

export async function removeMounted(): Promise<void> {
  for (const instance of mounted.splice(0)) {
    await instance.detach();
    instance.root.remove();
  }
}

export const removeSources = removeVersions;

export const textOf = (el: Element): string => el.textContent!.replace(/\s+/g, " ").trim();

export const settled = () => new Promise((done) => setTimeout(done, 0));
