import { relative } from "node:path";

/** The path from the current folder, as printed in messages. */
export function displayPath(file: string): string {
  return relative(process.cwd(), file) || file;
}
