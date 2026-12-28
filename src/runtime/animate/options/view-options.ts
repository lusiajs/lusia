import { runtimeError } from "../../errors.ts";
import { readLength, type Length, type LengthParts } from "../value/length.ts";
import { animateConfig } from "./config-store.ts";
import { checkKeys } from "./check-keys.ts";
import { MARGIN_SIDE_KEYS } from "./keys.ts";

/** One margin for each side. A missing side is 0. Positive is inside the screen edge. */
export type MarginSides = { top?: Length; right?: Length; bottom?: Length; left?: Length };

/** A margin for all four sides, or one for each side: 40, "10%" or { top: 40, bottom: "10%" }. */
export type ViewMargin = Length | MarginSides;

export interface ViewOptions {
  margin?: ViewMargin;
  amount?: number;
  reverse?: boolean;
}

export interface ViewSettings {
  rootMargin: string;
  amount: number;
}

/** The view fields as the item writes them: margin in CSS units, not rootMargin. */
interface ViewDefault {
  margin: ViewMargin;
  amount: number;
  reverse: boolean;
}

const LIBRARY_VIEW: ViewDefault = { margin: "0px", amount: 0.15, reverse: false };

function viewDefault(): ViewDefault {
  const view = animateConfig().view ?? {};
  return {
    margin: view.margin ?? LIBRARY_VIEW.margin,
    amount: view.amount ?? LIBRARY_VIEW.amount,
    reverse: view.reverse ?? LIBRARY_VIEW.reverse,
  };
}

export function readViewOptions(options: ViewOptions): { view: ViewSettings; reverse: boolean } {
  const base = viewDefault();
  return {
    view: {
      rootMargin: readMargin(options.margin === undefined ? base.margin : options.margin),
      amount: readAmount(options.amount ?? base.amount),
    },
    reverse: readReverse(options.reverse ?? base.reverse),
  };
}

export function sameView(a: ViewSettings, b: ViewSettings): boolean {
  return a.rootMargin === b.rootMargin && a.amount === b.amount;
}

function readReverse(reverse: boolean): boolean {
  if (typeof reverse !== "boolean") throw runtimeError("L2020", { value: String(reverse) });
  return reverse;
}

// A positive margin shrinks the root box, so each side maps to the negated rootMargin.
function readMargin(margin: ViewMargin): string {
  if (typeof margin === "object") return sidesMargin(margin);
  return sideMargin(margin);
}

function sidesMargin(margin: MarginSides | null): string {
  if (margin === null || Array.isArray(margin)) throw badMargin(margin);
  checkKeys(margin, MARGIN_SIDE_KEYS);
  const sides: Record<string, Length | undefined> = margin;
  return MARGIN_SIDE_KEYS.map((side) => readSide(sides[side])).join(" ");
}

function readSide(side: Length | undefined): string {
  if (side === undefined) return "0px";
  return sideMargin(side);
}

function sideMargin(side: Length): string {
  const parts = readLength(side);
  if (!parts) throw badMargin(side);
  return negated(parts);
}

function negated(parts: LengthParts): string {
  return `${-parts.value}${parts.unit}`;
}

function badMargin(margin: unknown): Error {
  return runtimeError("L2021", { value: String(margin) });
}

function readAmount(amount: number): number {
  if (!Number.isFinite(amount) || amount < 0 || amount > 1) {
    throw runtimeError("L2022", { value: String(amount) });
  }
  return amount;
}
