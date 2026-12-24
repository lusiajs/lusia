/** `backgroundColor` as `background-color`. Custom properties keep their name. */
export function cssName(name: string): string {
  if (name.startsWith("--")) return name;
  return name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
}
