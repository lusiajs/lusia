export const USAGE = `Usage:
  lusia build  [dir] [--outdir dist] [--mode name] [--no-minify] [--no-cache] [--quiet]
  lusia dev    [dir] [--port 3000] [--mode name] [--no-cache] [--quiet]
  lusia format [paths...] [--check] [--no-cache] [--quiet]
  lusia lint   [paths...] [--fix] [--max-warnings 0] [--quiet]
  lusia check  [dir] [--quiet]
  lusia clean  [dir] [--quiet]

  dir       App folder with an index.html and optional lusia.config.json (default: .)
  check     Finds type errors in scripts, markup and props. Needs the typescript package
  clean     Deletes the .lusia/cache folder of the app (the disk caches). Nothing else
  paths     .lusia files, folders or globs (default: .)
  --outdir  Output folder, relative to the current folder (default: dist inside the app folder)
  --mode    Env file mode: also reads .env.NAME and .env.NAME.local (default: production for
            build, dev for dev). Only LUSIA_PUBLIC_ names reach client code
  --port    Dev server port (default: $PORT or 3000; if 3000 is taken, the next free port)
  --check   List the files that would change and exit 1, without writing
  --no-cache  Build without the disk caches (lusia build and dev). Format: format every file
              instead of skipping unchanged files
  --fix     Apply the safe lint fixes
  --max-warnings  Fail when there are more warnings than this (default: no limit)
  --quiet   Hide the summary output

Dev output (lusia dev), one block per save:
  hot       Component swapped in place, no page reload
  css       Styles swapped in place, no page reload
  reload    Full page reload
  error     Build error, or error in the browser
  wait      Time from the save until the build starts
  styles    Sass to CSS
  compile   .lusia files to JavaScript
  bundle    The bundler
  browser   From the publish until the page reports ready
  total     The build and publish, without wait and browser
  slow      A page change or task over 100 ms, or scrolling under 50 fps. Alt+P in the page
            opens the performance panel

Startup (lusia dev header), with a detail line under each part:
  boot      Bun start, and the config read
  types     Screen types written
  cache     Disk caches opened (.lusia/cache)
  styles   Sass to CSS: block count, cached or compiled
  compile   .lusia files to JavaScript: file count, slowest file
  bundle    The bundler: module count (from packages), output size
  server    Dev server start

Keys (lusia dev, in a terminal):
  d         Open the build report (↑↓ move, ←→ stage, s sort, enter expand, esc close)
  r         Rebuild and reload the page
  o         Open the Local URL in the browser
  u         Show the URLs again
  c         Clear the terminal
  h         List the keys
  Ctrl+C    Stop
`;
