/** Columns of the terminal that gets the dev output. Infinity when the terminal reports none. */
export function terminalWidth(): number {
  const columns = process.stderr.columns;
  return columns && columns > 0 ? columns : Infinity;
}
