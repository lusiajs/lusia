import type { LazySettings } from "#bun-plugin/children.ts";
import type { AnimateConfig } from "#runtime/animate/options/config.ts";
import type { Screens } from "#runtime/screen/screens.ts";
import type { LintRuleSettings } from "#language/lint/lint.ts";
import type { CacheSettings } from "./settings.ts";
import type { FallbackPages } from "./config-types.ts";

export type Command =
  | { name: "help" }
  | {
      name: "build";
      dir: string;
      /** The env file mode: production by default, or --mode. */
      mode: string;
      /** The LUSIA_PUBLIC_ values for this mode. The only values client code can read. */
      env: Record<string, string>;
      outdir: string;
      minify: boolean;
      routes: Record<string, string>;
      /** The loading and error page files. Each is optional. */
      fallbacks: FallbackPages;
      ssr: boolean;
      quiet: boolean;
      lazy: LazySettings;
      animate: AnimateConfig;
      screens?: Screens;
      cache: CacheSettings;
    }
  | {
      name: "dev";
      dir: string;
      /** The env file mode: dev by default, or --mode. */
      mode: string;
      env: Record<string, string>;
      port: number;
      /** Set by --port, $PORT or dev.port. A taken chosen port stops the dev server. */
      portChosen: boolean;
      quiet: boolean;
      lazy: LazySettings;
      animate: AnimateConfig;
      screens?: Screens;
      routes: Record<string, string>;
      /** The loading and error page files. Each is optional. */
      fallbacks: FallbackPages;
      cache: CacheSettings;
    }
  | {
      name: "clean";
      dir: string;
      quiet: boolean;
    }
  | {
      name: "format";
      paths: string[];
      check: boolean;
      quiet: boolean;
      cache: boolean;
      indentScriptAndStyle: boolean;
    }
  | { name: "check"; dir: string; quiet: boolean }
  | {
      name: "lint";
      paths: string[];
      fix: boolean;
      maxWarnings: number;
      quiet: boolean;
      rules: LintRuleSettings | undefined;
    };
