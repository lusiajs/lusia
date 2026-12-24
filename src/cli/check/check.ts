import { resolve } from "node:path";
import { UsageError } from "../args/usage-error.ts";
import { collectFiles } from "../files.ts";
import { formatError } from "../format/format-error.ts";
import { ANSI, colorEnabled, paint } from "../log/color.ts";
import { loadTypeScript } from "../utils/load-typescript.ts";
import { displayPath } from "../utils/display-path.ts";
import { checkTypes } from "./type-check.ts";
import type { TypeIssue } from "./type-issue.ts";

export interface CheckOptions {
  dir: string;
  quiet: boolean;
}

export async function runCheck({ dir, quiet }: CheckOptions): Promise<number> {
  const ts = await loadTypeScript();
  if (!ts) throw new UsageError("lusia check needs TypeScript. Add it with: bun add -d typescript");
  const directory = resolve(dir);
  const color = colorEnabled();
  const { issues, parseErrors, count } = checkTypes(ts, directory, await collectFiles([directory]));
  for (const { error, source } of parseErrors.values()) {
    process.stderr.write(`${formatError(error, source, color)}\n`);
  }
  for (const issue of issues) process.stdout.write(`${formatIssue(issue, color)}\n`);
  const errors = issues.length + parseErrors.size;
  if (!quiet) process.stdout.write(`${summary(count, errors)}\n`);
  return errors > 0 ? 1 : 0;
}

function formatIssue({ file, line, column, code, message }: TypeIssue, color: boolean): string {
  const place = `${displayPath(file)}:${line}:${column}`;
  const detail = `TS${code}: ${message}`;
  if (!color) return `${place} error ${detail}`;
  return `${paint(place, ANSI.cyan)} ${paint("error", ANSI.red)} ${detail}`;
}

function summary(count: number, errors: number): string {
  const files = `${count} ${count === 1 ? "file" : "files"} checked`;
  if (errors === 0) return `${files}, no type errors.`;
  return `${files}: ${errors} ${errors === 1 ? "error" : "errors"}.`;
}
