import { createSizeWatch } from "../../../utils/size-watch.ts";
import type { EachBlock, Row } from "../each.ts";
import { RowHeights } from "./row-heights.ts";
import { createSpacer, type Spacer } from "./spacer.ts";
import { scrollBoxOf, visibleArea, type Area } from "./view-area.ts";

/** Shown before the list is on the page and can be measured. */
const FIRST_ROWS = 30;
/** How many screens of rows are kept ready above and below the screen. */
const READY_SCREENS = 1;
/** New rows are created when less than this many screens are ready. */
const FEWEST_SCREENS = 0.5;

const LISTEN_OPTIONS = { passive: true, capture: true };

/** Shows the part of a long list that is near the screen. Two spacers take the room of the rest. */
export class LazyRows {
  private items: readonly unknown[] = [];
  private readonly heights = new RowHeights();
  private readonly above: Spacer;
  private readonly below: Spacer;
  private readonly sizes = createSizeWatch();
  private first = 0;
  private end = 0;
  private width = 0;
  private frame = 0;
  private isParentWatched = false;
  private run: (update: () => void) => void = (update) => update();

  constructor(
    marker: Comment,
    private readonly block: EachBlock,
  ) {
    this.above = createSpacer(marker.parentNode!);
    this.below = createSpacer(marker.parentNode!);
    marker.before(this.above.element);
    marker.after(this.below.element);
  }

  start(run: (update: () => void) => void): void {
    this.run = run;
    document.addEventListener("scroll", this.schedule, LISTEN_OPTIONS);
    window.addEventListener("resize", this.schedule);
    this.sizes.start(this.schedule);
    this.sizes.add(this.above.element);
    this.schedule();
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    document.removeEventListener("scroll", this.schedule, LISTEN_OPTIONS);
    window.removeEventListener("resize", this.schedule);
    this.sizes.stop();
    this.above.element.remove();
    this.below.element.remove();
  }

  /** A new list. The row at the top of the screen stays where it is, unless the list is at its start. */
  setItems(items: readonly unknown[]): void {
    const isOnPage = this.isOnPage();
    const anchor = isOnPage ? this.rowOnScreen() : undefined;
    this.items = items;
    this.heights.setKeys(items.map((item, index) => this.block.keyOf(item, index)));
    if (!isOnPage) return this.show(0, Math.min(items.length, FIRST_ROWS), true);
    const place = anchor ? this.heights.keys.indexOf(anchor.row.key) : -1;
    const shift = place === -1 ? 0 : this.heights.topOf(place) - anchor!.listTop;
    const [first, end] = this.rangeFor(this.areaInList(shift), READY_SCREENS);
    this.keepInPlace(anchor?.row, () => this.show(first, end, true));
    this.schedule();
  }

  private readonly schedule = (): void => {
    this.frame ||= requestAnimationFrame(() => {
      this.frame = 0;
      this.run(() => this.update());
    });
  };

  private update(): void {
    if (!this.isOnPage()) return;
    this.watchParent();
    this.measure();
    const area = this.areaInList(0);
    const [fewestFirst, fewestEnd] = this.rangeFor(area, FEWEST_SCREENS);
    if (fewestFirst >= this.first && fewestEnd <= this.end) return this.setSpacers();
    const [first, end] = this.rangeFor(area, READY_SCREENS);
    this.keepInPlace(this.rowOnScreen()?.row, () => this.show(first, end, false));
    // The new rows can be shorter than the guess, so the next frame looks again.
    this.schedule();
  }

  /** A row that grows, such as one with an image, makes the parent grow. */
  private watchParent(): void {
    const parent = this.above.element.parentElement;
    if (this.isParentWatched || !parent) return;
    this.isParentWatched = true;
    this.sizes.add(parent);
  }

  private show(first: number, end: number, playsLeave: boolean): void {
    this.first = first;
    this.end = end;
    this.block.update(this.items.slice(first, end), first, playsLeave);
    this.setSpacers();
  }

  private setSpacers(): void {
    this.above.setHeight(this.heights.topOf(this.first));
    this.below.setHeight(this.heights.total - this.heights.topOf(this.end));
  }

  /** The distance to the next row is the height, so margins and gaps count too. */
  private measure(): void {
    const { rows } = this.block;
    const { width } = this.above.element.getBoundingClientRect();
    if (width !== this.width && this.width !== 0) this.heights.clear();
    this.width = width;
    let bottom = topOf(this.below.element);
    for (let i = rows.length - 1; i >= 0; i--) {
      const element = firstElementOf(rows[i]!);
      if (!element) continue;
      const top = topOf(element);
      if (bottom > top) this.heights.setHeight(this.first + i, bottom - top);
      bottom = top;
    }
    this.heights.setGuess();
  }

  /** The visible part, in pixels from the top of the list. */
  private areaInList(shift: number): Area {
    const { top, bottom } = visibleArea(scrollBoxOf(this.above.element));
    const listTop = topOf(this.above.element) - shift;
    return { top: top - listTop, bottom: bottom - listTop };
  }

  private rangeFor({ top, bottom }: Area, screens: number): [first: number, end: number] {
    if (this.items.length === 0) return [0, 0];
    const ready = (bottom - top) * screens;
    const first = this.heights.rowAt(top - ready);
    const end = this.heights.rowAt(bottom + ready) + 1;
    // An even start keeps :nth-child stripes on the same rows.
    return [first - (first % 2), end];
  }

  /** The first row that is on the screen, and where it starts in the list. None at the start of the list. */
  private rowOnScreen(): { row: Row; listTop: number } | undefined {
    const { top } = visibleArea(scrollBoxOf(this.above.element));
    const listTop = topOf(this.above.element);
    if (listTop >= top) return undefined;
    for (const row of this.block.rows) {
      const box = firstElementOf(row)?.getBoundingClientRect();
      if (box && box.bottom > top) return { row, listTop: box.top - listTop };
    }
    return undefined;
  }

  /** A row above can turn out taller than the guess. Scrolling by the difference hides that. */
  private keepInPlace(row: Row | undefined, change: () => void): void {
    const element = row && firstElementOf(row);
    const before = element ? topOf(element) : 0;
    change();
    if (!element?.isConnected) return;
    const moved = topOf(element) - before;
    if (Math.abs(moved) >= 1) scrollBoxOf(this.above.element).scrollTop += moved;
  }

  private isOnPage(): boolean {
    const { element } = this.above;
    return element.isConnected && element.getClientRects().length > 0;
  }
}

function topOf(element: Element): number {
  return element.getBoundingClientRect().top;
}

function firstElementOf(row: Row): Element | undefined {
  for (let node: Node | null = row.start; node && node !== row.end; node = node.nextSibling) {
    if (node instanceof Element) return node;
  }
  return undefined;
}
