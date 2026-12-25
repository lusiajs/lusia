import type { Expr } from "#compiler/template/types/expression.ts";
import { lineStarts } from "#compiler/utils/position.ts";

/** A run of generated text that was copied from the `.lusia` file. */
export interface CopiedSpan {
  generated: number;
  source: number;
  length: number;
  /** Set for generated text that stands for one place, such as a prop name. */
  isPoint?: true;
}

/** Builds TypeScript text and remembers which parts were copied from the source. */
export class TypedCode {
  readonly spans: CopiedSpan[] = [];
  private readonly starts: number[];
  private text = "";

  constructor(private readonly source: string) {
    this.starts = lineStarts(source);
  }

  add(text: string): this {
    this.text += text;
    return this;
  }

  copy(from: number, to: number): this {
    this.spans.push({ generated: this.text.length, source: from, length: to - from });
    return this.add(this.source.slice(from, to));
  }

  /** Generated text whose errors are shown at `offset`. */
  addAt(text: string, offset: number): this {
    this.spans.push({
      generated: this.text.length,
      source: offset,
      length: text.length,
      isPoint: true,
    });
    return this.add(text);
  }

  /** The place of an attribute in the tag that starts at `line` and `column`. */
  attributeOffset(name: string, { line, column }: { line: number; column: number }): number {
    const tag = this.offsetOf(line, column);
    const found = this.source.slice(tag).search(new RegExp(`(?<=\\s)${name}(?=[\\s=/>])`));
    return found === -1 ? tag : tag + found;
  }

  private offsetOf(line: number, column: number): number {
    return this.starts[line - 1]! + column - 1;
  }

  /** A copied expression, in parentheses. */
  expression({ code, line, column }: Expr): this {
    const at = this.offsetOf(line, column);
    this.add("(");
    if (this.source.startsWith(code, at)) this.copy(at, at + code.length);
    else this.add(code);
    return this.add("\n)");
  }

  toString(): string {
    return this.text;
  }
}

/** The offset in the `.lusia` file, or undefined for text the generator added. */
export function sourceOffset(spans: readonly CopiedSpan[], generated: number): number | undefined {
  const span = spans.find(
    (item) => generated >= item.generated && generated <= item.generated + item.length,
  );
  if (span?.isPoint) return span.source;
  return span && span.source + generated - span.generated;
}
