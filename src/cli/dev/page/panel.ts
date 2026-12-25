import { reportOf, reportText, type ReportSection } from "./report.ts";
import { PANEL_HTML } from "./panel-html.ts";
import type { Recorder } from "./recorder.ts";

/** The corner button and the panel. They sit in a shadow root, so the app's styles do not reach them. */
export function createPanel(startRecording: () => Recorder): void {
  const host = document.createElement("lusia-performance");
  const root = host.attachShadow({ mode: "open" });
  root.innerHTML = PANEL_HTML;
  const find = <T extends HTMLElement>(name: string): T =>
    root.querySelector<T>(`[data-part=${name}]`)!;
  const [open, panel, record, result, copy, hint] = [
    find<HTMLButtonElement>("open"),
    find("panel"),
    find<HTMLButtonElement>("record"),
    find("result"),
    find<HTMLButtonElement>("copy"),
    find("hint"),
  ];
  let recorder: Recorder | undefined;
  let text = "";

  const toggle = (): void => {
    panel.hidden = !panel.hidden;
  };

  const toggleRecording = (): void => {
    if (!recorder) {
      recorder = startRecording();
      record.textContent = "Stop";
      hint.textContent = "Recording. Do the slow thing now, then press Stop.";
      result.replaceChildren();
      copy.hidden = true;
      open.classList.add("is-recording");
      return;
    }
    const recording = recorder.stop();
    recorder = undefined;
    text = reportText(recording);
    record.textContent = "Record";
    hint.textContent = text.split("\n", 1)[0]!;
    result.replaceChildren(...reportOf(recording).map(sectionElement));
    copy.hidden = false;
    open.classList.remove("is-recording");
  };

  open.onclick = toggle;
  find("close").onclick = toggle;
  record.onclick = toggleRecording;
  copy.onclick = async () => {
    await navigator.clipboard.writeText(text);
    copy.textContent = "Copied";
    setTimeout(() => (copy.textContent = "Copy as text"), 1500);
  };
  addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.altKey && event.code === "KeyP") {
      event.preventDefault();
      toggle();
    }
  });
  document.documentElement.append(host);
}

function sectionElement({ title, rows }: ReportSection): HTMLElement {
  const section = element("section", "");
  section.append(element("h2", "", title));
  for (const { label, value, isSlow, isPart } of rows) {
    const row = element("div", `row${isSlow ? " is-slow" : ""}${isPart ? " is-part" : ""}`);
    row.append(element("span", "", label), element("b", "", value));
    section.append(row);
  }
  return section;
}

function element(tag: string, className: string, text = ""): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}
