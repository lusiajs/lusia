/** The height of a row before any row has been measured. */
const FIRST_GUESS = 40;

/** Where each row of the whole list starts, from measured heights and a guess for the rest. */
export class RowHeights {
  private heights = new Float64Array(0);
  private tops = new Float64Array(1);
  private byKey = new Map<unknown, number>();
  private guess = 0;
  private isStale = true;
  keys: readonly unknown[] = [];

  /** Takes a new list. A row that is still in it keeps its height. */
  setKeys(keys: readonly unknown[]): void {
    this.keys = keys;
    this.heights = new Float64Array(keys.length);
    const known = this.byKey;
    this.byKey = new Map();
    for (let i = 0; known.size > 0 && i < keys.length; i++) {
      const height = known.get(keys[i]);
      if (height !== undefined) this.setHeight(i, height);
    }
    this.isStale = true;
  }

  /** Forgets every height, for when the list gets a new width and text wraps again. */
  clear(): void {
    this.byKey.clear();
    this.heights.fill(0);
    this.guess = 0;
    this.isStale = true;
  }

  setHeight(index: number, height: number): void {
    if (this.heights[index] === height) return;
    this.heights[index] = height;
    this.byKey.set(this.keys[index], height);
    this.isStale = true;
  }

  /** The first measured rows set the guess. It stays, so the scrollbar does not move with each new row. */
  setGuess(): void {
    if (this.guess > 0 || this.byKey.size === 0) return;
    const known = [...this.byKey.values()];
    this.guess = known.reduce((sum, height) => sum + height, 0) / known.length;
    this.isStale = true;
  }

  get total(): number {
    return this.topOf(this.keys.length);
  }

  topOf(index: number): number {
    if (this.isStale) this.addUp();
    return this.tops[index]!;
  }

  /** The row at `offset` pixels from the top of the list. */
  rowAt(offset: number): number {
    if (this.isStale) this.addUp();
    let low = 0;
    let high = Math.max(0, this.keys.length - 1);
    while (low < high) {
      const middle = (low + high + 1) >> 1;
      if (this.tops[middle]! <= offset) low = middle;
      else high = middle - 1;
    }
    return low;
  }

  private addUp(): void {
    const guess = this.guess || FIRST_GUESS;
    if (this.tops.length !== this.heights.length + 1) {
      this.tops = new Float64Array(this.heights.length + 1);
    }
    for (let i = 0; i < this.heights.length; i++) {
      this.tops[i + 1] = this.tops[i]! + (this.heights[i] || guess);
    }
    this.isStale = false;
  }
}
