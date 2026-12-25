/** Call after GlobalRegistrator.register(). */
export function fixHappyDom(): void {
  // happy-dom has no hit testing. Hash scrolling asks it for the header at the top edge.
  document.elementsFromPoint ??= () => [];

  // A browser's select.remove() takes the select out of its parent. happy-dom's fails. With an index it removes an option.
  const removeOption = HTMLSelectElement.prototype.remove;
  HTMLSelectElement.prototype.remove = function remove(this: HTMLSelectElement, index?: number) {
    if (index !== undefined) return removeOption.call(this, index);
    // this is not the node in the parent's list here, so look the node up by isSameNode.
    const parent = this.parentNode;
    if (!parent) return;
    const child = Array.from(parent.childNodes).find((node) => node.isSameNode(this));
    if (child) parent.removeChild(child);
  };
}
