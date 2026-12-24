import type { SizeFeature } from "../types.ts";
import { BASIC_FEATURES } from "./basics.ts";
import { COMPONENT_FEATURES } from "./components.ts";
import { ELEMENT_FEATURES } from "./elements.ts";
import { MOTION_FEATURES } from "./motion.ts";

export const BASE_NAME = "base";

export const FEATURES: SizeFeature[] = [
  ...BASIC_FEATURES,
  ...COMPONENT_FEATURES,
  ...ELEMENT_FEATURES,
  ...MOTION_FEATURES,
];
