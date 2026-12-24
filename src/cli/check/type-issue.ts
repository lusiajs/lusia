import type * as TypeScript from "typescript";
import { columnAt, lineAt } from "#compiler/utils/position.ts";
import { sourceOffset } from "#language/types/typed-code.ts";
import { findPropsCall } from "#language/parse/props.ts";
import { scriptText, type TypeScriptModule } from "../lint/class-imports.ts";
import { componentPath, type TypedComponent, type TypeFiles } from "./type-files.ts";

export interface TypeIssue {
  file: string;
  line: number;
  column: number;
  code: number;
  message: string;
}

/** Unused names. The markup is written into a function that nothing calls, so these are not reliable. */
const UNUSED = new Set([6133, 6138, 6192, 6196, 6198, 6199, 6205]);
const WRITE_TO_CONST = 2588;

export function toIssue(
  ts: TypeScriptModule,
  diagnostic: TypeScript.Diagnostic,
  files: TypeFiles,
): TypeIssue | undefined {
  const { file, start } = diagnostic;
  if (!file || start === undefined) return undefined;
  const message = ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n");
  const component = files.component(file.fileName);
  const { code } = diagnostic;
  if (!component) return issueAt(file.fileName, file.text, start, code, message);
  if (UNUSED.has(code)) return undefined;
  if (code === WRITE_TO_CONST && isPropWrite(component, file.text, start)) return undefined;
  const offset = sourceOffset(component.spans, start) ?? nextOffset(component, start);
  if (offset === undefined) return undefined;
  return issueAt(componentPath(file.fileName), component.source, offset, code, message);
}

function issueAt(
  file: string,
  text: string,
  offset: number,
  code: number,
  message: string,
): TypeIssue {
  return { file, line: lineAt(text, offset), column: columnAt(text, offset), code, message };
}

/** A prop taken out of props() is a const for TypeScript, but a component may write a bound prop. */
function isPropWrite({ source }: TypedComponent, text: string, start: number): boolean {
  const name = /^[\w$]+/.exec(text.slice(start))?.[0];
  return name !== undefined && (findPropsCall(scriptText(source))?.names.includes(name) ?? false);
}

/** An error on a generated prop name or call is shown at the code that follows it. */
function nextOffset({ spans }: TypedComponent, start: number): number | undefined {
  return spans.find((span) => span.generated >= start)?.source;
}
