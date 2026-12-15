import { animateDefault } from "../../options/defaults.ts";
import type { EaseStyle } from "../../modes/easing.ts";
import type { Keyframes } from "../../options/keyframes.ts";
import { readEase, readKey } from "../../options/keyform.ts";
import type { Ease } from "../../modes/modes.ts";

export interface SpaceSpec {
  duration: number;
  delay: number;
  keyframes: Keyframes;
}

/** The ease of the last key, which closes or opens the space. */
export function easingOf(keyframes: Keyframes): [EaseStyle, Ease] {
  const [easeStyle, ease] = readKey(keyframes[1]!, readEase(keyframes.ease), animateDefault());
  return [easeStyle, ease];
}

export function clampedProgress(elapsed: number, duration: number): number {
  if (duration <= 0) return 1;
  return Math.min(1, Math.max(0, elapsed / duration));
}
