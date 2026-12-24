import type { StartupSteps } from "../build/timings.ts";
import { ANSI, categoryCode } from "./color.ts";
import { cutLine, visibleLength } from "./cut-line.ts";
import { startupRows, type StartupDetails } from "./dev-timing.ts";
import { styled } from "./style.ts";

export interface HeaderUrl {
  label: string;
  url: string;
}

export interface HeaderOptions {
  urls: HeaderUrl[];
  version: string;
  /** Startup breakdown, with `total`. */
  startup: StartupSteps;
  /** One detail line per part, shown under the part. */
  details: StartupDetails;
  /** A line under the URLs, such as the port that was in use. */
  notice?: string;
  /** Shows only the total row. */
  quiet: boolean;
  watching: string;
  /** Read at each print, so the header fits the terminal as it is now. */
  width: () => number;
  color: boolean;
}

const TITLE = "lusia dev";
const TITLE_CATEGORY = "dev";
const LABEL_WIDTH = 9;
const RIGHT_PADDING = 3;
const BORDER_OVERHEAD = 7;

const UNICODE_BOX = {
  topLeft: "╭",
  topRight: "╮",
  bottomLeft: "╰",
  bottomRight: "╯",
  horizontal: "─",
  vertical: "│",
};
const PLAIN_BOX = {
  topLeft: "+",
  topRight: "+",
  bottomLeft: "+",
  bottomRight: "+",
  horizontal: "-",
  vertical: "|",
};

export function formatHeader(header: HeaderOptions): string {
  const width = header.width();
  const urlRows = header.urls.map((item) => formatUrlRow(item, header.color));
  const rows = [
    "",
    ...urlRows,
    ...(header.notice ? ["", `   ${header.notice}`] : []),
    "",
    watchingRow(header),
    "",
    ...startupBlock(header).map((row) => `   ${row}`),
  ];
  // A URL is never cut, so when one is wider than the box, the box is dropped.
  if (urlRows.some((row) => visibleLength(row) > width - 2))
    return formatPlain(header, rows, urlRows, width);
  const inner = innerWidth(rows, header, width);
  const box = header.color ? UNICODE_BOX : PLAIN_BOX;
  const top = cutLine(topBorder(header, inner, box), inner + 2);
  const body = rows.map(
    (row) => `${box.vertical}${padVisible(cutLine(row, inner), inner)}${box.vertical}`,
  );
  const bottom = `${box.bottomLeft}${box.horizontal.repeat(inner)}${box.bottomRight}`;
  return [top, ...body, bottom].join("\n");
}

// Plain rows keep their URLs whole, and the rest are cut to the width.
function formatPlain(
  header: HeaderOptions,
  rows: string[],
  urlRows: string[],
  width: number,
): string {
  const title = `${styled(TITLE, categoryCode(TITLE_CATEGORY), header.color)} ${styled(header.version, ANSI.dim, header.color)}`;
  const body = rows.map((row) => (urlRows.includes(row) ? row : cutLine(row, width)));
  return [cutLine(title, width), ...body].join("\n");
}

export function formatUrlRow({ label, url }: HeaderUrl, color: boolean): string {
  return `   ➜  ${label.padEnd(LABEL_WIDTH)}${styled(url, ANSI.bold, color)}`;
}

function watchingRow(header: HeaderOptions): string {
  return `   watching ${header.watching}`;
}

function startupBlock(header: HeaderOptions): string[] {
  if (header.quiet) return startupRows({ total: header.startup.total }, header.color);
  return startupRows(header.startup, header.color, header.details);
}

function innerWidth(rows: string[], header: HeaderOptions, width: number): number {
  const widest = Math.max(...rows.map(visibleLength));
  const titleWidth = TITLE.length + header.version.length + BORDER_OVERHEAD;
  const wanted = Math.max(widest + RIGHT_PADDING, titleWidth);
  return Math.max(0, Math.min(wanted, width - 2));
}

function topBorder(header: HeaderOptions, inner: number, box: typeof UNICODE_BOX): string {
  const title = styled(TITLE, categoryCode(TITLE_CATEGORY), header.color);
  const version = styled(header.version, ANSI.dim, header.color);
  const fillWidth = inner - TITLE.length - header.version.length - 6;
  const fill = box.horizontal.repeat(Math.max(0, fillWidth));
  return `${box.topLeft}${box.horizontal} ${title} ${fill} ${version} ${box.horizontal}${box.topRight}`;
}

function padVisible(text: string, width: number): string {
  return `${text}${" ".repeat(Math.max(0, width - visibleLength(text)))}`;
}
