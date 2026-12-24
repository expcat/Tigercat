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
  try {
    const { nodeType, ownerDocument } = value as Node
    return (
      Number.isInteger(nodeType) && nodeType >= 1 && nodeType <= 12 && ownerDocument?.nodeType === 9
    )
  } catch {
    return false
  }
}

export function isElementOfAnyRealm(value: unknown): value is Element {
  if (!isNodeOfAnyRealm(value)) return false
  try {
    return value.nodeType === 1
  } catch {
    return false
  }
}

export function isSVGElementOfAnyRealm(value: unknown): value is SVGElement {
  return isElementOfAnyRealm(value) && value.namespaceURI === 'http://www.w3.org/2000/svg'
}

/**
 * Cross-realm Window check. `win.window === win` is readable even on a
 * cross-origin window; reading `win.document` on it throws and returns null.
 */
export function isWindowOfAnyRealm(value: unknown): value is Window {
  if (typeof value !== 'object' || value === null) return false
  try {
    return (value as Window).window === value
  } catch {
    return false
  }
}

export function isDocumentOfAnyRealm(value: unknown): value is Document {
  if (typeof value !== 'object' || value === null) return false
  try {
    return (value as Document).nodeType === 9
  } catch {
    return false
  }
}

/** Document owned by a window, or `null` when cross-origin access is denied. */
export function getAccessibleWindowDocument(win: Window): Document | null {
  try {
    return win.document ?? null
  } catch {
    return null
  }
}

/** Owner document of a scroll container (Element or Window). */
export function getContainerOwnerDocument(
  target: HTMLElement | Window | null | undefined
): Document | null {
  const fallback = typeof document !== 'undefined' ? document : null
  if (!target) return fallback
  try {
    if (isWindowOfAnyRealm(target)) {
      return getAccessibleWindowDocument(target) ?? fallback
    }
    return target.ownerDocument ?? fallback
  } catch {
    return fallback
  }
}
