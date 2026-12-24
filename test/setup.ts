import { GlobalRegistrator } from "@happy-dom/global-registrator";
import { plugin } from "bun";
import { lusia } from "lusiajs/bun-plugin";

GlobalRegistrator.register();
// happy-dom has no hit testing. Hash scrolling asks it for the header at the top edge.
document.elementsFromPoint ??= () => [];
plugin(lusia({ dev: true }));
