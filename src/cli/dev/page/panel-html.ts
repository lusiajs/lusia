export const PANEL_HTML = `<style>
  :host { all: initial; }
  * { box-sizing: border-box; }
  button { font: inherit; color: inherit; background: #2b2f3a; border: 0; border-radius: 6px; padding: 6px 12px; cursor: pointer; }
  button:focus-visible { outline: 2px solid #8ab4ff; outline-offset: 2px; }
  .open, .panel { position: fixed; left: 12px; z-index: 2147483646; font: 13px/1.5 system-ui, sans-serif; color: #e8eaf0; }
  .open { bottom: 12px; opacity: .6; font-size: 12px; padding: 4px 10px; }
  .open:hover, .open:focus-visible { opacity: 1; }
  .open.is-recording { background: #b3261e; opacity: 1; }
  .panel { bottom: 52px; width: min(440px, calc(100vw - 24px)); max-height: min(560px, calc(100vh - 72px)); overflow: auto; padding: 16px; background: #171a21; border: 1px solid #343a48; border-radius: 10px; box-shadow: 0 8px 32px #0008; }
  [hidden] { display: none; }
  header { display: flex; gap: 8px; align-items: center; }
  h1 { flex: 1; margin: 0; font-size: 15px; }
  h2 { margin: 16px 0 4px; font-size: 12px; font-weight: 600; color: #a5adbf; }
  p { margin: 12px 0 0; color: #a5adbf; }
  .row { display: flex; justify-content: space-between; gap: 16px; padding: 2px 0; }
  .row span { overflow-wrap: anywhere; }
  .row b { font-weight: 500; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .is-part { padding-left: 16px; color: #a5adbf; }
  .is-slow b { color: #ffb454; }
  .copy { margin-top: 16px; }
</style>
<button class="open" data-part="open" title="Performance (Alt+P)">Performance</button>
<div class="panel" data-part="panel" role="dialog" aria-label="Performance" hidden>
  <header>
    <h1>Performance</h1>
    <button data-part="record">Record</button>
    <button data-part="close" aria-label="Close">Close</button>
  </header>
  <p data-part="hint" aria-live="polite">Press Record, do the slow thing, then press Stop.</p>
  <div data-part="result"></div>
  <button class="copy" data-part="copy" hidden>Copy as text</button>
</div>`;
