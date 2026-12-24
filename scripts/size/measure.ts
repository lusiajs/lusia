import { mkdir, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { runBuild } from "#cli/build/build.ts";
import { fileRows } from "#cli/build/report.ts";
import { cacheOf, lazyOf } from "#cli/args/settings.ts";
import { countJs } from "./count.ts";
import { appFiles } from "./app-files.ts";
import type { SizeFeature, SizeMeasure } from "./types.ts";

/** Builds the features one after another, since the machine is shared. Each app goes in its own folder under workRoot. */
export async function measureFeatures(
  features: SizeFeature[],
  workRoot: string,
): Promise<SizeMeasure[]> {
  await rm(workRoot, { recursive: true, force: true });
  const measures: SizeMeasure[] = [];
  for (const feature of features) {
    measures.push({ name: feature.name, ...(await measureFeature(feature, workRoot)) });
  }
  return measures;
}

async function measureFeature(
  feature: SizeFeature,
  workRoot: string,
): Promise<Omit<SizeMeasure, "name">> {
  const appDir = join(workRoot, folderName(feature.name), "app");
  const outdir = join(workRoot, folderName(feature.name), "dist");
  for (const [path, content] of Object.entries(appFiles(feature))) {
    await mkdir(dirname(join(appDir, path)), { recursive: true });
    await writeFile(join(appDir, path), content);
  }
  const code = await runBuild({
    dir: appDir,
    outdir,
    minify: true,
    cache: cacheOf({}, true),
    lazy: lazyOf({}),
    routes: feature.routes,
    ssr: false,
    quiet: true,
  });
  if (code !== 0) throw new Error(`the "${feature.name}" app did not build`);
  return countJs(await fileRows(outdir));
}

function folderName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}
