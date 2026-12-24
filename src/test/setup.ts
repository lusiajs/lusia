import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { afterEach } from "bun:test";
import { lusia } from "#bun-plugin/index.ts";
import { fixHappyDom } from "./dom-fixes.ts";
import { removeAllPages } from "./pages.ts";

GlobalRegistrator.register();
fixHappyDom();
plugin(lusia({ dev: true }));
// Here, not in index.ts: bun only runs an afterEach for the test file that first loaded its module.
afterEach(removeAllPages);
