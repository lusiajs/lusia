import { lusiaError, type Values } from "../errors/create.ts";
import type { ErrorCodeName } from "../errors/codes.ts";
import { LusiaError } from "../errors/error.ts";
import { columnAt, lineAt } from "../utils/position.ts";
import { DEFAULT_OPTIONS, OPTIONS, readOptions, type FileOptions } from "./options.ts";
import { nextDepth, opensElement, readTags, type Tag } from "./tags.ts";

export interface MarkupBlock {
  /** The markup inside the block, without its tags. */
  content: string;
  /** 1-based line where the content starts. */
  line: number;
}

export interface Markers {
  /** The markup without <LOADING>, <head> and <OPTIONS />. Their lines stay as line breaks. */
  markup: string;
  loading: MarkupBlock | null;
  head: MarkupBlock | null;
  options: FileOptions;
}

interface Span {
  start: number;
  end: number;
}

const LOADING = "LOADING";
const FALLBACK = "FALLBACK";
const HEAD = "head";
/** Tags that OPTIONS replaced, with what to write now. */
const OLD_OPTION_TAGS: ReadonlyMap<string, string> = new Map([
  ["NO_LAZY", "lazy={false}"],
  ["NOLAZY", "lazy={false}"],
  ["NO_SSR", "ssr={false}"],
]);
const EVENT_ATTR = /\son[a-z]+=\{/;

function failAt(
  markup: string,
  file: string,
  index: number,
  code: ErrorCodeName,
  values?: Values,
): LusiaError {
  const span = {
    file,
    line: lineAt(markup, index),
    column: columnAt(markup, index),
  };
  return lusiaError(code, values, span);
}

/** Index of the closing tag that ends a block opened at `open`, counting only the tags inside it. */
function closeOf(tags: Tag[], open: number, name: string): number {
  let depth = 0;
  for (let i = open + 1; i < tags.length; i++) {
    const tag = tags[i]!;
    if (tag.name === name && tag.closing && depth === 0) return i;
    depth = nextDepth(depth, tag);
  }
  return -1;
}

/** Reads the block opened by tags[open] up to its closing tag. Its tags are skipped by the caller. */
function blockAt(
  markup: string,
  file: string,
  tags: Tag[],
  open: number,
  name: string,
): { block: MarkupBlock; close: number } {
  const tag = tags[open]!;
  const close = closeOf(tags, open, name);
  if (close === -1) throw failAt(markup, file, tag.start, "L1001", { tag: name });
  const closeTag = tags[close]!;
  const block = {
    content: markup.slice(tag.end, closeTag.start),
    line: lineAt(markup, tag.end),
  };
  return { block, close };
}

/** Keeps `open` as the elements that are open after `tag`. A closing tag also ends what was left open inside it. */
function trackOpen(open: Tag[], tag: Tag): void {
  if (!tag.closing) {
    if (opensElement(tag)) open.push(tag);
    return;
  }
  const at = open.findLastIndex(({ name }) => name === tag.name);
  if (at !== -1) open.length = at;
}

/**
 * Removes <LOADING>, <head> and <OPTIONS /> from the markup and checks them. They are only allowed at the top level.
 * A LOADING or FALLBACK directly inside an <img> belongs to the image, so it stays.
 */
export function extractMarkers(markup: string, file: string): Markers {
  const expressions: number[] = [];
  const tags = readTags(markup, expressions);
  const removed: Span[] = [];
  let loading: MarkupBlock | null = null;
  let head: MarkupBlock | null = null;
  let options: FileOptions | null = null;
  const open: Tag[] = [];
  for (let i = 0; i < tags.length; i++) {
    const tag = tags[i]!;
    const { name } = tag;
    const isTopLevel = open.length === 0;
    const isImagePart = open.at(-1)?.paired === true;
    if (name === LOADING && !tag.closing && !isImagePart) {
      if (!isTopLevel) throw failAt(markup, file, tag.start, "L1038", { tag: LOADING });
      if (loading) throw failAt(markup, file, tag.start, "L1039");
      const { block, close } = blockAt(markup, file, tags, i, LOADING);
      checkLoadingContent(
        markup,
        file,
        tags.slice(i + 1, close),
        expressions,
        tag.end,
        tags[close]!.start,
      );
      loading = block;
      removed.push({ start: tag.start, end: tags[close]!.end });
      i = close;
    } else if (name === FALLBACK && !tag.closing && !isImagePart) {
      throw failAt(markup, file, tag.start, "L1072");
    } else if (name === HEAD && !tag.closing) {
      if (!isTopLevel) throw failAt(markup, file, tag.start, "L1038", { tag: HEAD });
      if (head) throw failAt(markup, file, tag.start, "L1051");
      const { block, close } = blockAt(markup, file, tags, i, HEAD);
      head = block;
      removed.push({ start: tag.start, end: tags[close]!.end });
      i = close;
    } else if (OLD_OPTION_TAGS.has(name)) {
      const option = OLD_OPTION_TAGS.get(name)!;
      throw failAt(markup, file, tag.start, "L1050", { tag: name, option });
    } else if (name === OPTIONS) {
      if (!isTopLevel) throw failAt(markup, file, tag.start, "L1038", { tag: OPTIONS });
      if (options) throw failAt(markup, file, tag.start, "L1040");
      if (!tag.selfClosing) throw failAt(markup, file, tag.start, "L1041");
      options = readOptions(markup, file, tag);
      removed.push({ start: tag.start, end: tag.end });
    } else {
      trackOpen(open, tag);
    }
  }
  return {
    markup: blank(markup, removed),
    loading,
    head,
    options: options ?? DEFAULT_OPTIONS,
  };
}

function checkLoadingContent(
  markup: string,
  file: string,
  inside: Tag[],
  expressions: number[],
  from: number,
  to: number,
): void {
  for (const tag of inside) {
    if (tag.name === LOADING) throw failAt(markup, file, tag.start, "L1038", { tag: LOADING });
    if (/^[A-Z]/.test(tag.name)) {
      throw failAt(markup, file, tag.start, "L1042", {
        what: `The component or tag <${tag.name}>`,
      });
    }
    if (EVENT_ATTR.test(markup.slice(tag.start, tag.end))) {
      throw failAt(markup, file, tag.start, "L1042", {
        what: "An event such as onclick",
      });
    }
  }
  const expression = expressions.find((index) => index > from && index < to);
  if (expression !== undefined) {
    throw failAt(markup, file, expression, "L1042", {
      what: "An expression in {braces}",
    });
  }
}

/** Replaces each span with its line breaks, so the lines after it keep their numbers. */
function blank(markup: string, spans: Span[]): string {
  let result = "";
  let last = 0;
  for (const span of spans) {
    result +=
      markup.slice(last, span.start) + markup.slice(span.start, span.end).replace(/[^\n]/g, "");
    last = span.end;
  }
  return result + markup.slice(last);
}
