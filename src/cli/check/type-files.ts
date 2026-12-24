import { readFileSync } from "node:fs";
import { join } from "node:path";
import { LusiaError } from "#compiler/errors/error.ts";
import { componentTypes, type ComponentTypes } from "#language/types/component-types.ts";
import { TYPES_PRELUDE } from "#language/types/prelude.ts";

const TYPED = ".lusia.ts";
const PRELUDE_NAME = "__lusia-check.d.ts";

export interface TypedComponent extends ComponentTypes {
  source: string;
}

/** The generated TypeScript files, made when TypeScript first asks for them. */
export class TypeFiles {
  readonly preludePath: string;
  /** The components that do not parse. They count as `any` for their parents. */
  readonly errors = new Map<string, { error: LusiaError; source: string }>();
  private readonly components = new Map<string, TypedComponent | undefined>();

  constructor(directory: string) {
    this.preludePath = join(directory, PRELUDE_NAME);
  }

  exists(path: string): boolean {
    return this.read(path) !== undefined;
  }

  read(path: string): string | undefined {
    if (path === this.preludePath) return TYPES_PRELUDE;
    return this.component(path)?.text;
  }

  component(path: string): TypedComponent | undefined {
    if (!path.endsWith(TYPED)) return undefined;
    if (!this.components.has(path)) this.components.set(path, this.load(componentPath(path)));
    return this.components.get(path);
  }

  private load(file: string): TypedComponent | undefined {
    const source = readOrUndefined(file);
    if (source === undefined) return undefined;
    try {
      return { ...componentTypes(source, file), source };
    } catch (error) {
      if (!(error instanceof LusiaError)) throw error;
      this.errors.set(file, { error, source });
      return {
        text: "declare const component: any;\nexport default component;\n",
        spans: [],
        source,
      };
    }
  }
}

export function typedPath(file: string): string {
  return `${file}.ts`;
}

/** The `.lusia` file behind a generated one. */
export function componentPath(path: string): string {
  return path.slice(0, -".ts".length);
}

function readOrUndefined(file: string): string | undefined {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return undefined;
  }
}
