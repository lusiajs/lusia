import { describe, expect, test } from "bun:test";
import type { Recording } from "#cli/dev/page/recording.ts";
import { reportText } from "#cli/dev/page/report.ts";

const EMPTY: Recording = {
  path: "/guide",
  duration: 2400,
  components: [],
  pageChanges: [],
  frames: [],
  tasks: [],
  animations: 0,
};

const time = (file: string, own: number) => ({ file, own, total: own, start: 0, isRoot: false });

describe("reportText", () => {
  test("puts the slowest first, adds up repeated components and marks slow rows", () => {
    const text = reportText({
      ...EMPTY,
      components: [time("Row.lusia", 2), time("Row.lusia", 3), time("Page.lusia", 120)],
      pageChanges: [{ path: "/guide", duration: 446, render: 190, file: "Guide.lusia" }],
      frames: [16, 16, 100],
      tasks: [
        { start: 10, duration: 60, forcedLayout: 0, cause: "" },
        { start: 267, duration: 446, forcedLayout: 64, cause: "A.onclick" },
      ],
      animations: 3,
    });
    expect(text).toBe(`Recorded 2.4 s on /guide

Page change
  /guide                         446 ms  slow
    loading and leave animation  256 ms  slow
    render Guide.lusia           190 ms  slow

Components
  Page.lusia  120 ms (x1)  slow
  Row.lusia   5 ms (x2)

Frames
  average        23 fps, 1 slow frame  slow
  slowest frame  100 ms  slow

Long tasks
  A.onclick     446 ms at 267 ms  slow
  unknown code  60 ms at 10 ms  slow

Forced layout
  reading sizes right after changing them  64 ms  slow

Animations
  running at once  3`);
  });

  test("leaves out empty sections", () => {
    expect(reportText(EMPTY)).toBe("Recorded 2.4 s on /guide");
  });
});
