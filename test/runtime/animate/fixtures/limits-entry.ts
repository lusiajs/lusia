import { animate } from "#runtime/animate/bind.ts";
import { ON } from "#runtime/animate/modes/trigger.ts";
import { MIDWAY } from "#runtime/animate/modes/midway-modes.ts";

Object.assign(window, { lusiaAnimate: animate, lusiaOn: ON, lusiaMidway: MIDWAY });
