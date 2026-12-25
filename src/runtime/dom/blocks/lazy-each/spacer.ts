const SPACER_STYLE = "margin:0;padding:0;border:0;list-style:none;visibility:hidden";

/** An empty element that takes the room of the rows that are not on the page. */
export interface Spacer {
  readonly element: HTMLElement;
  setHeight(height: number): void;
}

/** Lists and tables accept only their own row element, so the spacer is one of those. */
export function createSpacer(parent: Node): Spacer {
  const name = parent.nodeName;
  if (name === "TBODY" || name === "TABLE") return tableSpacer();
  const element = document.createElement(name === "UL" || name === "OL" ? "li" : "div");
  return withHeight(element, element);
}

function tableSpacer(): Spacer {
  const row = document.createElement("tr");
  const cell = row.insertCell();
  cell.colSpan = 1000;
  return withHeight(row, cell);
}

function withHeight(element: HTMLElement, sized: HTMLElement): Spacer {
  element.setAttribute("aria-hidden", "true");
  for (const one of new Set([element, sized])) one.style.cssText = SPACER_STYLE;
  return {
    element,
    setHeight: (height) => {
      sized.style.height = `${height}px`;
    },
  };
}
