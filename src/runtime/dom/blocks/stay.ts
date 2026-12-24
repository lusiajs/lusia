/**
 * Finds the rows that can stay where they are: the longest run already in order.
 * `places` holds the old place of each row in its new order, or -1 for a row that is new or must be placed again.
 * Returns 1 for each row that stays.
 */
export function rowsThatStay(places: Int32Array): Uint8Array {
  const stays = new Uint8Array(places.length);
  if (isInOrder(places)) return markPlaced(places, stays);
  // tails[n] is the row that ends the best run of n + 1 rows, and previous links each run backward.
  const tails = new Int32Array(places.length);
  const previous = new Int32Array(places.length);
  let longest = 0;
  for (let row = 0; row < places.length; row++) {
    const place = places[row]!;
    if (place === -1) continue;
    const length = runBefore(places, tails, longest, place);
    previous[row] = length > 0 ? tails[length - 1]! : -1;
    tails[length] = row;
    if (length === longest) longest++;
  }
  let row = longest > 0 ? tails[longest - 1]! : -1;
  while (row !== -1) {
    stays[row] = 1;
    row = previous[row]!;
  }
  return stays;
}

function markPlaced(places: Int32Array, stays: Uint8Array): Uint8Array {
  for (let row = 0; row < places.length; row++) if (places[row] !== -1) stays[row] = 1;
  return stays;
}

function isInOrder(places: Int32Array): boolean {
  let last = -1;
  for (const place of places) {
    if (place === -1) continue;
    if (place < last) return false;
    last = place;
  }
  return true;
}

/** How many rows the longest run that can come before `place` has. */
function runBefore(places: Int32Array, tails: Int32Array, longest: number, place: number): number {
  let low = 0;
  let high = longest;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (places[tails[middle]!]! < place) low = middle + 1;
    else high = middle;
  }
  return low;
}
