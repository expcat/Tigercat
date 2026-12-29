export function captureContextMenuFocus(
  captureActiveElement: typeof import('../utils/focus-utils').captureActiveElement,
  trigger: HTMLElement | null
): HTMLElement | null {
  const doc = trigger?.ownerDocument
  const active = captureActiveElement(doc)
  // A menu can open programmatically while focus is still on a control outside the iframe.
  return active === doc?.body ? captureActiveElement() : active
}
