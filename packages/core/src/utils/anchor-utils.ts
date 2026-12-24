/**
 * Anchor component utilities
 * Shared styles and helpers for Anchor components
 */

import type { AnchorDirection } from '../types/anchor'
import type { ScrollRootInput } from '../types/scroll-root'
import { isBrowser } from './env'
import { prefersReducedMotion } from './transition'
import { sectionScrollBehavior } from './section-scroll-utils'
import { resolveScrollRoot } from './scroll-root'
import { getContainerOwnerDocument, isWindowOfAnyRealm } from './node-realm'

function isWindowContainer(container: HTMLElement | Window): container is Window {
  return isBrowser() && isWindowOfAnyRealm(container)
}

function getContainerWindow(container: HTMLElement | Window): Window | null {
  if (isWindowContainer(container)) return container
  return container.ownerDocument?.defaultView ?? (isBrowser() ? window : null)
}

/**
 * Base anchor wrapper classes
 */
export const anchorBaseClasses = 'relative'

/**
 * Anchor ink container classes (vertical)
 */
export const anchorInkContainerVerticalClasses =
  'absolute start-0 top-0 bottom-0 w-0.5 bg-[var(--tiger-border)] rounded-full'

/**
 * Anchor ink container classes (horizontal)
 */
export const anchorInkContainerHorizontalClasses =
  'absolute start-0 end-0 bottom-0 h-0.5 bg-[var(--tiger-border)] rounded-full'

/**
 * Active ink indicator classes (vertical)
 */
export const anchorInkActiveVerticalClasses =
  'absolute w-0.5 bg-[var(--tiger-primary)] rounded-full transition-[top,height] duration-200 ease-in-out motion-reduce:transition-none'

/**
 * Active ink indicator classes (horizontal)
 */
export const anchorInkActiveHorizontalClasses =
  'absolute h-0.5 bg-[var(--tiger-primary)] rounded-full transition-[inset-inline-start,width] duration-200 ease-in-out motion-reduce:transition-none'

/**
 * Anchor link list classes (vertical)
 */
export const anchorLinkListVerticalClasses = 'ps-4 space-y-2'

/**
 * Anchor link list classes (horizontal)
 */
export const anchorLinkListHorizontalClasses = 'flex items-center gap-x-4 pb-2'

export const anchorNestedListClasses = 'ps-3 mt-1 space-y-1'

/**
 * Active color uses the location token. Tailwind's `aria-current:` variant
 * only matches `aria-current="true"`, and a second plain `text-*` utility
 * loses to the base color in stylesheet order.
 */
export const anchorLinkBaseClasses =
  'block text-sm text-[var(--tiger-text-secondary)] hover:text-[var(--tiger-primary)] aria-[current=location]:text-[var(--tiger-primary)] aria-[current=location]:font-medium transition-colors duration-200 motion-reduce:transition-none whitespace-nowrap'

/**
 * Anchor link active classes
 */
export const anchorLinkActiveClasses = 'font-medium'

/**
 * Get anchor nav classes. Affix is a real Affix wrapper, not a naked `fixed`.
 */
export function getAnchorWrapperClasses(className?: string): string {
  return [anchorBaseClasses, className].filter(Boolean).join(' ')
}

/**
 * Get anchor ink container classes based on direction
 */
export function getAnchorInkContainerClasses(direction: AnchorDirection): string {
  return direction === 'vertical'
    ? anchorInkContainerVerticalClasses
    : anchorInkContainerHorizontalClasses
}

/**
 * Get active ink indicator classes based on direction
 */
export function getAnchorInkActiveClasses(direction: AnchorDirection): string {
  return direction === 'vertical'
    ? anchorInkActiveVerticalClasses
    : anchorInkActiveHorizontalClasses
}

/**
 * Get anchor link list classes based on direction
 */
export function getAnchorLinkListClasses(direction: AnchorDirection): string {
  return direction === 'vertical' ? anchorLinkListVerticalClasses : anchorLinkListHorizontalClasses
}

/**
 * Get anchor link classes based on active state
 */
export function getAnchorLinkClasses(active: boolean, className?: string): string {
  return [anchorLinkBaseClasses, active && anchorLinkActiveClasses, className]
    .filter(Boolean)
    .join(' ')
}

/**
 * Get target element from href
 */
export function getAnchorTargetElement(href: string, doc?: Document | null): HTMLElement | null {
  if (!isBrowser() || doc === null) {
    return null
  }
  const targetDoc = doc ?? document

  if (!href || !href.startsWith('#')) {
    return null
  }

  const id = href.slice(1)
  if (!id) {
    return null
  }

  return targetDoc.getElementById(id)
}

/**
 * Get scroll top of container
 */
export function getContainerScrollTop(container: HTMLElement | Window): number {
  if (!isBrowser()) {
    return (container as HTMLElement | undefined)?.scrollTop ?? 0
  }

  if (isWindowContainer(container)) {
    return container.scrollY || container.document.documentElement.scrollTop
  }
  return (container as HTMLElement).scrollTop
}

/**
 * Get element offset relative to container using the same rect space as observers.
 */
export function getElementOffsetTop(element: HTMLElement, container: HTMLElement | Window): number {
  if (!isBrowser()) {
    return 0
  }

  if (isWindowContainer(container)) {
    return element.getBoundingClientRect().top + container.scrollY
  }

  const containerEl = container as HTMLElement
  return (
    element.getBoundingClientRect().top -
    containerEl.getBoundingClientRect().top +
    containerEl.scrollTop
  )
}

export function resolveAnchorScrollContainer(
  input?: ScrollRootInput,
  from?: Element | null
): HTMLElement | Window {
  const root = resolveScrollRoot(input, { from })
  if (!root.target || root.isWindow) {
    if (root.isWindow && root.target) return root.target as Window
    return isBrowser() ? window : (null as unknown as Window)
  }
  return root.target as HTMLElement
}

export interface AnchorClickLike {
  defaultPrevented?: boolean
  button?: number
  metaKey?: boolean
  ctrlKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}

export function shouldHandleAnchorClick(
  event: AnchorClickLike,
  options: { target?: string; hasTargetElement: boolean }
): boolean {
  if (event.defaultPrevented) return false
  if ((event.button ?? 0) !== 0) return false
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return false
  if (options.target === '_blank') return false
  if (!options.hasTargetElement) return false
  return true
}

export function resolveActiveAnchorHref(
  href: string,
  getCurrentAnchor?: (activeLink: string) => string
): string {
  return getCurrentAnchor ? getCurrentAnchor(href) : href
}

/**
 * Same-document hash update.
 *
 * `about:srcdoc` (sandboxed example iframes) reports `location.href` as
 * `about:srcdoc` while `location.pathname` can be a parent path such as
 * `/vue/srcdoc`. Concatenating that path and calling `replaceState` resolves
 * against the parent base URL and throws SecurityError. Only http(s) document
 * URLs can be rewritten; a refused write must not escape to the caller.
 */
export function replaceAnchorHash(href: string, doc?: Document | null): void {
  if (!isBrowser() || !href.startsWith('#')) return
  const targetDoc = doc ?? document
  const win = targetDoc.defaultView ?? window
  let current = ''
  try {
    current = win.location.href
  } catch {
    return
  }
  if (!/^https?:/i.test(current)) return
  let next = ''
  try {
    const url = new URL(current)
    // Hash routers own this fragment; scrolling must not replace their route.
    if (url.hash === href || url.hash.startsWith('#/')) return
    url.hash = href
    next = url.href
  } catch {
    return
  }
  try {
    win.history.replaceState(win.history.state, '', next)
  } catch {
    // Opaque-origin sandboxes can still refuse a same-document hash write.
  }
}

export function findAnchorLinkElement(root: Element, href: string): HTMLElement | null {
  const nodes = root.querySelectorAll<HTMLElement>('[data-anchor-href]')
  for (const node of nodes) {
    if (node.getAttribute('data-anchor-href') === href) return node
  }
  return null
}

export function getAnchorInkStyle(
  direction: AnchorDirection,
  linkRect: { top: number; left: number; right: number; width: number; height: number },
  rootRect: { top: number; left: number; right: number },
  dir: 'ltr' | 'rtl' = 'ltr'
): Record<string, string> {
  if (direction === 'vertical') {
    return {
      top: `${linkRect.top - rootRect.top}px`,
      height: `${linkRect.height}px`,
      insetInlineStart: '',
      width: ''
    }
  }
  const inlineStart =
    dir === 'rtl' ? rootRect.right - linkRect.right : linkRect.left - rootRect.left
  return {
    insetInlineStart: `${inlineStart}px`,
    width: `${linkRect.width}px`,
    top: '',
    height: ''
  }
}

export function sortAnchorHrefsByDocumentOrder(
  entries: Array<{ href: string; node: Element }>
): string[] {
  const sorted = [...entries].sort((a, b) => {
    if (a.node === b.node) return 0
    const position = a.node.compareDocumentPosition(b.node)
    if (position & Node.DOCUMENT_POSITION_FOLLOWING) return -1
    if (position & Node.DOCUMENT_POSITION_PRECEDING) return 1
    return 0
  })
  const hrefs: string[] = []
  for (const entry of sorted) {
    if (!hrefs.includes(entry.href)) hrefs.push(entry.href)
  }
  return hrefs
}

/**
 * Scroll to element with smooth animation
 */
export function scrollToAnchor(
  href: string,
  container: HTMLElement | Window,
  targetOffset: number = 0
): void {
  if (!isBrowser()) {
    return
  }

  const doc = getContainerOwnerDocument(container)
  const element = getAnchorTargetElement(href, doc)
  if (!element) {
    return
  }

  const top = getElementOffsetTop(element, container) - targetOffset
  const scrollTarget = isWindowContainer(container) ? container : (container as HTMLElement)
  const win = getContainerWindow(container)
  let reduceMotion = prefersReducedMotion()
  try {
    if (win && typeof win.matchMedia === 'function') {
      reduceMotion = win.matchMedia('(prefers-reduced-motion: reduce)').matches
    }
  } catch {
    // Keep the global reduced-motion reading when the window cannot be queried.
  }
  const behavior = sectionScrollBehavior(reduceMotion)
  scrollTarget.scrollTo({ top, behavior })
}

/**
 * Last href in document order whose section top is at or above `offsetLine`.
 *
 * Offset line is `rootTop + offsetTop + bounds` (viewport/rect space) or
 * `scrollTop + targetOffset + bounds` (container scroll space). Sections whose
 * top cannot be resolved are skipped. If none qualify, the first link.
 */
export function findActiveAnchorAtOffsetLine(
  links: string[],
  getSectionTop: (href: string) => number | null,
  offsetLine: number
): string {
  if (links.length === 0) {
    return ''
  }

  for (let i = links.length - 1; i >= 0; i--) {
    const href = links[i]
    const top = getSectionTop(href)
    if (top !== null && top <= offsetLine) {
      return href
    }
  }

  return links[0] || ''
}

/**
 * Heading closest to the offset line.
 *
 * `findActiveAnchorAtOffsetLine` stays on the last heading already past the
 * line, so a short page whose next heading never reaches the line never
 * updates. Distance fixes that: the heading nearest the line wins. Equal
 * distance prefers the heading at or above the line.
 */
export function findNearestAnchorToOffsetLine(
  links: string[],
  getSectionTop: (href: string) => number | null,
  offsetLine: number
): string {
  if (links.length === 0) return ''

  let best = ''
  let bestDistance = Number.POSITIVE_INFINITY
  let bestAbove = false

  for (const href of links) {
    const top = getSectionTop(href)
    if (top === null) continue
    const distance = Math.abs(top - offsetLine)
    const above = top <= offsetLine
    const closer = distance < bestDistance
    const tiePrefersAbove = distance === bestDistance && above && !bestAbove
    if (closer || tiePrefersAbove) {
      best = href
      bestDistance = distance
      bestAbove = above
    }
  }

  return best || links[0] || ''
}

/**
 * Find current active anchor based on scroll position
 */
export function findActiveAnchor(
  links: string[],
  container: HTMLElement | Window,
  bounds: number = 5,
  targetOffset: number = 0
): string {
  if (links.length === 0) {
    return ''
  }

  if (!isBrowser()) {
    return links[0] || ''
  }

  const scrollTop = getContainerScrollTop(container)
  const offsetLine = scrollTop + targetOffset + bounds
  const doc = getContainerOwnerDocument(container)

  return findActiveAnchorAtOffsetLine(
    links,
    (href) => {
      const element = getAnchorTargetElement(href, doc)
      if (!element) {
        return null
      }
      return getElementOffsetTop(element, container)
    },
    offsetLine
  )
}

const DEFAULT_SCROLL_LOCK_IDLE_MS = 150
const DEFAULT_SCROLL_LOCK_TIMEOUT_MS = 2000

export interface ProgrammaticScrollLock {
  isLocked: () => boolean
  lock: () => void
  unlock: () => void
  dispose: () => void
}

export interface ProgrammaticScrollLockOptions {
  /** Idle ms with no scroll events before unlocking (no-scrollend fallback). @default 150 */
  idleMs?: number
  /** Safety timeout so the lock cannot stick forever. @default 2000 */
  timeoutMs?: number
}

/**
 * Ignore observer/scroll-source updates until a programmatic `scrollTo` finishes.
 *
 * Unlocks on `scrollend` when the event exists, otherwise after a short idle
 * with no `scroll` events. A safety timeout always fires so the lock cannot stick.
 * Rapid `lock()` calls reset timers; last click wins.
 */
export function createProgrammaticScrollLock(
  getTarget: () => HTMLElement | Window,
  options: ProgrammaticScrollLockOptions = {}
): ProgrammaticScrollLock {
  const idleMs = options.idleMs ?? DEFAULT_SCROLL_LOCK_IDLE_MS
  const timeoutMs = options.timeoutMs ?? DEFAULT_SCROLL_LOCK_TIMEOUT_MS

  let locked = false
  let idleTimer: ReturnType<typeof setTimeout> | null = null
  let safetyTimer: ReturnType<typeof setTimeout> | null = null
  let attachedTarget: EventTarget | null = null
  let listeningScrollEnd = false

  const clearTimers = (): void => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer)
      idleTimer = null
    }
    if (safetyTimer !== null) {
      clearTimeout(safetyTimer)
      safetyTimer = null
    }
  }

  const onScroll = (): void => {
    if (listeningScrollEnd) return
    scheduleIdle()
  }

  const onScrollEnd = (): void => {
    unlock()
  }

  const detach = (): void => {
    if (!attachedTarget) {
      return
    }
    attachedTarget.removeEventListener('scroll', onScroll)
    if (listeningScrollEnd) {
      attachedTarget.removeEventListener('scrollend', onScrollEnd)
    }
    attachedTarget = null
    listeningScrollEnd = false
  }

  const unlock = (): void => {
    locked = false
    clearTimers()
    detach()
  }

  const scheduleIdle = (): void => {
    if (idleTimer !== null) {
      clearTimeout(idleTimer)
    }
    idleTimer = setTimeout(() => {
      idleTimer = null
      unlock()
    }, idleMs)
  }

  const lock = (): void => {
    clearTimers()
    detach()
    locked = true

    if (isBrowser()) {
      const container = getTarget()
      const target: EventTarget = container
      const win = getContainerWindow(container) ?? window
      attachedTarget = target
      listeningScrollEnd = 'onscrollend' in win
      target.addEventListener('scroll', onScroll, { passive: true })
      if (listeningScrollEnd) {
        target.addEventListener('scrollend', onScrollEnd)
      }
    }

    safetyTimer = setTimeout(() => {
      safetyTimer = null
      unlock()
    }, timeoutMs)
    if (!listeningScrollEnd) scheduleIdle()
  }

  return {
    isLocked: () => locked,
    lock,
    unlock,
    dispose: unlock
  }
}

// ---------------------------------------------------------------------------
// IntersectionObserver-based active-anchor detection (preferred over scroll)
// ---------------------------------------------------------------------------

export interface AnchorObserverOptions {
  /** Distance from top of root that defines the offset line */
  offsetTop?: number
  /**
   * Extra pixels added to the offset line.
   * @default 5
   */
  bounds?: number
  /** Scroll root. `null` = viewport. */
  root?: Element | null
  /** Window that owns the observed document when `root` is `null` or omitted. */
  rootWindow?: Window | null
  /** Called whenever the active anchor changes. Empty string when none active. */
  onChange: (activeHref: string) => void
  /**
   * Keep the caller's current item until the user scrolls. IO and the no-IO
   * fallback share this start rule.
   */
  holdUntilScroll?: boolean
}

const SCROLL_END_EPSILON = 1

function isScrollRootAtEnd(root: Element | Document | null, win: Window): boolean {
  if (root) {
    const el = root.nodeType === 9 ? (root as Document).scrollingElement : (root as Element)
    if (!el) return false
    if (root.nodeType === 9) {
      const maxWinScroll = el.scrollHeight - win.innerHeight
      if (maxWinScroll <= SCROLL_END_EPSILON) return false
      return (win.scrollY || el.scrollTop || 0) >= maxWinScroll - SCROLL_END_EPSILON
    }
    const maxScroll = el.scrollHeight - el.clientHeight
    if (maxScroll <= SCROLL_END_EPSILON) return false
    return el.scrollTop >= maxScroll - SCROLL_END_EPSILON
  }
  const doc = win.document
  const scrolling = doc.scrollingElement ?? doc.documentElement
  const maxScroll = scrolling.scrollHeight - win.innerHeight
  if (maxScroll <= SCROLL_END_EPSILON) return false
  const top = win.scrollY || scrolling.scrollTop || 0
  return top >= maxScroll - SCROLL_END_EPSILON
}

function lastResolvedAnchor(
  links: string[],
  root: Element | Document | null,
  doc: Document
): string {
  for (let i = links.length - 1; i >= 0; i--) {
    const href = links[i]
    const el = getAnchorTargetElement(href, doc)
    if (!el) continue
    if (root && !root.contains(el)) continue
    return href
  }
  return ''
}

/**
 * Create an IntersectionObserver-based active-anchor tracker.
 *
 * IO is the change trigger. The winner is the heading closest to
 * `rootTop + offsetTop + bounds`. Visibility / `isIntersecting` order does not
 * decide. A heading that never reaches the line can still become active when
 * it is the closest one. When the scroll root is parked at the end, the last
 * resolved heading wins: a short final section may never become the nearest
 * heading to the top offset line.
 *
 * Returns a teardown function. Safe when `IntersectionObserver` is unavailable
 * (returns no-op) or no targets resolve.
 */
export function createAnchorObserver(links: string[], options: AnchorObserverOptions): () => void {
  if (!isBrowser()) return () => {}

  const {
    offsetTop = 0,
    bounds = 5,
    root = null,
    rootWindow,
    onChange,
    holdUntilScroll = false
  } = options
  const win =
    rootWindow ?? root?.ownerDocument?.defaultView ?? (isBrowser() ? window : null) ?? window
  const doc = root?.ownerDocument ?? getContainerOwnerDocument(win) ?? document
  const ioRoot: Element | Document | null = root ?? (win !== window ? doc : null)
  const scrollTarget: EventTarget = root ?? win
  const IO =
    (win as Window & typeof globalThis).IntersectionObserver ??
    (typeof IntersectionObserver !== 'undefined' ? IntersectionObserver : undefined)

  const computeActive = (): string => {
    const rootTop = root ? root.getBoundingClientRect().top : 0
    const offsetLine = rootTop + offsetTop + bounds
    if (isScrollRootAtEnd(root ?? ioRoot, win)) {
      const last = lastResolvedAnchor(links, root ?? ioRoot, doc)
      if (last) return last
    }
    return findNearestAnchorToOffsetLine(
      links,
      (href) => {
        const el = getAnchorTargetElement(href, doc)
        if (!el) {
          return null
        }
        return el.getBoundingClientRect().top
      },
      offsetLine
    )
  }

  let last = ''
  let following = !holdUntilScroll

  const emit = (): void => {
    const next = computeActive()
    if (next !== last) {
      last = next
      onChange(next)
    }
  }

  const gatedEmit = (): void => {
    if (!following) return
    emit()
  }

  const onUserScroll = (): void => {
    following = true
    emit()
  }

  let io: IntersectionObserver | undefined
  const observed = new Set<Element>()

  const syncTargets = (): void => {
    if (!io) return
    const found = new Set<Element>()
    for (const href of links) {
      const el = getAnchorTargetElement(href, doc)
      if (!el) continue
      if (root && !root.contains(el)) continue
      found.add(el)
      if (!observed.has(el)) {
        io.observe(el)
        observed.add(el)
      }
    }
    for (const el of observed) {
      if (found.has(el)) continue
      io.unobserve(el)
      observed.delete(el)
    }
  }

  if (typeof IO === 'function') {
    io = new IO(gatedEmit, {
      root: ioRoot as Element | null,
      rootMargin: `-${offsetTop}px 0px 0px 0px`,
      threshold: [0, 1]
    })
    syncTargets()
  }

  let mo: MutationObserver | undefined
  const MO =
    (win as Window & typeof globalThis).MutationObserver ??
    (typeof MutationObserver !== 'undefined' ? MutationObserver : undefined)
  if (root && typeof MO === 'function') {
    const observer = new MO(() => {
      syncTargets()
      gatedEmit()
    })
    observer.observe(root, { childList: true, subtree: true })
    mo = observer
  }

  scrollTarget.addEventListener('scroll', onUserScroll, { passive: true })
  win.addEventListener('resize', gatedEmit, { passive: true })
  if (following) emit()

  return () => {
    io?.disconnect()
    mo?.disconnect()
    scrollTarget.removeEventListener('scroll', onUserScroll)
    win.removeEventListener('resize', gatedEmit)
  }
}
