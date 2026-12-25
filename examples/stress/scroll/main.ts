import { type Instance } from "lusiajs";
import { createTarget } from "../cells.ts";
import { attachTiles, wait } from "../animate/main.ts";
import { formatMs, nextFrame, timed, type Result } from "../report.ts";
import ScrollItem from "./ScrollItem.lusia";
import FollowItem from "./FollowItem.lusia";
import { followedSection } from "./section.ts";

export const ITEMS = 1000;
export const FOLLOWERS = 200;
export const WINDOW_MS = 1000;
const SECTION_HEIGHT = 2000;

export async function run(): Promise<Result[]> {
  const section = createTarget("div");
  section.style.height = `${SECTION_HEIGHT}px`;
  followedSection.value = section;
  const target = createTarget("ul");
  target.style.cssText = "list-style: none; margin: 0; padding: 0;";
  let instances: Instance[] = [];
  const attachMs = timed(
    () =>
      (instances = [
        ...attachTiles(target, ITEMS, ScrollItem),
        ...attachTiles(target, FOLLOWERS, FollowItem),
      ]),
  );
  await wait(100);
  const frames = await scrollWindow(WINDOW_MS);
  const atEnd = [...target.querySelectorAll<HTMLElement>(".item")].filter(
    (item) => item.style.opacity === "1",
  ).length;
  await Promise.all(instances.map((instance) => instance.detach()));
  target.remove();
  section.remove();
  followedSection.value = null;
  return [
    {
      name: `Attach ${ITEMS} ON.SCROLL items and ${FOLLOWERS} follow items`,
      value: formatMs(attachMs),
    },
    { name: `Frames in ${WINDOW_MS} ms while the page scrolls`, value: String(frames) },
    { name: `Scroll items at end state (opacity 1), of ${ITEMS}`, value: String(atEnd) },
  ];
}

/** Scrolls the window from top to bottom over `ms` and counts the frames that run. */
async function scrollWindow(ms: number): Promise<number> {
  const max = document.documentElement.scrollHeight - innerHeight;
  const start = performance.now();
  let frames = 0;
  while (performance.now() - start < ms) {
    window.scrollTo(0, (max * (performance.now() - start)) / ms);
    await nextFrame();
    frames++;
  }
  window.scrollTo(0, 0);
  return frames;
}
