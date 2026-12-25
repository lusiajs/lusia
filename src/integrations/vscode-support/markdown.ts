import type { ApiEntry, ApiMember, ApiOption, ApiParameter } from "#reference/api.ts";
import { findApiById } from "./api-lookup.ts";
import type { CompletionItemData } from "./completion-data.ts";
import type { HoverResult } from "./hover.ts";
import type { PropDef } from "#language/parse/props.ts";
import { propSignature } from "./completion/declared-props.ts";
import type { ScriptSymbol } from "./script/symbols.ts";

export function hoverMarkdown(result: HoverResult): string {
  if (result.kind === "api") return apiMarkdown(result.entry);
  if (result.kind === "css") return cssMarkdown(result.name);
  if (result.kind === "symbol") return symbolMarkdown(result.symbol, result.local);
  if (result.kind === "markdown") return result.markdown;
  return componentMarkdown(result.name, result.props);
}

export function completionMarkdown(item: CompletionItemData): string | undefined {
  if (item.documentation !== undefined) return item.documentation;
  if (item.entryId === undefined) return undefined;
  const entry = findApiById(item.entryId);
  return entry ? apiMarkdown(entry) : undefined;
}

function symbolMarkdown(symbol: ScriptSymbol, local: string): string {
  const title =
    local === symbol.name ? `**${symbol.name}**` : `**${symbol.name}** (imported as \`${local}\`)`;
  return [
    title,
    "",
    fence("ts", symbol.signature),
    ...(symbol.doc === "" ? [] : [symbol.doc, ""]),
    `From \`${symbol.specifier}\`.`,
  ].join("\n");
}

function cssMarkdown(name: string): string {
  return [
    `**${name}**`,
    "",
    fence("ts", `{ ${name}: string | number }`),
    "CSS style property. Set it in a keyframe, such as `0: { ${name}: ... }`.",
    "",
  ].join("\n");
}

function apiMarkdown(entry: ApiEntry): string {
  return [`**${entry.name}**`, "", fence("ts", entry.signature), apiDocsMarkdown(entry)].join("\n");
}

/** The docs of an entry without its title and signature, to append below a typed hover. */
export function apiDocsMarkdown(entry: ApiEntry): string {
  return [
    entry.summary,
    "",
    ...entry.bullets.map((bullet) => `- ${bullet}`),
    "",
    ...tableMarkdown(entry.table),
    ...membersMarkdown(entry),
    ...optionsMarkdown(entry.options),
    ...parametersMarkdown(entry.parameters),
    "Example:",
    "",
    fence(exampleLanguage(entry.example), entry.example),
  ].join("\n");
}

function tableMarkdown(table: string[][] | undefined): string[] {
  if (!table) return [];
  const [header = [], ...rows] = table;
  const line = (cells: string[]): string => `| ${cells.join(" | ")} |`;
  const divider = header.map(() => "---");
  return [line(header), line(divider), ...rows.map(line), ""];
}

function membersMarkdown(entry: ApiEntry): string[] {
  if (!entry.members) return [];
  return ["Members:", "", ...memberLines(entry.name, entry.members), ""];
}

function optionsMarkdown(options: ApiOption[] | undefined): string[] {
  if (!options) return [];
  return ["Options:", "", ...options.map(optionLine), ""];
}

function optionLine(option: ApiOption): string {
  const value = option.default === undefined ? "" : ` = ${option.default}`;
  return `- \`${option.name}: ${option.type}${value}\`: ${option.summary}`;
}

function parametersMarkdown(parameters: ApiParameter[] | undefined): string[] {
  if (!parameters) return [];
  return [
    "Parameters:",
    "",
    ...parameters.map((parameter) => `- \`${parameter.name}\`: ${parameter.summary}`),
    "",
  ];
}

function memberLines(path: string, members: ApiMember[]): string[] {
  return members.flatMap((member) => {
    const memberPath = `${path}.${member.name}`;
    const mark = member.default ? " (default)" : "";
    return [
      `- \`${memberPath}\`: ${member.summary}${mark}`,
      ...memberLines(memberPath, member.members ?? []),
    ];
  });
}

function componentMarkdown(name: string, props: PropDef[]): string {
  const lines = [`**<${name} />**`, "", "Props:", ""];
  if (props.length === 0)
    return [...lines.slice(0, 2), "This component declares no props."].join("\n");
  return [...lines, ...props.map(propLine)].join("\n");
}

function propLine(prop: PropDef): string {
  return `- \`${propSignature(prop)}\``;
}

function fence(language: string, code: string): string {
  return ["```" + language, code, "```"].join("\n");
}

function exampleLanguage(example: string): string {
  return example.trimStart().startsWith("<") ? "html" : "ts";
}
