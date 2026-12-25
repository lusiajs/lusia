import { attach } from "lusiajs";
import Mover from "../layout/Mover.lusia";

// Runs inside the measuring page: attaches the movers, toggles the width and records every frame interval.
export async function measureFrames(movers: number, windowMs: number): Promise<number[]> {
  const target = document.createElement("ul");
  target.style.cssText = "display: flex; flex-wrap: wrap; gap: 4px; padding: 0; width: 100%;";
  document.body.append(target);
  const instances = [];
  for (let i = 0; i < movers; i++) instances.push(attach(Mover, target));
  await nextFrame();
  const intervals: number[] = [];
  target.style.width = "40%";
  let last = performance.now();
  const start = last;
  while (performance.now() - start < windowMs) {
    await nextFrame();
    const now = performance.now();
    intervals.push(now - last);
    last = now;
  }
  await Promise.all(instances.map((instance) => instance.detach()));
  target.remove();
  return intervals;
}

function nextFrame(): Promise<number> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

Object.assign(window, { measureFrames });
