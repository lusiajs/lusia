type ImportModule = (url: string) => Promise<unknown>;

const FAILED_URL = /dynamically imported module: (\S+)$/;

// Shared by every loader, so two loaders of one chunk ask for the same URL and get the same module.
const retries = new Map<string, number>();

const importModule: ImportModule = (url) => import(url);

function failedUrl(error: unknown): string | undefined {
  return error instanceof TypeError ? FAILED_URL.exec(error.message)?.[1] : undefined;
}

function retryUrl(url: string, retry: number): string {
  const next = new URL(url);
  next.searchParams.set("retry", String(retry));
  return next.href;
}

/** Makes each call after a failed fetch use a new URL, because Chromium never fetches a failed one again. */
export function chunkImport<M>(
  load: () => Promise<M>,
  importUrl: ImportModule = importModule,
): () => Promise<M> {
  let url: string | undefined;

  return async () => {
    const retry = url === undefined ? 0 : (retries.get(url) ?? 0);
    try {
      return url === undefined ? await load() : ((await importUrl(retryUrl(url, retry))) as M);
    } catch (error) {
      url ??= failedUrl(error);
      if (url !== undefined) retries.set(url, Math.max(retries.get(url) ?? 0, retry + 1));
      throw error;
    }
  };
}
