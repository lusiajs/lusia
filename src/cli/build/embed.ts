import { relative, join, resolve } from "node:path";
import { parse } from "#compiler/parse/sections.ts";
import { collectFiles } from "../files.ts";
import { renderRoute } from "./ssr/render-route.ts";
import type { RenderResult, RenderSettings } from "./ssr/types.ts";

export interface EmbedOptions {
  dir: string;
  outdir: string;
  settings: RenderSettings;
  env: Record<string, string>;
}

const BODY_OPEN = /<body[^>]*>/i;

/** Writes the component that has <OPTIONS embed /> into index.html, so it shows before any JavaScript loads. */
export async function writeEmbed({ dir, outdir, settings, env }: EmbedOptions): Promise<void> {
  const file = await findEmbed(dir, outdir);
  if (!file) return;
  const result = await renderRoute({
    route: "/",
    urlPath: "/",
    pages: { "/": file },
    settings,
    env,
  });
  const indexPath = join(outdir, "index.html");
  const source = await Bun.file(indexPath).text();
  await Bun.write(indexPath, withEmbed(source, result));
}

/** The runtime removes the whole element when the app attaches, with the styles in it. */
export function withEmbed(source: string, { body, styles }: RenderResult): string {
  const css = styles.map((style) => style.css).join("\n");
  const style = css === "" ? "" : `<style>${css}</style>`;
  const embed = `<div data-lusia-embed>${style}${body}</div>`;
  if (!BODY_OPEN.test(source)) return source + embed;
  return source.replace(BODY_OPEN, (open) => open + embed);
}

async function findEmbed(dir: string, outdir: string): Promise<string | undefined> {
  const output = resolve(outdir);
  const files = (await collectFiles([dir])).filter((file) => !file.startsWith(output));
  const found: string[] = [];
  for (const file of files) {
    const source = await Bun.file(file).text();
    if (source.includes("<OPTIONS") && parse(source, file).options.embed) found.push(file);
  }
  if (found.length > 1) {
    const names = found.map((file) => relative(dir, file)).join(" and ");
    throw new Error(`Only one component can have <OPTIONS embed />. Found it in ${names}.`);
  }
  return found[0];
}
