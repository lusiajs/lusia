import { lusiaError } from "#compiler/errors/create.ts";

const CHECKABLE = new Set(["checkbox", "radio"]);

/** Sets the value, then fires input and change, as typing and leaving a field do. */
export function fillField(element: Element, value: string): void {
  if (element.tagName === "SELECT") return fillSelect(element as HTMLSelectElement, value);
  if (isTextField(element)) {
    (element as HTMLInputElement).value = value;
    fire(element, "input");
    fire(element, "change");
    return;
  }
  throw lusiaError("L2098", { kind: describe(element) });
}

function fillSelect(select: HTMLSelectElement, value: string): void {
  if (!Array.from(select.options).some((option) => option.value === value)) {
    throw lusiaError("L2099", { value });
  }
  select.value = value;
  fire(select, "input");
  fire(select, "change");
}

function isTextField(element: Element): boolean {
  if (element.tagName === "TEXTAREA") return true;
  return element.tagName === "INPUT" && !CHECKABLE.has((element as HTMLInputElement).type);
}

function describe(element: Element): string {
  if (element.tagName === "INPUT") {
    const type = (element as HTMLInputElement).type;
    if (CHECKABLE.has(type)) return `a ${type}`;
  }
  return `a <${element.tagName.toLowerCase()}>`;
}

function fire(element: Element, type: string): void {
  element.dispatchEvent(new Event(type, { bubbles: true }));
}
