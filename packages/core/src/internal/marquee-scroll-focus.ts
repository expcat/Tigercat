import {
  isBrowser,
  prefersReducedMotion,
  subscribePrefersReducedMotion
} from '@expcat/tigercat-core'

const TABBABLE = 'a[href],button,input,select,textarea,summary,[tabindex],[contenteditable]'

function isDisabled(el: HTMLElement): boolean {
  if (el.getAttribute('disabled') !== null || el.matches(':disabled')) return true
  const fieldset = el.closest('fieldset[disabled]')
  if (!fieldset) return false
  const legend = Array.from(fieldset.children).find((child) => child.tagName === 'LEGEND')
  return !(legend && legend.contains(el))
}

function isContentEditable(el: HTMLElement): boolean {
  const target = el.closest('[contenteditable]') as HTMLElement | null
  if (!target) return Boolean(el.isContentEditable)
  const value = (target.getAttribute('contenteditable') || '').trim().toLowerCase()
  return value !== 'false' && (value === '' || value === 'true' || value === 'plaintext-only')
}

function hasVisibleBox(el: HTMLElement): boolean {
  if (typeof el.checkVisibility === 'function') {
    return el.checkVisibility({ visibilityProperty: true })
  }
  const view = el.ownerDocument.defaultView
  if (!view) return true
  let current: HTMLElement | null = el
  let visibility = ''
  while (current) {
    const style = view.getComputedStyle(current)
    if (style.display === 'none') return false
    if (!visibility && style.visibility) visibility = style.visibility
    current = current.parentElement
  }
  return visibility !== 'hidden' && visibility !== 'collapse'
}

function hasTabbableContent(root: HTMLElement, track: HTMLElement | null): boolean {
  if (typeof root.querySelectorAll !== 'function') return false
  const nodes = (track ?? root).querySelectorAll<HTMLElement>(TABBABLE)
  for (let i = 0; i < nodes.length; i++) {
    const el = nodes[i]
    if (el === root || el.closest('[data-marquee-clone],[inert],[hidden]')) continue
    if (isDisabled(el)) continue
    if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'hidden') continue
    if ((isContentEditable(el) || el.tabIndex >= 0) && hasVisibleBox(el)) return true
  }
  return false
}

/**
 * Client-only controller handle for Marquee keyboard scroll focus.
 */
export interface MarqueeScrollFocusController {
  sync: () => void
  stop: () => void
}

/**
 * In reduced motion, give an overflowing marquee root tabindex="0" when its
 * content has no tabbable descendant and the caller set no tabIndex. Keeps SSR
 * HTML untouched and removes auto-added tabindex (and resets scroll) on leave.
 */
export function createMarqueeScrollFocus(options: {
  root: () => HTMLElement | null
  track: () => HTMLElement | null
  canAutoTab: () => boolean
}): MarqueeScrollFocusController {
  if (!isBrowser()) return { sync: () => {}, stop: () => {} }
  let reduced = prefersReducedMotion()
  let owned: HTMLElement | null = null
  let applied: string | null = null
  let ro: ResizeObserver | undefined
  let mo: MutationObserver | undefined
  let observedTrack: HTMLElement | null = null

  const release = (): void => {
    if (
      owned &&
      options.canAutoTab() &&
      owned.getAttribute('tabindex') === '0' &&
      owned.getAttribute('tabindex') === applied
    ) {
      owned.removeAttribute('tabindex')
    }
    owned = null
    applied = null
  }

  const disconnect = (): void => {
    ro?.disconnect()
    ro = undefined
    mo?.disconnect()
    mo = undefined
    observedTrack = null
  }

  const observe = (root: HTMLElement): void => {
    const track = options.track()
    if (!ro && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => sync())
      ro.observe(root)
    }
    if (ro && track && track !== observedTrack) {
      if (observedTrack && observedTrack !== root) ro.unobserve(observedTrack)
      ro.observe(track)
      observedTrack = track
    }
    if (mo || typeof MutationObserver === 'undefined') return
    mo = new MutationObserver((records) => {
      if (
        records.some(
          (r) =>
            r.type !== 'attributes' ||
            r.target !== root ||
            r.attributeName !== 'tabindex' ||
            !owned ||
            root.getAttribute('tabindex') !== applied
        )
      ) {
        sync()
      }
    })
    mo.observe(root, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: [
        'disabled',
        'tabindex',
        'contenteditable',
        'hidden',
        'inert',
        'style',
        'class',
        'type'
      ]
    })
  }

  const sync = (): void => {
    const root = options.root()
    if (!root) return
    const canAuto = options.canAutoTab()
    const current = root.getAttribute('tabindex')
    const unclaimed = owned === root ? current === applied : current === null
    const want =
      reduced &&
      canAuto &&
      unclaimed &&
      (root.scrollWidth > root.clientWidth || root.scrollHeight > root.clientHeight) &&
      !hasTabbableContent(root, options.track())
    if (want) {
      if (owned && owned !== root) release()
      owned = root
      if (current !== '0') root.setAttribute('tabindex', '0')
      applied = root.getAttribute('tabindex')
    } else if (owned) {
      release()
    }
    if (reduced && canAuto) observe(root)
    else disconnect()
  }

  const stopMotion = subscribePrefersReducedMotion((next) => {
    if (reduced && !next) {
      const root = options.root()
      if (root) {
        root.scrollLeft = 0
        root.scrollTop = 0
      }
    }
    reduced = next
    sync()
  })

  return {
    sync,
    stop: () => {
      disconnect()
      stopMotion()
      release()
    }
  }
}
