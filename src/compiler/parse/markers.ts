import { lusiaError, type Values } from "../errors/create.ts";
import type { ErrorCodeName } from "../errors/codes.ts";
import { LusiaError } from "../errors/error.ts";
import { columnAt, lineAt } from "../utils/position.ts";
import { nextDepth, readTags, type Tag } from "./tags.ts";

export interface MarkupBlock {
  /** The markup inside the block, without its tags. */
  content: string;
  /** 1-based line where the content starts. */
  line: number;
}

export interface Markers {
  /** The markup without <FALLBACK>, <head> and the hints such as <NO_LAZY />. Their lines stay as line breaks. */
  markup: string;
  fallback: MarkupBlock | null;
  head: MarkupBlock | null;
  nolazy: boolean;
  nossr: boolean;
  embed: boolean;
}

interface Span {
  start: number;
  end: number;
}

const FALLBACK = "FALLBACK";
const HEAD = "head";
/** Tags that only set a flag, with the errors for a second one and for one with children. */
const HINTS = {
  NO_LAZY: { twice: "L1040", notEmpty: "L1041" },
  NO_SSR: { twice: "L1052", notEmpty: "L1053" },
  EMBED: { twice: "L1070", notEmpty: "L1071" },
} as const;
const OLD_NO_LAZY = "NOLAZY";
function isHint(name: string): name is keyof typeof HINTS {
  return Object.hasOwn(HINTS, name);
}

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

/**
 * Removes <FALLBACK>, <head> and the hints from the markup and checks them. Only top-level markers are allowed.
 * A FALLBACK that starts an <img> belongs to the image, so it stays.
 */
export function extractMarkers(markup: string, file: string): Markers {
  const expressions: number[] = [];
  const tags = readTags(markup, expressions);
  const removed: Span[] = [];
  let fallback: MarkupBlock | null = null;
  let head: MarkupBlock | null = null;
  const hints = new Set<string>();
  let depth = 0;
  for (let i = 0; i < tags.length; i++) {
    const tag = tags[i]!;
    if (tag.name === FALLBACK && !tag.closing && !tags[i - 1]?.paired) {
      if (depth > 0) throw failAt(markup, file, tag.start, "L1038", { tag: FALLBACK });
      if (fallback) throw failAt(markup, file, tag.start, "L1039");
      const { block, close } = blockAt(markup, file, tags, i, FALLBACK);
      checkFallbackContent(
        markup,
        file,
        tags.slice(i + 1, close),
        expressions,
        tag.end,
        tags[close]!.start,
      );
      fallback = block;
      removed.push({ start: tag.start, end: tags[close]!.end });
      i = close;
    } else if (tag.name === HEAD && !tag.closing) {
      if (depth > 0) throw failAt(markup, file, tag.start, "L1038", { tag: HEAD });
      if (head) throw failAt(markup, file, tag.start, "L1051");
      const { block, close } = blockAt(markup, file, tags, i, HEAD);
      head = block;
      removed.push({ start: tag.start, end: tags[close]!.end });
      i = close;
    } else if (tag.name === OLD_NO_LAZY && depth === 0) {
      throw failAt(markup, file, tag.start, "L1050");
    } else if (isHint(tag.name)) {
      const { name } = tag;
      if (depth > 0) throw failAt(markup, file, tag.start, "L1038", { tag: name });
      if (hints.has(name)) throw failAt(markup, file, tag.start, HINTS[name].twice);
      if (!tag.selfClosing) throw failAt(markup, file, tag.start, HINTS[name].notEmpty);
      hints.add(name);
      removed.push({ start: tag.start, end: tag.end });
    } else {
      depth = nextDepth(depth, tag);
    }
  }
  return {
    markup: blank(markup, removed),
    fallback,
    head,
    nolazy: hints.has("NO_LAZY"),
    nossr: hints.has("NO_SSR"),
    embed: hints.has("EMBED"),
  };
}

function checkFallbackContent(
  markup: string,
  file: string,
  inside: Tag[],
  expressions: number[],
  from: number,
  to: number,
): void {
  for (const tag of inside) {
    if (tag.name === FALLBACK) throw failAt(markup, file, tag.start, "L1038", { tag: FALLBACK });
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
