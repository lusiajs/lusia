import { DEFAULT_SCREENS, type Screens } from "./screens.ts";

type ScreensListener = (screens: Screens) => void;

let configured: Screens = DEFAULT_SCREENS;
let listener: ScreensListener | undefined;

/** Each compiled module sets the sizes from lusia.config, so the same sizes arrive many times. */
export function setScreens(screens: Screens): void {
  const changed = JSON.stringify(screens) !== JSON.stringify(configured);
  configured = screens;
  if (changed) listener?.(screens);
}

export function configuredScreens(): Screens {
  return configured;
}

/** A .ts file can read SCREEN before the first component sets the sizes. */
export function onScreens(update: ScreensListener): void {
  listener = update;
}
