import { describe, expect, test } from "bun:test";
import { attach, type Instance } from "lusiajs";
import { createTarget } from "../cells.ts";
import ScrollItem from "./ScrollItem.lusia";
import FollowItem from "./FollowItem.lusia";
import { followedSection } from "./section.ts";

const SMALL = 40;

describe("scroll items on many elements", () => {
  test(`attaches and detaches ${SMALL} scroll items and ${SMALL} follow items`, async () => {
    const section = createTarget("div");
    followedSection.value = section;
    const target = createTarget("ul");
    const instances: Instance[] = [];
    for (let i = 0; i < SMALL; i++) {
      instances.push(attach(ScrollItem, target));
      instances.push(attach(FollowItem, target));
    }
    expect(target.querySelectorAll("li.item").length).toBe(SMALL);
    expect(target.querySelectorAll("li.follower").length).toBe(SMALL);

    await Promise.all(instances.map((instance) => instance.detach()));
    expect(target.childNodes.length).toBe(0);
    target.remove();
    section.remove();
    followedSection.value = null;
  });
});
