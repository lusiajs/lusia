import { scrollToHash } from "../../../../src/runtime/router/scroll.ts";

// Mirrors location.ts: a popstate calls scrollToHash after the scroll module has seen it.
Object.assign(window, { lusiaScroll: { scrollToHash } });
window.addEventListener("popstate", () => scrollToHash());
