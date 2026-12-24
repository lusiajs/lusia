export interface SizeFeature {
  name: string;
  /** The App.lusia source. */
  source: string;
  /** Other files, by path relative to the app folder, such as child components and pages. */
  files?: Record<string, string>;
  /** Route path to page file. Set it when the feature needs routes; the app then has no main.ts. */
  routes?: Record<string, string>;
}

export interface SizeMeasure {
  name: string;
  minified: number;
  gzip: number;
}

export interface SizeRow extends SizeMeasure {
  /** Gzip bytes more than the base app. */
  extraGzip: number;
}

export interface SizeReport {
  base: string;
  rows: SizeRow[];
}
