import type * as TypeScript from "typescript";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { compilerOptions, type TypeScriptModule } from "../lint/class-imports.ts";
import { toIssue, type TypeIssue } from "./type-issue.ts";
import { typedPath, TypeFiles } from "./type-files.ts";

const LUSIA_TYPES = fileURLToPath(new URL("../../../lusia.d.ts", import.meta.url));

export interface CheckResult {
  issues: TypeIssue[];
  parseErrors: TypeFiles["errors"];
  /** The checked files: the components and the project's own TypeScript files. */
  count: number;
}

/** Type checks the components, and the TypeScript files of the project's tsconfig. */
export function checkTypes(
  ts: TypeScriptModule,
  directory: string,
  components: string[],
): CheckResult {
  const project = readProject(ts, directory);
  const files = new TypeFiles(directory);
  const roots = [...components.map(typedPath), ...project.files, LUSIA_TYPES, files.preludePath];
  const program = ts.createProgram(roots, project.options, createHost(ts, project.options, files));
  const checked = program
    .getSourceFiles()
    .filter((file) => isChecked(file.fileName, components, project.files, files));
  const issues = checked.flatMap((file) =>
    [...program.getSyntacticDiagnostics(file), ...program.getSemanticDiagnostics(file)].flatMap(
      (diagnostic) => toIssue(ts, diagnostic, files) ?? [],
    ),
  );
  return { issues, parseErrors: files.errors, count: checked.length };
}

function isChecked(
  path: string,
  components: string[],
  projectFiles: string[],
  files: TypeFiles,
): boolean {
  if (files.component(path)) return components.includes(path.slice(0, -".ts".length));
  return projectFiles.includes(path);
}

interface Project {
  options: TypeScript.CompilerOptions;
  files: string[];
}

/** The project's own tsconfig, with the settings that a check without output needs. */
function readProject(ts: TypeScriptModule, directory: string): Project {
  const defaults = {
    ...compilerOptions(ts),
    lib: ["lib.esnext.d.ts", "lib.dom.d.ts", "lib.dom.iterable.d.ts"],
  };
  const path = ts.findConfigFile(directory, ts.sys.fileExists);
  if (path === undefined) return { options: defaults, files: [] };
  const { config } = ts.readConfigFile(path, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config ?? {}, ts.sys, dirname(path));
  const forced = {
    noEmit: true,
    allowImportingTsExtensions: true,
    skipLibCheck: true,
    incremental: false,
    composite: false,
    tsBuildInfoFile: undefined,
  };
  return {
    options: { ...defaults, ...parsed.options, ...forced },
    files: parsed.fileNames.filter(
      (file) => !file.endsWith(".d.ts") && file.startsWith(join(directory, sep)),
    ),
  };
}

function createHost(
  ts: TypeScriptModule,
  options: TypeScript.CompilerOptions,
  files: TypeFiles,
): TypeScript.CompilerHost {
  const host = ts.createCompilerHost(options);
  const { fileExists, readFile } = host;
  host.fileExists = (path) => files.exists(path) || fileExists(path);
  host.readFile = (path) => files.read(path) ?? readFile(path);
  host.getSourceFile = (path, languageVersion) => {
    const text = host.readFile(path);
    return text === undefined ? undefined : ts.createSourceFile(path, text, languageVersion);
  };
  return host;
}
