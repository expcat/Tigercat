import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useCallback,
  useMemo
} from 'react'
import { createPortal } from 'react-dom'
import {
  createFocusScope,
  isEventOutside,
  lockBodyScroll,
  isBrowser,
  computeFloatingPosition,
  autoUpdateFloating,
  resolveAnchoredOverlayTarget,
  resolveViewportPortalTarget,
  retainPortaledOverlay,
  collectOverlayListenerDocuments,
  getAnchoredOverlayTabTarget,
  getAnchoredOverlayLayoutClasses,
  getOverlayDirLang,
  OVERLAY_Z_INDEX,
  getTransformOrigin,
  restoreFocus,
  captureActiveElement,
  registerEscapeDismiss,
  type AnchoredOverlayLayout,
  type FloatingPlacement,
  type FloatingOptions,
  type FloatingResult
} from '@expcat/tigercat-core'

const OVERLAY_LAYER_SELECTOR = '[data-tiger-overlay-layer]'

function resolveOverlayLayer(element: HTMLElement | null): HTMLElement | null {
  return element?.closest<HTMLElement>(OVERLAY_LAYER_SELECTOR) ?? null
}

export interface UseClickOutsideOptions {
  enabled: boolean
  refs: Array<React.RefObject<HTMLElement | null> | undefined>
  onOutsideClick: () => void
  defer?: boolean
}

export function useClickOutside({
  enabled,
  refs,
  onOutsideClick,
  defer = false
}: UseClickOutsideOptions): void {
  const refsRef = useRef(refs)
  const onOutsideClickRef = useRef(onOutsideClick)
  const syncRef = useRef<(() => void) | null>(null)

  useEffect(() => {
    if (!enabled) return

    // One listener for the whole open. It reads the refs and callback of the latest commit.
    const handler = (event: MouseEvent) => {
      const elements = refsRef.current.map((ref) => ref?.current)
      if (isEventOutside(event, elements)) {
        onOutsideClickRef.current()
      }
    }

    const listening = new Set<Document>()
    let ready = !defer
    // The layer can mount or move to another document after this effect ran, so each
    // sync only releases the documents that are no longer needed and registers new ones.
    const sync = () => {
      if (!ready) return
      // Pointer events do not cross documents, so same-origin frames are heard too.
      const documents = collectOverlayListenerDocuments(
        refsRef.current.map((ref) => ref?.current),
        { includeFrames: true }
      )
      for (const doc of listening) {
        if (!documents.includes(doc)) {
          doc.removeEventListener('click', handler)
          listening.delete(doc)
        }
      }
      for (const doc of documents) {
        if (!listening.has(doc)) {
          doc.addEventListener('click', handler)
          listening.add(doc)
        }
      }
    }
    const detach = () => {
      for (const doc of listening) doc.removeEventListener('click', handler)
      listening.clear()
    }

    let timer: number | undefined
    if (defer) {
      // The opening click must not dismiss, so listening starts one task later.
      timer = window.setTimeout(() => {
        ready = true
        sync()
      }, 0)
    } else {
      sync()
    }
    syncRef.current = sync

    return () => {
      window.clearTimeout(timer)
      syncRef.current = null
      detach()
    }
  }, [enabled, defer])

  // Refs are attached before layout effects run, so this sees the committed layer.
  // A commit that keeps the document set adds and removes nothing.
  useLayoutEffect(() => {
    refsRef.current = refs
    onOutsideClickRef.current = onOutsideClick
    syncRef.current?.()
  })
}

export interface UseEscapeKeyOptions {
  enabled: boolean
  /** Omit to keep owning Escape without closing, so the key does not reach an outer layer. */
  onEscape?: () => void
  layerRef?: React.RefObject<HTMLElement | null>
}

export function useEscapeKey({ enabled, onEscape, layerRef }: UseEscapeKeyOptions): void {
  const syncRef = useRef<(() => void) | null>(null)
  const onEscapeRef = useRef(onEscape)
  useEffect(() => {
    if (!enabled) return
    const releases = new Map<Document, () => void>()
    // The layer can mount or move to another document after this effect ran, so each
    // sync only releases the documents that are no longer needed and registers new ones.
    const sync = () => {
      const documents = collectOverlayListenerDocuments([layerRef?.current])
      for (const [doc, release] of releases) {
        if (!documents.includes(doc)) {
          release()
          releases.delete(doc)
        }
      }
      for (const doc of documents) {
        if (!releases.has(doc)) {
          releases.set(
            doc,
            registerEscapeDismiss(
              doc,
              () => onEscapeRef.current?.(),
              () => layerRef?.current ?? null
            )
          )
        }
      }
    }
    sync()
    syncRef.current = sync
    return () => {
      syncRef.current = null
      for (const release of releases.values()) release()
    }
  }, [enabled, layerRef])
  // Refs are attached before layout effects run, so this sees the committed layer.
  useLayoutEffect(() => {
    onEscapeRef.current = onEscape
    syncRef.current?.()
  })
}

export function useSheetOffset(): {
  sheetOffset: number
  sheetOffsetRef: React.RefObject<number>
  setSheetOffset: (distance: number) => void
} {
  const [sheetOffset, setOffset] = useState(0)
  const sheetOffsetRef = useRef(0)
  const setSheetOffset = useCallback((distance: number) => {
    // touchend can run before React commits the last touchmove.
    sheetOffsetRef.current = distance
    setOffset(distance)
  }, [])
  return { sheetOffset, sheetOffsetRef, setSheetOffset }
}

export interface UseBodyScrollLockOptions {
  enabled: boolean
}

export interface UseBodyScrollLockReturn {
  /**
   * Runs `scroll` while the document can scroll. A held lock is released before
   * and retaken after, so the lock ends up recording wherever `scroll` left the
   * page. Without a held lock it just runs `scroll`.
   */
  scrollUnlocked: (scroll: () => void) => void
}

export function useBodyScrollLock({ enabled }: UseBodyScrollLockOptions): UseBodyScrollLockReturn {
  // The unlock of a closing or unmounting layer, released once the layout
  // cleanups of the commit have run.
  const pendingUnlockRef = useRef<(() => void) | null>(null)
  // The lock held while enabled. Replaced when scrollUnlocked retakes it.
  const heldUnlockRef = useRef<(() => void) | null>(null)
  // Layout phase: the lock precedes the layer's first painted frame, the focus
  // trap's focus move and any effect that scrolls the document to reveal the layer.
  useLayoutEffect(() => {
    if (!enabled) return
    heldUnlockRef.current = lockBodyScroll()
    // Not released here: the create below runs after every layout cleanup of this
    // commit, the focus trap's refocus included.
    return () => {
      pendingUnlockRef.current = heldUnlockRef.current
      heldUnlockRef.current = null
    }
  }, [enabled])
  // The focus trap has put focus back while the document was still locked, so that
  // refocus could not scroll away the position this release restores.
  useLayoutEffect(() => {
    const pending = pendingUnlockRef.current
    pendingUnlockRef.current = null
    pending?.()
  })
  // Unmount has no later layout effect: release after its layout cleanups instead.
  useEffect(() => {
    return () => {
      const pending = pendingUnlockRef.current
      pendingUnlockRef.current = null
      pending?.()
    }
  }, [])
  const scrollUnlocked = useCallback((scroll: () => void) => {
    const held = heldUnlockRef.current
    if (!held) {
      scroll()
      return
    }
    held()
    scroll()
    heldUnlockRef.current = lockBodyScroll()
  }, [])
  return useMemo(() => ({ scrollUnlocked }), [scrollUnlocked])
}

function PortaledOverlayLayer({
  target,
  children
}: {
  target: HTMLElement | null
  children: React.ReactNode
}): React.ReactElement {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const node = ref.current
    if (!node) return
    return retainPortaledOverlay(node)
  }, [])
  const dirLang = getOverlayDirLang(target)
  return createElement(
    'div',
    { ref, className: 'contents', 'data-tiger-overlay-layer': '', ...dirLang },
    children,
    createElement('div', {
      key: 'overlay-host',
      className: 'contents',
      'data-tiger-overlay-host': ''
    })
  )
}

function wrapOverlayLayer(node: React.ReactNode, target: HTMLElement | null): React.ReactElement {
  return createElement(PortaledOverlayLayer, { target, children: node })
}

export function renderBodyPortal(node: React.ReactNode, disabled = false): React.ReactNode {
  if (node == null || typeof node === 'boolean') return node
  const target = isBrowser() ? resolveAnchoredOverlayTarget(null) : null
  const layeredNode = wrapOverlayLayer(node, target)
  if (disabled || !target) return layeredNode
  return createPortal(layeredNode, target)
}

/** Viewport layers stay in their document; anchored popups may leave it. Nested layers use their parent host. */
export function useOverlayPortalTarget(layout: 'anchored' | 'viewport' = 'anchored'): {
  anchorRef: React.RefObject<HTMLSpanElement | null>
  target: HTMLElement | null
} {
  const anchorRef = useRef<HTMLSpanElement | null>(null)
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const resolveTarget = useCallback(() => {
    const anchor = anchorRef.current
    const resolved = resolveAnchoredOverlayTarget(anchor)
    const owner = anchor?.ownerDocument ?? (isBrowser() ? document : null)
    return layout === 'viewport' && resolved?.ownerDocument !== owner
      ? resolveViewportPortalTarget(owner)
      : resolved
  }, [layout])

  useLayoutEffect(() => {
    setTarget(resolveTarget())
  }, [resolveTarget])

  return {
    anchorRef,
    target: target ?? (isBrowser() ? resolveTarget() : null)
  }
}

export function renderOverlayPortal(
  node: React.ReactNode,
  target: HTMLElement | null,
  disabled = false
): React.ReactNode {
  if (node == null || typeof node === 'boolean') return node
  const layeredNode = wrapOverlayLayer(node, target)
  if (disabled || !target) return layeredNode
  return createPortal(layeredNode, target)
}

export interface UseFocusTrapOptions {
  enabled: boolean
  containerRef: React.RefObject<HTMLElement | null>
  /** Inert the rest of the document while the trap is active. */
  inert?: boolean
  /** Capture the active element, focus the trap, and restore on disable or unmount. */
  autoFocus?: boolean
  /**
   * Restore focus when the trap closes. Defaults to `autoFocus`.
   * Set false when the previously focused control opens the layer on focus.
   */
  returnFocus?: boolean
  /** Focus this node instead of the first tabbable control. */
  initialFocusRef?: React.RefObject<HTMLElement | null>
  /** Selector resolved within initialFocusRef, or the live container, after mount. */
  initialFocus?: string
  /** Outside node that stays active (interactive tour target). */
  exemptRef?: React.RefObject<HTMLElement | null>
  /** Modal scopes lock scroll unless this is false. */
  lockScroll?: boolean
  /**
   * The caller holds `useBodyScrollLock` for the same `enabled`. The scope then
   * takes no second lock while it sits in that lock's document, so declare that
   * lock first: its effect must run before the scope moves focus. A layer moved
   * into another document still locks that document.
   */
  sharedScrollLock?: boolean
}

export function useFocusTrap({
  enabled,
  containerRef,
  inert = false,
  autoFocus = false,
  returnFocus,
  initialFocusRef,
  initialFocus,
  exemptRef,
  lockScroll = true,
  sharedScrollLock = false
}: UseFocusTrapOptions): void {
  const restoreTargetRef = useRef<HTMLElement | null>(null)
  const wasEnabledRef = useRef(false)
  const boundScopeRef = useRef<{
    node: HTMLElement
    doc: Document
    scope: ReturnType<typeof createFocusScope>
  } | null>(null)
  const configRef = useRef({
    inert,
    autoFocus,
    returnFocus,
    initialFocusRef,
    initialFocus,
    exemptRef,
    lockScroll,
    sharedScrollLock
  })
  configRef.current = {
    inert,
    autoFocus,
    returnFocus,
    initialFocusRef,
    initialFocus,
    exemptRef,
    lockScroll,
    sharedScrollLock
  }

  if (autoFocus && enabled && !wasEnabledRef.current) {
    restoreTargetRef.current = captureActiveElement()
  }
  wasEnabledRef.current = enabled

  const unbindScope = useCallback(() => {
    boundScopeRef.current?.scope.deactivate()
    boundScopeRef.current = null
  }, [])

  const bindScope = useCallback((container: HTMLElement | null, captureRestoreTarget: boolean) => {
    if (!container) return
    const bound = boundScopeRef.current
    const doc = container.ownerDocument
    // The same node can be moved into another document without a new ref:
    // `activate` on the active scope moves its registration.
    if (bound?.node === container) {
      if (bound.doc !== doc) {
        bound.doc = doc
        bound.scope.activate()
      }
      return
    }
    bound?.scope.deactivate()
    const config = configRef.current
    if (captureRestoreTarget) {
      const active = captureActiveElement(doc)
      // A portal may live in another document. Keep the captured trigger when
      // that document only focuses the containing iframe or its body.
      if (
        config.autoFocus &&
        active &&
        active !== doc.body &&
        active.tagName !== 'IFRAME' &&
        !container.contains(active)
      ) {
        restoreTargetRef.current = active
      }
    }
    const restore = config.returnFocus ?? config.autoFocus
    const fallback = config.initialFocusRef?.current ?? null
    const searchRoot = fallback ?? container
    const requested = config.initialFocus
      ? searchRoot.querySelector<HTMLElement>(config.initialFocus)
      : null
    const initialFocus = requested ?? fallback
    const scope = createFocusScope(container, {
      modal: config.inert,
      moveFocus: config.autoFocus || Boolean(initialFocus),
      initialFocus,
      returnFocus: restore,
      previouslyFocused: restore ? (restoreTargetRef.current ?? undefined) : null,
      // A caller that already locked the application document needs no second
      // lock there. A layer portaled into another document still locks that
      // document: the scope reads this on every entry, after a move too.
      get lockScroll() {
        return (
          config.lockScroll && !(config.sharedScrollLock && container.ownerDocument === document)
        )
      },
      exempt: config.exemptRef ? () => config.exemptRef?.current ?? null : undefined
    })
    scope.activate()
    boundScopeRef.current = { node: container, doc, scope }
  }, [])

  useLayoutEffect(() => {
    if (!enabled) return
    let frame: number | undefined
    const attach = () => {
      const container = containerRef.current
      if (!container) {
        frame = requestAnimationFrame(attach)
        return
      }
      bindScope(container, true)
    }
    attach()
    return () => {
      if (frame !== undefined) cancelAnimationFrame(frame)
      unbindScope()
    }
  }, [
    enabled,
    containerRef,
    inert,
    autoFocus,
    returnFocus,
    initialFocusRef,
    initialFocus,
    exemptRef,
    lockScroll,
    bindScope,
    unbindScope
  ])

  // Anchored overlays first render inline, then move into the resolved portal
  // target on the next commit, which swaps the container node without changing
  // any effect dependency. Re-bind the scope to the live node after every
  // commit; the node identity check keeps ordinary re-renders from stealing
  // focus or re-capturing the restore target.
  useLayoutEffect(() => {
    if (!enabled) return
    const container = containerRef.current
    // The node unmounted in this commit while its replacement renders in a
    // later commit (the outlet slot renders the children, after the microtasks
    // of this one). Check again once that commit has mounted the node.
    if (!container) {
      if (!boundScopeRef.current) return
      const timer = setTimeout(() => bindScope(containerRef.current, false))
      return () => clearTimeout(timer)
    }
    bindScope(container, false)
  })
}

// ============================================================================
// Floating UI positioning hook
// ============================================================================

interface FloatingClientRect {
  bottom: number
  height: number
  left: number
  right: number
  top: number
  width: number
  x: number
  y: number
}

export type FloatingReference =
  | HTMLElement
  | {
      getBoundingClientRect: () => FloatingClientRect
      contextElement?: Element
    }

export interface UseFloatingOptions {
  /**
   * Reference element (trigger) or a virtual rect.
   */
  referenceRef: React.RefObject<FloatingReference | null>
  /**
   * Floating element (popup/tooltip)
   */
  floatingRef: React.RefObject<HTMLElement | null>
  /**
   * Whether floating positioning is enabled
   */
  enabled: boolean
  /**
   * Preferred placement
   * @default 'bottom'
   */
  placement?: FloatingPlacement
  /**
   * Offset distance in pixels
   * @default 8
   */
  offset?: number
  /**
   * Arrow element ref
   */
  arrowRef?: React.RefObject<HTMLElement | null>
  /**
   * Callback when placement changes (due to collision)
   */
  onPlacementChange?: (placement: FloatingPlacement) => void
  /** Recreate positioning when the portal target or virtual point changes. */
  context?: unknown
}

export interface UseFloatingReturn {
  /**
   * X position
   */
  x: number
  /**
   * Y position
   */
  y: number
  /**
   * Current placement (may differ from requested)
   */
  placement: FloatingPlacement
  /**
   * Arrow X position
   */
  arrowX: number | undefined
  /**
   * Arrow Y position
   */
  arrowY: number | undefined
  /**
   * Manually trigger position update
   */
  update: () => Promise<void>
  isPositioned: boolean
  referenceHidden: boolean
  referenceWidth: number
}

interface FloatingSubscription {
  reference: FloatingReference
  floating: HTMLElement
  update: () => Promise<void>
  context: unknown
  cleanup: () => void
}

/**
 * React hook for positioning floating elements using Floating UI.
 * Provides automatic position updates on scroll, resize, and layout changes.
 *
 * @example
 * ```tsx
 * const referenceRef = useRef<HTMLButtonElement>(null)
 * const floatingRef = useRef<HTMLDivElement>(null)
 * const [visible, setVisible] = useState(false)
 *
 * const { x, y, placement } = useFloating({
 *   referenceRef,
 *   floatingRef,
 *   enabled: visible,
 *   placement: 'top',
 *   offset: 8
 * })
 *
 * // In JSX: style={{ position: 'absolute', left: x, top: y }}
 * ```
 */
export function useFloating(options: UseFloatingOptions): UseFloatingReturn {
  const {
    referenceRef,
    floatingRef,
    enabled,
    placement: initialPlacement = 'bottom',
    offset: offsetDistance = 8,
    arrowRef,
    onPlacementChange,
    context
  } = options

  const [x, setX] = useState(0)
  const [y, setY] = useState(0)
  const [placement, setPlacement] = useState<FloatingPlacement>(initialPlacement)
  const [arrowX, setArrowX] = useState<number | undefined>(undefined)
  const [arrowY, setArrowY] = useState<number | undefined>(undefined)
  const [isPositioned, setIsPositioned] = useState(false)
  const [referenceHidden, setReferenceHidden] = useState(false)
  const [referenceWidth, setReferenceWidth] = useState(0)
  const enabledRef = useRef(enabled)
  const updateRequestRef = useRef(0)
  enabledRef.current = enabled

  // Store callback in ref to avoid effect re-runs
  const onPlacementChangeRef = useRef(onPlacementChange)
  onPlacementChangeRef.current = onPlacementChange

  const update = useCallback(async () => {
    const request = ++updateRequestRef.current
    const reference = referenceRef.current
    const floating = floatingRef.current

    if (!enabledRef.current || !reference || !floating) return

    const floatingOptions: FloatingOptions = {
      placement: initialPlacement,
      offset: offsetDistance,
      flip: true,
      shift: true,
      arrowElement: arrowRef?.current
    }

    const result: FloatingResult = await computeFloatingPosition(
      reference,
      floating,
      floatingOptions
    )

    if (
      request !== updateRequestRef.current ||
      !enabledRef.current ||
      referenceRef.current !== reference ||
      floatingRef.current !== floating
    ) {
      return
    }

    const rect = reference.getBoundingClientRect()
    setReferenceWidth('width' in rect ? Number(rect.width) : 0)
    setX(result.x)
    setY(result.y)
    setReferenceHidden(result.referenceHidden)
    setPlacement((prev) => {
      if (prev !== result.placement) {
        onPlacementChangeRef.current?.(result.placement)
        return result.placement
      }
      return prev
    })

    if (result.arrow) {
      setArrowX(result.arrow.x)
      setArrowY(result.arrow.y)
    }
    setIsPositioned(true)
  }, [referenceRef, floatingRef, initialPlacement, offsetDistance, arrowRef])

  // The subscription follows the committed nodes. A ref can point at another node
  // without any effect dependency changing (a replaced anchor, or the panel moving
  // from inline into its portal), so the live subscription is compared after every
  // commit. A matching one keeps ordinary re-renders subscribed.
  const subscriptionRef = useRef<FloatingSubscription | null>(null)

  const release = useCallback(() => {
    const subscription = subscriptionRef.current
    if (!subscription) return
    subscriptionRef.current = null
    // A result the released subscription is still waiting for must not land.
    updateRequestRef.current += 1
    subscription.cleanup()
  }, [])

  // Returns true when a subscription matches the committed nodes and settings.
  const syncSubscription = useCallback((): boolean => {
    const reference = referenceRef.current
    const floating = floatingRef.current
    const current = subscriptionRef.current
    const sameSettings = enabled && current?.update === update && current?.context === context
    if (
      current &&
      sameSettings &&
      current.reference === reference &&
      current.floating === floating
    ) {
      return true
    }
    if (current) {
      release()
      // Settings changed or a node went missing: hide the panel until the next position
      // lands. A swap of two valid nodes re-positions on subscribe and stays visible.
      if (!sameSettings || !reference || !floating) setIsPositioned(false)
    }
    if (!enabled || !reference || !floating) return false
    // autoUpdate runs the first positioning synchronously after binding its listeners.
    const cleanup = autoUpdateFloating(reference, floating, update)
    subscriptionRef.current = { reference, floating, update, context, cleanup }
    return true
  }, [enabled, referenceRef, floatingRef, update, context, release])

  // A pending rAF wait can run before its effect re-runs after a settings change,
  // so it calls the latest sync instead of the one it was created with.
  const syncRef = useRef(syncSubscription)
  syncRef.current = syncSubscription

  useLayoutEffect(() => {
    syncSubscription()
  })

  useEffect(() => {
    let stopped = false
    let frame: number | undefined

    const attach = () => {
      // Wait for the outlet's commit, which may happen in a later render frame.
      if (stopped || syncRef.current() || !enabledRef.current) return
      frame = requestAnimationFrame(attach)
    }

    attach()

    return () => {
      stopped = true
      if (frame !== undefined) cancelAnimationFrame(frame)
    }
  }, [syncSubscription])

  useEffect(() => () => release(), [release])

  return {
    x,
    y,
    placement,
    arrowX,
    arrowY,
    update,
    isPositioned,
    referenceHidden,
    referenceWidth
  }
}

export interface UseAnchoredOverlayOptions {
  enabled: boolean
  referenceRef: React.RefObject<HTMLElement | null>
  /** Positioning reference when it is not the trigger (context-menu pointer). */
  positionReferenceRef?: React.RefObject<FloatingReference | null>
  floatingRef: React.RefObject<HTMLElement | null>
  containerRef?: React.RefObject<HTMLElement | null>
  outsideRefs?: Array<React.RefObject<HTMLElement | null> | undefined>
  placement?: FloatingPlacement
  offset?: number
  layout?: AnchoredOverlayLayout
  matchReferenceWidth?: boolean
  portal?: boolean
  getContainer?: () => HTMLElement | null
  dismissOnOutside?: boolean
  dismissOnEscape?: boolean
  restoreFocusOnDismiss?: boolean
  restoreFocusRef?: React.RefObject<HTMLElement | null>
  arrowRef?: React.RefObject<HTMLElement | null>
  onDismiss?: (reason: AnchoredOverlayDismissReason) => void
  /** Bust positioning when a virtual reference moves without changing identity. */
  revision?: unknown
}

export type AnchoredOverlayDismissReason = 'outside' | 'escape'

export interface UseAnchoredOverlayReturn {
  target: HTMLElement | null
  floatingStyles: React.CSSProperties
  floatingClasses: string
  positioned: boolean
  placement: FloatingPlacement
  x: number
  y: number
  arrowX: number | undefined
  arrowY: number | undefined
}

function resolveOverlayPortalTarget(
  reference: HTMLElement | null,
  getContainer?: () => HTMLElement | null
): HTMLElement | null {
  return getContainer?.() ?? resolveAnchoredOverlayTarget(reference)
}

export function useAnchoredOverlay({
  enabled,
  referenceRef,
  positionReferenceRef,
  floatingRef,
  containerRef,
  outsideRefs = [],
  placement = 'bottom-start',
  offset = 4,
  layout = 'anchored',
  matchReferenceWidth = false,
  portal = true,
  getContainer,
  dismissOnOutside = false,
  dismissOnEscape = false,
  restoreFocusOnDismiss = false,
  restoreFocusRef,
  arrowRef,
  onDismiss,
  revision
}: UseAnchoredOverlayOptions): UseAnchoredOverlayReturn {
  const [target, setTarget] = useState<HTMLElement | null>(null)
  const floatingLayerRef = useMemo<React.RefObject<HTMLElement | null>>(
    () => ({
      get current() {
        return resolveOverlayLayer(floatingRef.current) ?? floatingRef.current
      }
    }),
    [floatingRef]
  )

  useLayoutEffect(() => {
    if (!portal) {
      setTarget(null)
      return
    }
    setTarget(resolveOverlayPortalTarget(referenceRef.current, getContainer))
  }, [portal, referenceRef, getContainer])

  // Opening from an already-mounted trigger can resolve the layer during render.
  // This keeps the floating subtree in the same Portal from its first open frame,
  // so autofocus and keyboard state are not lost to a follow-up Portal remount.
  const resolvedTarget =
    portal && referenceRef.current
      ? resolveOverlayPortalTarget(referenceRef.current, getContainer)
      : null
  const effectiveTarget = resolvedTarget ?? target

  const {
    x,
    y,
    placement: actualPlacement,
    isPositioned,
    referenceHidden,
    referenceWidth,
    arrowX,
    arrowY
  } = useFloating({
    referenceRef: positionReferenceRef ?? referenceRef,
    floatingRef,
    enabled,
    placement,
    offset,
    arrowRef,
    context: revision ?? effectiveTarget
  })

  const dismiss = useCallback(
    (reason: AnchoredOverlayDismissReason) => {
      onDismiss?.(reason)
      if (restoreFocusOnDismiss && reason === 'escape') {
        window.setTimeout(
          () => restoreFocus((restoreFocusRef ?? referenceRef).current, { preventScroll: true }),
          0
        )
      }
    },
    [onDismiss, referenceRef, restoreFocusOnDismiss, restoreFocusRef]
  )

  const dismissOutside = useCallback(() => dismiss('outside'), [dismiss])
  const dismissOnEscapeKey = useCallback(() => dismiss('escape'), [dismiss])

  useClickOutside({
    enabled: enabled && dismissOnOutside,
    refs: [containerRef, referenceRef, floatingLayerRef, ...outsideRefs],
    onOutsideClick: dismissOutside,
    defer: true
  })
  useEscapeKey({
    enabled: enabled && dismissOnEscape,
    onEscape: dismissOnEscapeKey,
    layerRef: floatingLayerRef
  })

  useEffect(() => {
    const floating = floatingRef.current
    if (!enabled || !isPositioned || !floating) return

    const handleTab = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return
      const target = getAnchoredOverlayTabTarget(
        referenceRef.current,
        floatingRef.current,
        event.shiftKey
      )
      if (!target) return

      event.preventDefault()
      window.setTimeout(() => restoreFocus(target, { preventScroll: true }), 0)
    }

    floating.addEventListener('keydown', handleTab, true)
    return () => floating.removeEventListener('keydown', handleTab, true)
  }, [enabled, isPositioned, floatingRef, referenceRef])

  const floatingStyles = useMemo<React.CSSProperties>(
    () =>
      ({
        '--tiger-overlay-x': `${x}px`,
        '--tiger-overlay-y': `${y}px`,
        '--tiger-overlay-reference-width': `${referenceWidth}px`,
        zIndex: OVERLAY_Z_INDEX.overlay,
        transformOrigin: getTransformOrigin(actualPlacement),
        ...(referenceHidden ? { visibility: 'hidden' as const } : {})
      }) as React.CSSProperties,
    [actualPlacement, referenceHidden, referenceWidth, x, y]
  )

  return {
    target: portal ? effectiveTarget : null,
    floatingStyles,
    floatingClasses: getAnchoredOverlayLayoutClasses(layout, matchReferenceWidth),
    positioned: isPositioned,
    placement: actualPlacement,
    x,
    y,
    arrowX,
    arrowY
  }
}
