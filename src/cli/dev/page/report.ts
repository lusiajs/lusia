import type { ComponentTime } from "#runtime/dom/hot/component-time.ts";
import type { Recording } from "./recording.ts";

export interface ReportRow {
  label: string;
  value: string;
  /** Over one frame, so a person can notice it. */
  isSlow: boolean;
  /** A part of the row above it. */
  isPart?: true;
}

export interface ReportSection {
  title: string;
  rows: ReportRow[];
}

export const FRAME_MS = 1000 / 60;
const SLOW_FRAME_MS = FRAME_MS * 1.5;
const GOOD_FPS = 50;
const MOST_ROWS = 10;

/** The recording in plain words, the slowest first. A section with nothing to say is left out. */
export function reportOf(recording: Recording): ReportSection[] {
  const sections = [
    { title: "Page change", rows: pageRows(recording) },
    { title: "Components", rows: componentRows(recording.components) },
    { title: "Frames", rows: frameRows(recording.frames) },
    { title: "Long tasks", rows: taskRows(recording) },
    { title: "Forced layout", rows: layoutRows(recording) },
    { title: "Animations", rows: animationRows(recording.animations) },
  ];
  return sections.filter((section) => section.rows.length > 0);
}

export function reportText(recording: Recording): string {
  const title = `Recorded ${(recording.duration / 1000).toFixed(1)} s on ${recording.path}`;
  return [title, ...reportOf(recording).map(sectionText)].join("\n\n");
}

function sectionText({ title, rows }: ReportSection): string {
  return [title, ...rowLines(rows).map((line) => `  ${line}`)].join("\n");
}

/** One text line per row, with the values in one column. */
export function rowLines(rows: ReportRow[]): string[] {
  const labels = rows.map((row) => (row.isPart ? `  ${row.label}` : row.label));
  const width = Math.max(...labels.map((label) => label.length));
  return rows.map(
    ({ value, isSlow }, index) =>
      `${labels[index]!.padEnd(width)}  ${value}${isSlow ? "  slow" : ""}`,
  );
}

function timeRow(label: string, ms: number, detail = ""): ReportRow {
  return { label, value: `${Math.round(ms)} ms${detail}`, isSlow: ms > FRAME_MS };
}

function pageRows({ pageChanges }: Recording): ReportRow[] {
  return [...pageChanges]
    .sort((a, b) => b.duration - a.duration)
    .slice(0, MOST_ROWS)
    .flatMap(({ path, duration, render, file }) => [
      timeRow(path, duration),
      { ...timeRow("loading and leave animation", duration - render), isPart: true as const },
      { ...timeRow(`render ${file}`, render), isPart: true as const },
    ]);
}

function componentRows(times: ComponentTime[]): ReportRow[] {
  const byFile = new Map<string, { own: number; count: number }>();
  for (const { file, own } of times) {
    const sum = byFile.get(file) ?? { own: 0, count: 0 };
    byFile.set(file, { own: sum.own + own, count: sum.count + 1 });
  }
  return [...byFile]
    .sort(([, a], [, b]) => b.own - a.own)
    .slice(0, MOST_ROWS)
    .map(([file, { own, count }]) => timeRow(file, own, ` (x${count})`));
}

function frameRows(frames: number[]): ReportRow[] {
  if (frames.length === 0) return [];
  const { fps, slow } = frameRate(frames);
  const value = `${fps} fps, ${slow} slow ${slow === 1 ? "frame" : "frames"}`;
  const slowest = Math.max(...frames);
  return [
    { label: "average", value, isSlow: fps < GOOD_FPS },
    { label: "slowest frame", value: `${Math.round(slowest)} ms`, isSlow: slowest > SLOW_FRAME_MS },
  ];
}

export function frameRate(frames: number[]): { fps: number; slow: number } {
  const total = frames.reduce((sum, ms) => sum + ms, 0);
  return {
    fps: Math.round((frames.length * 1000) / total),
    slow: frames.filter((ms) => ms > SLOW_FRAME_MS).length,
  };
}

function taskRows({ tasks }: Recording): ReportRow[] {
  return [...tasks]
    .sort((a, b) => b.duration - a.duration)
    .slice(0, MOST_ROWS)
    .map(({ start, duration, cause }) =>
      timeRow(cause || "unknown code", duration, ` at ${Math.round(start)} ms`),
    );
}

function layoutRows({ tasks }: Recording): ReportRow[] {
  const total = tasks.reduce((sum, task) => sum + task.forcedLayout, 0);
  return total < 1 ? [] : [timeRow("reading sizes right after changing them", total)];
}

function animationRows(count: number): ReportRow[] {
  return count === 0 ? [] : [{ label: "running at once", value: String(count), isSlow: false }];
}
