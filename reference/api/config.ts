import type { ApiEntry } from "./types.ts";

export const configEntries: ApiEntry[] = [
  {
    id: "load-env",
    name: "loadEnv()",
    kind: "function",
    group: "basics",
    signature: "loadEnv(mode: string, dir: string, prefix?: string): Record<string, string>",
    summary: "Reads the public env values for a mode, for use in lusia.config.",
    bullets: [
      "Reads .env, .env.local, .env.MODE and .env.MODE.local from dir. A later file wins. A shell value wins over every file.",
      "Returns only names that start with LUSIA_PUBLIC_, or with prefix when you pass one.",
      "lusia build and lusia dev read the same files. Pass --mode to pick MODE: production for build, dev for dev.",
    ],
    example: `import { defineConfig, loadEnv } from "lusiajs/config";\n\nconst env = loadEnv("staging", import.meta.dir);\n\nexport default defineConfig({ outdir: env.LUSIA_PUBLIC_OUT ?? "dist" });`,
  },
  {
    id: "set-config",
    name: "setConfig()",
    kind: "function",
    group: "motion",
    signature: "setConfig(config: RuntimeConfig, reach?: ConfigScope): void",
    summary: "Sets runtime settings for a component, or for the whole app.",
    bullets: [
      'config takes animate and lazy.prefetch ("none" also stops loading a page when its link is hovered). Build-only keys, such as outdir, throw L2072: put them in lusia.config.',
      "Reach is one of the three SCOPE values. TREE is the default. See SCOPE for what each one covers.",
      "TREE and SCOPED go at the top of a component script. GLOBAL goes in onAttach, onDetach or a function. Elsewhere they throw L2075 or L2076.",
      "Settings are fixed when an element binds: a later setConfig does not change that element. Nearest wins: a component beats SCOPE.GLOBAL, which beats lusia.config.",
      "setAnimateDefault() was removed. Use setConfig({ animate: { ease, duration } }, SCOPE.GLOBAL) in onAttach or a function.",
    ],
    example: `<script>\n  import { onAttach, setConfig, SCOPE } from "lusiajs";\n\n  setConfig({ animate: { attach: { animateSpace: true } }, lazy: { prefetch: "view" } });\n\n  onAttach(() => {\n    setConfig({ animate: { duration: 400 } }, SCOPE.GLOBAL);\n  });\n</script>`,
    parameters: [
      { name: "config", summary: "The settings: animate and lazy." },
      {
        name: "reach",
        summary: "SCOPE.TREE by default. SCOPE.SCOPED or SCOPE.GLOBAL for the other reaches.",
      },
    ],
  },
  {
    id: "scope",
    name: "SCOPE",
    kind: "value",
    group: "motion",
    signature:
      'const SCOPE: { readonly SCOPED: "scoped"; readonly TREE: "tree"; readonly GLOBAL: "global" }',
    summary: "How far a setConfig call reaches.",
    bullets: [
      "SCOPED: this component's own markup, including its IF and EACH blocks. Not child components. Call it at the top of the script.",
      "TREE: this component and every component rendered inside it. Call it at the top of the script.",
      "GLOBAL: the whole app, until the page ends. Call it in onAttach, onDetach or a function, not at the top of a script.",
    ],
    example: `import { setConfig, SCOPE } from "lusiajs";\n\nsetConfig({ animate: { duration: 200 } }, SCOPE.SCOPED);`,
    members: [
      { name: "SCOPED", summary: "This component's own markup only." },
      { name: "TREE", default: true, summary: "This component and everything inside it." },
      { name: "GLOBAL", summary: "The whole app, set from onAttach, onDetach or a function." },
    ],
  },
];
