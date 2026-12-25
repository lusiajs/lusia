import { FORM_TAGS } from "#compiler/template/bind.ts";
import { findApiById } from "../api-lookup.ts";
import { MOTION_ATTRIBUTE_ITEMS, type CompletionItemData } from "../completion-data.ts";

const FLOW_TAGS: Record<string, string> = {
  IF: "Show when true",
  ELSEIF: "Another branch of IF",
  ELSE: "Shown when no branch is true",
  TRY: "Show something else when its content crashes",
  CATCH: "Shown after a crash in TRY",
  EACH: "Repeat for each item",
  FOR: "Repeat for a range of numbers",
  PORTAL: "Show its content in another place, such as body",
  CONTENT: "Children given to this component",
  CONTENT_AT: "Children for the CONTENT with the same id",
  RENDER: "A component chosen while the app runs",
  HTML: "Insert an expression as HTML",
  LOADING: "Shown while this component's code or an img loads",
  FALLBACK: "Shown when an img cannot load",
  OPTIONS: "Settings for this component file",
};

const FLOW_TAG_BODIES: Record<string, string> = {
  IF: "IF {$1}>\n\t$0\n</IF>",
  ELSEIF: "ELSEIF {$1}>\n\t$0",
  ELSE: "ELSE>\n\t$0",
  TRY: "TRY>\n\t$1\n<CATCH as={error}>\n\t$0\n</TRY>",
  CATCH: "CATCH>\n\t$0",
  EACH: "EACH {$1} as={$2} key={$3}>\n\t$0\n</EACH>",
  FOR: "FOR {$1} from={$2} to={$3}>\n\t$0\n</FOR>",
  PORTAL: 'PORTAL target="${1:body}">\n\t$0\n</PORTAL>',
  CONTENT: "CONTENT />",
  CONTENT_AT: 'CONTENT_AT id="$1">\n\t$0\n</CONTENT_AT>',
  RENDER: "RENDER {$1} />",
  HTML: "HTML>{$1}</HTML>",
  LOADING: "LOADING>\n\t$0\n</LOADING>",
  FALLBACK: "FALLBACK>\n\t$0\n</FALLBACK>",
  OPTIONS: "OPTIONS $0 />",
};

const ENTRY_IDS: Record<string, string> = {
  CONTENT_AT: "content-at",
};

const EVENT_NAMES = [
  "onclick",
  "oninput",
  "onchange",
  "onsubmit",
  "onkeydown",
  "onfocus",
  "onblur",
];

const EACH_LAZY_ITEM: CompletionItemData = {
  label: "lazy",
  kind: "property",
  insertText: "lazy",
  snippet: false,
  detail: findApiById("each-lazy")?.summary,
  entryId: "each-lazy",
};
const EACH_ATTRIBUTES = ["as", "index", "key"];
const CATCH_ATTRIBUTES = ["as"];
const FOR_ATTRIBUTES = ["from", "to", "step"];
const OPTIONS_ITEMS: CompletionItemData[] = [
  {
    label: "lazy",
    kind: "property",
    insertText: "lazy={false}",
    snippet: false,
    detail: "false: keep it in the file that imports it",
    entryId: "options",
  },
  {
    label: "ssr",
    kind: "property",
    insertText: "ssr={false}",
    snippet: false,
    detail: "false: leave it out of pages built on the server",
    entryId: "options",
  },
  {
    label: "embed",
    kind: "property",
    insertText: "embed",
    snippet: false,
    detail: "Write it into index.html, so it shows before the JavaScript loads",
    entryId: "options",
  },
];

export function isFlowTag(name: string): boolean {
  return name in FLOW_TAGS;
}

/** The block tags, offered after `<`. */
export const FLOW_TAG_ITEMS: CompletionItemData[] = Object.keys(FLOW_TAGS).map((name) => ({
  label: name,
  kind: "keyword",
  insertText: FLOW_TAG_BODIES[name]!,
  snippet: true,
  detail: FLOW_TAGS[name],
  entryId: ENTRY_IDS[name] ?? name.toLowerCase(),
}));

export function flowAttributeItems(tag: string): CompletionItemData[] {
  if (tag === "EACH") return [...attributeItems(EACH_ATTRIBUTES, "Each: "), EACH_LAZY_ITEM];
  if (tag === "CATCH") return attributeItems(CATCH_ATTRIBUTES, "Catch: ");
  if (tag === "PORTAL") return textItems("target", "Portal: ");
  if (tag === "CONTENT" || tag === "CONTENT_AT") return textItems("id", "Content: ");
  if (tag === "FOR") return attributeItems(FOR_ATTRIBUTES, "For: ");
  if (tag === "OPTIONS") return OPTIONS_ITEMS;
  return [];
}

function textItems(name: string, prefix: string): CompletionItemData[] {
  return [{ ...attributeItems([name], prefix)[0]!, insertText: `${name}="$1"` }];
}

function attributeItems(names: string[], prefix: string): CompletionItemData[] {
  return names.map((name) => ({
    label: name,
    kind: "property",
    insertText: `${name}={$1}`,
    snippet: true,
    detail: `${prefix}${name}`,
  }));
}

const EVENT_ITEMS: CompletionItemData[] = EVENT_NAMES.map((name) => ({
  label: name,
  kind: "property",
  insertText: `${name}={$1}`,
  snippet: true,
  detail: findApiById("event")?.summary,
  entryId: "event",
}));

const ON_NAME_EVENTS = ["view", "scroll", "size", "click-outside"];

const ON_NAME_ITEMS: CompletionItemData[] = ON_NAME_EVENTS.map((name) => ({
  label: `on:${name}`,
  kind: "property",
  insertText: `on:${name}={$1}`,
  snippet: true,
  detail: findApiById("on-name")?.summary,
  entryId: "on-name",
}));

const BIND_ELEMENT_ITEM: CompletionItemData = {
  label: "bind-element",
  kind: "property",
  insertText: "bind-element={$1}",
  snippet: true,
  detail: findApiById("bind-element")?.summary,
  entryId: "bind-element",
};

const USE_ITEM: CompletionItemData = {
  label: "use",
  kind: "property",
  insertText: "use={$1}",
  snippet: true,
  detail: findApiById("use")?.summary,
  entryId: "use",
};

const CLASS_NAME_ITEM: CompletionItemData = {
  label: "class:",
  kind: "property",
  insertText: "class:$1={$2}",
  snippet: true,
  detail: findApiById("class-name")?.summary,
  entryId: "class-name",
};

const STYLE_NAME_ITEM: CompletionItemData = {
  label: "style:",
  kind: "property",
  insertText: "style:$1={$2}",
  snippet: true,
  detail: findApiById("style-name")?.summary,
  entryId: "style-name",
};

const FORM_BIND_ITEMS: CompletionItemData[] = [
  {
    label: "bind-value",
    kind: "property",
    insertText: "bind-value={$1}",
    snippet: true,
    detail: findApiById("bind-value")?.summary,
    entryId: "bind-value",
  },
  {
    label: "bind-checked",
    kind: "property",
    insertText: "bind-checked={$1}",
    snippet: true,
    detail: findApiById("bind-prop")?.summary,
    entryId: "bind-prop",
  },
];

export function markupAttributeItems(tag: string): CompletionItemData[] {
  const common = [
    ...MOTION_ATTRIBUTE_ITEMS,
    ...EVENT_ITEMS,
    ...ON_NAME_ITEMS,
    BIND_ELEMENT_ITEM,
    USE_ITEM,
    CLASS_NAME_ITEM,
    STYLE_NAME_ITEM,
  ];
  return FORM_TAGS.has(tag) ? [...common, ...FORM_BIND_ITEMS] : common;
}
