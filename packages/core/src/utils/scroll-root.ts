/**
 * Shared scroll-root resolution for Affix, BackTop, Anchor, and ScrollSpy.
 *
 * One input type (selector / Element / Window / getter) and one fallback:
 * invalid or missing targets become `window` and `devWarn`, they never throw.
 */

import type { ScrollRootInput } from '../types/scroll-root'
import { devWarn } from './dev-warn'
import { isBrowser } from './env'
import {
  getAccessibleWindowDocument,
  isDocumentOfAnyRealm,
  isElementOfAnyRealm,
  isWindowOfAnyRealm
} from './node-realm'

export interface ScrollRootRect {
  top: number
  left: number
  right: number
  bottom: number
  width: number
  height: number
}

export interface ResolvedScrollRoot {
  /** Window or Element. `null` only when `document` is unavailable (SSR). */
  target: Window | Element | null
  isWindow: boolean
  getRect: () => ScrollRootRect
}

const EMPTY_RECT: ScrollRootRect = {
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0
}

const MAX_GETTER_DEPTH = 4

function windowRect(win?: Window | null): ScrollRootRect {
  if (!isBrowser()) return { ...EMPTY_RECT }
  const target = win ?? window
  return {
    top: 0,
    left: 0,
    right: target.innerWidth,
    bottom: target.innerHeight,
    width: target.innerWidth,
    height: target.innerHeight
  }
}

function elementRect(el: Element): ScrollRootRect {
  const r = el.getBoundingClientRect()
  return {
    top: r.top,
    left: r.left,
    right: r.right,
    bottom: r.bottom,
    width: r.width,
    height: r.height
  }
}

export function createWindowScrollRoot(target?: Window): ResolvedScrollRoot {
  const fallback = isBrowser() ? window : null
  let win = target ?? fallback
  if (win && !getAccessibleWindowDocument(win)) {
    devWarn(
      'scrollRoot.crossOrigin',
      '[Tigercat] Scroll target Window is cross-origin and inaccessible. Falling back to window.'
    )
    win = fallback
  }
  return {
    target: win,
    isWindow: true,
    getRect: () => windowRect(win)
  }
}

function isWindowValue(value: unknown): value is Window {
  return isBrowser() && isWindowOfAnyRealm(value)
}

function isElementValue(value: unknown): value is Element {
  return isBrowser() && isElementOfAnyRealm(value)
}

/**
 * `querySelectorAll` that never throws on a bad selector.
 */
export function querySelectorAllSafe(
  selector: string,
  root: ParentNode | null | undefined = isBrowser() ? document : null
): Element[] {
  if (!root || typeof root.querySelectorAll !== 'function') return []
  try {
    return Array.from(root.querySelectorAll(selector))
  } catch {
    return []
  }
}

export function querySelectorSafe(selector: string, root?: ParentNode | null): Element | null {
  return querySelectorAllSafe(selector, root)[0] ?? null
}

function resolveSelector(selector: string, doc?: Document | null): ResolvedScrollRoot {
  if (!isBrowser()) return createWindowScrollRoot()
  const queryDoc = doc ?? document
  const fallbackWin = queryDoc.defaultView ?? undefined

  let matches: Element[]
  try {
    matches = Array.from(queryDoc.querySelectorAll(selector))
  } catch {
    devWarn(
      `scrollRoot.invalidSelector:${selector}`,
      `[Tigercat] Invalid scroll target selector "${selector}". Falling back to window.`
    )
    return createWindowScrollRoot(fallbackWin)
  }

  if (matches.length === 0) {
    devWarn(
      `scrollRoot.missing:${selector}`,
      `[Tigercat] Scroll target "${selector}" matched no elements. Falling back to window.`
    )
    return createWindowScrollRoot(fallbackWin)
  }

  if (matches.length > 1) {
    devWarn(
      `scrollRoot.multiple:${selector}`,
      `[Tigercat] Scroll target "${selector}" matched ${matches.length} elements. Using the first.`
    )
  }

  const el = matches[0]
  return {
    target: el,
    isWindow: false,
    getRect: () => elementRect(el)
  }
}

export interface ResolveScrollRootOptions {
  /**
   * Element used to walk for the nearest overflow ancestor when `input` is
   * omitted, and the query document for string selectors. Ignored for explicit
   * Element / Window / Document inputs.
   */
  from?: Element | null
  depth?: number
}

const OVERFLOW_RE = /(auto|scroll|overlay)/

/**
 * Walk ancestors of `from` and return the nearest element whose computed
 * overflow is auto/scroll/overlay. `html` / `body` are skipped so the
 * document scroller stays `window`.
 */
export function findNearestOverflowAncestor(from?: Element | null): Element | null {
  if (!from || !isBrowser()) return null
  const doc = from.ownerDocument ?? document
  const view = doc.defaultView ?? window
  let node: Element | null = from.parentElement
  while (node && node !== doc.documentElement && node !== doc.body) {
    let style: CSSStyleDeclaration
    try {
      style = view.getComputedStyle(node)
    } catch {
      node = node.parentElement
      continue
    }
    const html = node as HTMLElement
    const overflowY =
      style.overflowY || html.style.overflowY || style.overflow || html.style.overflow
    const overflowX =
      style.overflowX || html.style.overflowX || style.overflow || html.style.overflow
    if (OVERFLOW_RE.test(overflowY) || OVERFLOW_RE.test(overflowX)) {
      return node
    }
    node = node.parentElement
  }
  return null
}

function fromElementRoot(from?: Element | null): ResolvedScrollRoot {
  const ancestor = findNearestOverflowAncestor(from)
  if (!ancestor) return createWindowScrollRoot(from?.ownerDocument?.defaultView ?? undefined)
  return {
    target: ancestor,
    isWindow: false,
    getRect: () => elementRect(ancestor)
  }
}

/**
 * Resolve a scroll root from a CSS selector, Element, Window, Document, or getter.
 *
 * Invalid selectors, empty results, and thrown getters fall back to `window`.
 * Multiple matches use the first node and warn.
 * When `input` is omitted and `options.from` is set, the nearest overflow
 * ancestor of `from` is used (then `window`).
 */
export function resolveScrollRoot(
  input?: ScrollRootInput,
  options: ResolveScrollRootOptions = {}
): ResolvedScrollRoot {
  const depth = options.depth ?? 0
  if (depth > MAX_GETTER_DEPTH) {
    devWarn(
      'scrollRoot.cycle',
      '[Tigercat] Scroll target getter nested too deeply. Falling back to window.'
    )
    return createWindowScrollRoot()
  }

  if (input === undefined) {
    return fromElementRoot(options.from)
  }

  if (input === null) {
    return createWindowScrollRoot()
  }

  if (typeof input === 'function') {
    try {
      return resolveScrollRoot(input(), { ...options, depth: depth + 1 })
    } catch {
      devWarn('scrollRoot.getter', '[Tigercat] Scroll target getter threw. Falling back to window.')
      return createWindowScrollRoot()
    }
  }

  if (typeof input === 'string') {
    const trimmed = input.trim()
    if (!trimmed) return createWindowScrollRoot()
    let doc: Document | undefined
    try {
      doc = options.from?.ownerDocument ?? undefined
    } catch {
      doc = undefined
    }
    return resolveSelector(trimmed, doc)
  }

  if (isWindowValue(input)) {
    return createWindowScrollRoot(input)
  }

  if (isBrowser() && isDocumentOfAnyRealm(input)) {
    let win: Window | undefined
    try {
      win = input.defaultView ?? undefined
    } catch {
      win = undefined
    }
    return createWindowScrollRoot(win)
  }

  if (isElementValue(input)) {
    return {
      target: input,
      isWindow: false,
      getRect: () => elementRect(input)
    }
  }

  devWarn(
    'scrollRoot.invalid',
    '[Tigercat] Scroll target is not a selector, Element, or Window. Falling back to window.'
  )
  return createWindowScrollRoot()
}

export function getScrollRootEventTarget(root: ResolvedScrollRoot): EventTarget | null {
  if (!root.target) return null
  return root.target
}

export function isSameScrollRoot(a: ResolvedScrollRoot, b: ResolvedScrollRoot): boolean {
  return a.target === b.target
}
