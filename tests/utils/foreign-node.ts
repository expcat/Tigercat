/**
 * Build an element that stands in for a node adopted from another same-origin document.
 *
 * Such a node keeps its own realm's prototypes after `appendChild` moves it into this
 * document, so it fails every `instanceof Node` / `Element` / `HTMLElement` of this
 * realm while `ownerDocument` already points at this document. happy-dom shares one
 * set of constructors across all of its windows, so the only way to get that shape is
 * to clone the prototype chain: every level is a fresh object carrying the same
 * property descriptors, and no prototype object of this realm is on it.
 */
export function createAdoptedElement(tagName: string): HTMLElement {
  const element = document.createElement(tagName)
  const prototypes: object[] = []
  for (let proto = Object.getPrototypeOf(element) as object | null; proto;) {
    prototypes.unshift(proto)
    proto = Object.getPrototypeOf(proto) as object | null
  }
  let chain: object | null = null
  for (const proto of prototypes) {
    const clone = Object.create(chain)
    Object.defineProperties(clone, Object.getOwnPropertyDescriptors(proto))
    chain = clone
  }
  return Object.setPrototypeOf(element, chain)
}
