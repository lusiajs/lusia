export type EnvLookup = (name: string) => string | undefined;

// KEY=value, with an optional `export `. A double-quoted value may span lines and hold \" escapes.
const ENTRY =
  /^[ \t]*(?:export[ \t]+)?([\w.-]+)[ \t]*=[ \t]*(?:"((?:[^"\\]|\\[\s\S])*)"|'([^']*)'|`([^`]*)`|([^\n]*))/gm;
const REFERENCE = /\$\{([\w.]+)\}/g;
const ESCAPES: Record<string, string> = { n: "\n", r: "\r", '"': '"', "\\": "\\" };

/** Reads the text of a .env file. `${NAME}` in double-quoted and bare values uses earlier lines, then `lookup`. */
export function parseDotenv(
  text: string,
  lookup: EnvLookup = () => undefined,
): Record<string, string> {
  const parsed: Record<string, string> = {};
  const resolve: EnvLookup = (name) => parsed[name] ?? lookup(name);
  for (const match of text.replace(/\r\n?/g, "\n").matchAll(ENTRY)) {
    const [, name, double, single, backtick, bare] = match as unknown as string[];
    if (double !== undefined) parsed[name!] = expand(unescape(double), resolve);
    else if (single !== undefined) parsed[name!] = single;
    else if (backtick !== undefined) parsed[name!] = backtick;
    else parsed[name!] = expand(withoutComment(bare ?? ""), resolve);
  }
  return parsed;
}

function unescape(text: string): string {
  return text.replace(/\\([nr"\\])/g, (_, char: string) => ESCAPES[char] ?? char);
}

// A `#` starts a comment at the start of a bare value or after a space.
function withoutComment(text: string): string {
  return text.replace(/(^|[ \t]+)#.*$/, "").trim();
}

function expand(text: string, lookup: EnvLookup): string {
  return text.replace(REFERENCE, (_, name: string) => lookup(name) ?? "");
}
