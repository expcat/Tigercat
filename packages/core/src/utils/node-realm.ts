/**
 * DOM class checks for nodes that may belong to another same-origin document.
 *
 * A layer portaled into an iframe holds nodes that fail this realm's
 * `instanceof Element` / `Node`, and a node created by another document keeps
 * that realm's prototypes after it is adopted into this one, so once the fast
 * path fails each check reads the node's own properties instead of a
 * constructor. Shared across Core utils; not exported from the package.
 */

function isNode(value: unknown): value is Node {
  return typeof Node !== 'undefined' && value instanceof Node
}

/**
 * A node of another realm: portaled into a same-origin iframe, or adopted from one.
 * A Document has no `ownerDocument` and is only recognized in this realm.
 */
export function isNodeOfAnyRealm(value: unknown): value is Node {
  if (isNode(value)) return true
  if (typeof value !== 'object' || value === null) return false
  const { nodeType, ownerDocument } = value as Node
  return (
    Number.isInteger(nodeType) && nodeType >= 1 && nodeType <= 12 && ownerDocument?.nodeType === 9
  )
}

export function isElementOfAnyRealm(value: unknown): value is Element {
  return isNodeOfAnyRealm(value) && value.nodeType === 1
}

export function isSVGElementOfAnyRealm(value: unknown): value is SVGElement {
  return isElementOfAnyRealm(value) && value.namespaceURI === 'http://www.w3.org/2000/svg'
}
