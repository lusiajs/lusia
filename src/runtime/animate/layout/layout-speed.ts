import type { Ease } from "../modes/modes.ts";
import type { EaseStyle } from "../modes/easing.ts";
import { newBox, type Box } from "./layout-box.ts";

/** The share of a glide in which the speed of the interrupted glide fades out. */
const FADE_SHARE = 0.5;
const SAMPLE_MS = 1;
const SLOPE_PROGRESS = 0.01;

const SIDES = ["left", "top", "width", "height"] as const;

/** What a glide needs to know where it is. Times are in ms. */
export interface Course {
  from: Box;
  begin: number;
  duration: number;
  delay: number;
  easeStyle: EaseStyle;
  ease: Ease;
  /** The speed left from the glide it interrupted, in pixels per ms. */
  speed: Box;
}

const before = newBox();
const after = newBox();

export function progressAt(course: Course, now: number): number {
  const elapsed = now - course.begin - course.delay;
  return course.duration > 0 ? Math.min(1, Math.max(0, elapsed / course.duration)) : 1;
}

/** Where the course is at `now`, on the way to `to`. */
export function boxAt(course: Course, to: Box, now: number, out: Box): void {
  const eased = course.ease(course.easeStyle, progressAt(course, now));
  const drift = driftAt(now - course.begin, course.duration * FADE_SHARE);
  for (const side of SIDES) {
    out[side] = course.from[side] + (to[side] - course.from[side]) * eased;
    out[side] += course.speed[side] * drift;
  }
  out.width = Math.max(0, out.width);
  out.height = Math.max(0, out.height);
}

// Starts at a slope of 1 and comes back to 0 with no speed, so the glide still ends on its target.
function driftAt(elapsed: number, fade: number): number {
  if (elapsed <= 0 || elapsed >= fade) return 0;
  return elapsed * (1 - elapsed / fade) ** 2;
}

/** The speed of a running course at `now`, in pixels per ms. */
export function readSpeed(course: Course, to: Box, now: number, out: Box): void {
  boxAt(course, to, now, before);
  boxAt(course, to, now + SAMPLE_MS, after);
  for (const side of SIDES) out[side] = (after[side] - before[side]) / SAMPLE_MS;
}

/** Takes away the speed that the new easing brings itself, so an ease-out does not start at double speed. */
export function keepMissingSpeed(course: Course, to: Box): void {
  if (course.delay > 0 || course.duration <= 0) return;
  const slope = course.ease(course.easeStyle, SLOPE_PROGRESS) / SLOPE_PROGRESS / course.duration;
  for (const side of SIDES) {
    const speed = course.speed[side];
    const own = (to[side] - course.from[side]) * slope;
    if (speed * own > 0)
      course.speed[side] = Math.sign(speed) * Math.max(0, Math.abs(speed) - Math.abs(own));
  }
}

export function clearSpeed(speed: Box): void {
  for (const side of SIDES) speed[side] = 0;
}
