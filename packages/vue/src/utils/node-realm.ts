/**
 * DOM class checks for nodes that may belong to another same-origin document.
 *
 * Vue creates every rendered node with this realm's `document` and Teleport only
 * moves them, but a layer teleported into a same-origin iframe still meets that
 * document's own nodes as focus targets or content a consumer inserted. Those
 * fail this realm's `instanceof Element` / `Node`, so each check falls back to
 * the constructor of the node's own window. Shared across this package's
 * components; not exported from the package. Mirrors the private `node-realm.ts`
 * in `@expcat/tigercat-core`.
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
