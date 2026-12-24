import type { TypeScriptModule } from "../lint/class-imports.ts";

/** TypeScript is an optional peer, so it can be missing. */
export async function loadTypeScript(): Promise<TypeScriptModule | undefined> {
  try {
    const module = await import("typescript");
    return (module as { default?: TypeScriptModule }).default ?? module;
  } catch {
    return undefined;
  }
}
