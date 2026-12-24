import { ELEMENT_MARKER, TEXT_MARKER } from "#runtime/markers.ts";
import { elementCheck } from "../check/checks.ts";
import { compileElement } from "./element.ts";
import { isTextElement, readTextContent } from "./text-content.ts";
import { readHtml, HTML_TAG } from "./html.ts";
import { hasExpression, isSpread, readAttributes } from "./attributes.ts";
import { atBlockBoundary, blockOpenAt, failBoundary, readBlock } from "../blocks.ts";
import { Cursor } from "./cursor.ts";
import { CONTENT_PART_TAG, CONTENT_TAG, claimContent, readContentPart } from "./content.ts";
import { COMPONENT_TAG, readComponent } from "./component.ts";
import { pairedImages, readImageParts } from "./image.ts";
import { withScopeClass } from "../marking.ts";
import type { ScanScope, ScanUntil } from "./scope.ts";
import type { AttrBinding, AttrPart } from "../types/attribute.ts";
import type { Binding, Template } from "../types/template.ts";

const TAG_NAME_END = /[\s>/]/;

class TemplateScanner {
  private html = "";
  private readonly bindings: Binding[] = [];

  constructor(
    private readonly cursor: Cursor,
    private readonly scope: ScanScope,
    /** Inside a component's children, the close tag that ends them. */
    private readonly closeTag?: string,
    /** Directly inside a component's tags, where its CONTENT_PART blocks are collected. */
    private readonly parts?: Map<string, Template>,
  ) {}

  /** Reads markup until the input ends, a block boundary (a closing control tag or ELSE) or the close tag. */
  scanBody(): Template {
    while (this.cursor.pos < this.cursor.src.length && !this.atEnd()) this.step();
    return { html: this.html, bindings: this.bindings };
  }

  private atEnd(): boolean {
    const c = this.cursor;
    return atBlockBoundary(c) || (this.closeTag !== undefined && c.startsWith(this.closeTag));
  }

  private step(): void {
    const c = this.cursor;
    if (c.startsWith("<!--")) this.copyComment();
    else if (blockOpenAt(c)) this.addBlock();
    else if (this.isTagStart()) this.readTag();
    else if (c.peek() === "{") this.readTextExpression();
    else this.html += c.src[c.pos++];
  }

  private isTagStart(): boolean {
    return this.cursor.peek() === "<" && /[a-zA-Z/]/.test(this.cursor.peek(1));
  }

  private copyComment(): void {
    const c = this.cursor;
    const end = c.src.indexOf("-->", c.pos);
    if (end === -1) c.fail("L1006");
    this.html += c.src.slice(c.pos, end + 3);
    c.pos = end + 3;
  }

  private readTextExpression(): void {
    this.addMarked({ kind: "text", expr: this.cursor.readExpression() });
  }

  private addBlock(): void {
    const name = blockOpenAt(this.cursor)!;
    this.addMarked(readBlock(this.cursor, name, () => this.scanNested()));
  }

  private scanNested(): Template {
    return new TemplateScanner(this.cursor, this.scope, this.closeTag).scanBody();
  }

  private readTag(): void {
    const c = this.cursor;
    const start = c.pos;
    c.pos++;
    if (c.peek() === "/") {
      const end = c.src.indexOf(">", c.pos);
      if (end === -1) c.fail("L1008", {}, start);
      this.html += c.src.slice(start, end + 1);
      c.pos = end + 1;
      return;
    }
    const name = c.readUntil(TAG_NAME_END);
    const scanUntil: ScanUntil = (close, parts) => this.scanUntil(close, parts);
    if (name === CONTENT_TAG) return this.addMarked(claimContent(c, start, this.scope));
    if (name === CONTENT_PART_TAG) return readContentPart(c, start, this.parts, scanUntil);
    if (name === HTML_TAG) return this.addMarked({ kind: "html", expr: readHtml(c, start) });
    if (name === COMPONENT_TAG || this.scope.components.has(name)) {
      return this.addMarked(readComponent(c, name, start, scanUntil));
    }
    const { attrs, selfClosing } = readAttributes(c, name, start, elementCheck(name));
    if (isTextElement(name) && !selfClosing) this.addTextElement(name, attrs, start);
    else this.addElement(name, attrs, selfClosing);
    if (this.scope.images.has(start)) this.addMarked(readImageParts(c, start, scanUntil));
  }

  /** Adds a binding whose content is placed at a marker comment. */
  private addMarked(binding: Binding): void {
    this.bindings.push(binding);
    this.html += `<!--${TEXT_MARKER}-->`;
  }

  private addTextElement(name: string, attrs: AttrBinding[], start: number): void {
    const { parts, raw } = readTextContent(this.cursor, name, start);
    this.addElement(name, attrs, false, parts);
    this.html += hasExpression(parts) ? "" : raw;
    this.html += `</${name}>`;
  }

  private addElement(
    name: string,
    attrs: AttrBinding[],
    selfClosing: boolean,
    text?: AttrPart[],
  ): void {
    const scoped =
      this.scope.classes && !attrs.some(isSpread)
        ? withScopeClass(attrs, this.scope.classes)
        : attrs;
    const { statics, binding } = compileElement(scoped, text);
    if (binding) this.bindings.push(binding);
    const marker = binding ? ` ${ELEMENT_MARKER}` : "";
    this.html += `<${name}${statics}${marker}${selfClosing ? " />" : ">"}`;
  }

  private scanUntil(close: string, parts?: Map<string, Template>): Template {
    return new TemplateScanner(this.cursor, this.scope, close, parts).scanBody();
  }
}

/** Turn markup with `{expr}` and control tags into static HTML plus the bindings to wire at attach. */
export function compileTemplate(
  markup: string,
  file: string,
  startLine = 1,
  components: ReadonlySet<string> = new Set(),
  classes = "",
): Template {
  const cursor = new Cursor(markup, file, startLine);
  const scope: ScanScope = {
    components,
    contentIds: new Set(),
    images: pairedImages(markup),
    classes,
  };
  const template = new TemplateScanner(cursor, scope).scanBody();
  if (cursor.pos < markup.length) failBoundary(cursor);
  return template;
}
