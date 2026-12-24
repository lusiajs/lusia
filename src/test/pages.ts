export interface OpenPage {
  root: HTMLElement;
  remove: () => Promise<void>;
}

const open = new Set<OpenPage>();

export function openPage(page: OpenPage): void {
  open.add(page);
}

export function closePage(page: OpenPage): void {
  open.delete(page);
}

/** The roots of the pages still open. A search skips the pages it does not belong to. */
export function openRoots(): HTMLElement[] {
  return [...open].map((page) => page.root);
}

/** A page that fails to remove does not stop the others. The first error is thrown at the end. */
export async function removeAllPages(): Promise<void> {
  let failure: unknown;
  for (const page of [...open]) {
    try {
      await page.remove();
    } catch (error) {
      failure ??= error;
    }
  }
  if (failure !== undefined) throw failure;
}
