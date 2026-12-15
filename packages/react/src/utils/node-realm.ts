/**
 * DOM class checks for nodes that may belong to another same-origin document.
 *
 * React 19 creates a Portal's nodes in the target document, so a layer portaled
 * into a same-origin iframe holds nodes that fail this realm's `instanceof
 * Element` / `Node`. Each check falls back to the constructor of the node's own
 * window. Shared across this package's components; not exported from the package.
 * Mirrors the private `node-realm.ts` in `@expcat/tigercat-core`.
 */

function isNode(value: unknown): value is Node {
  return typeof Node !== 'undefined' && value instanceof Node
}

export function isNodeOfAnyRealm(value: unknown): value is Node {
  if (isNode(value)) return true
  const constructor = (value as Node | null | undefined)?.ownerDocument?.defaultView?.Node
  return typeof constructor === 'function' && value instanceof constructor
}

export function isElementOfAnyRealm(value: unknown): value is Element {
  return isNodeOfAnyRealm(value) && value.nodeType === 1
}

export function isSVGElementOfAnyRealm(value: unknown): value is SVGElement {
  if (typeof SVGElement !== 'undefined' && value instanceof SVGElement) return true
  const constructor = (value as Element | null | undefined)?.ownerDocument?.defaultView?.SVGElement
  return typeof constructor === 'function' && value instanceof constructor
}

export function isSVGSVGElementOfAnyRealm(value: unknown): value is SVGSVGElement {
  return isSVGElementOfAnyRealm(value) && value.localName === 'svg'
}
