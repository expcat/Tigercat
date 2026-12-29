import {
  createFocusScope,
  isEventOutside,
  lockBodyScroll,
  computeFloatingPosition,
  autoUpdateFloating,
  resolveAnchoredOverlayTarget,
  resolveViewportPortalTarget,
  retainPortaledOverlay,
  collectOverlayListenerDocuments,
  getAnchoredOverlayTabTarget,
  getAnchoredOverlayLayoutClasses,
  getOverlayDirLang,
  isBrowser,
  OVERLAY_Z_INDEX,
  getTransformOrigin,
  restoreFocus,
  captureActiveElement,
  registerEscapeDismiss,
  type AnchoredOverlayLayout,
  type FloatingPlacement,
  type FloatingOptions,
  type FloatingResult,
  type FloatingCleanup
} from '@expcat/tigercat-core'
import {
  h,
  isVNode,
  withDirectives,
  ref,
  computed,
  Teleport,
  watch,
  onMounted,
  onBeforeUnmount,
  onUpdated,
  toValue,
  getCurrentInstance,
  cloneVNode,
  type MaybeRefOrGetter,
  type Ref,
  type VNodeChild
} from 'vue'

const OVERLAY_LAYER_SELECTOR = '[data-tiger-overlay-layer]'

function resolveOverlayLayer(element: HTMLElement | null): HTMLElement | null {
  return element?.closest<HTMLElement>(OVERLAY_LAYER_SELECTOR) ?? null
}

export interface UseVueClickOutsideOptions {
  enabled: Ref<boolean>
  containerRef?: Ref<HTMLElement | null>
  refs?: Array<Ref<HTMLElement | null> | undefined>
  onOutsideClick: () => void
  defer?: boolean
}

export function useVueClickOutside({
  enabled,
  containerRef,
  refs,
  onOutsideClick,
  defer = false
}: UseVueClickOutsideOptions): () => void {
  if (!isBrowser()) return () => undefined
  let timer: number | undefined

  const handler = (event: MouseEvent) => {
    if (!enabled.value) return
    const elements = refs?.length ? refs.map((ref) => ref?.value) : [containerRef?.value]
    if (!elements.some(Boolean)) return

    if (isEventOutside(event, elements)) {
      onOutsideClick()
    }
  }

  let listening: Document[] = []
  const attach = () => {
    // Pointer events do not cross documents, so same-origin frames are heard too.
    listening = collectOverlayListenerDocuments(
      (refs?.length ? refs.map((item) => item?.value) : [containerRef?.value]).filter(
        (node): node is HTMLElement => Boolean(node)
      ),
      { includeFrames: true }
    )
    for (const doc of listening) doc.addEventListener('click', handler)
  }
  const detach = () => {
    for (const doc of listening) doc.removeEventListener('click', handler)
    listening = []
  }

  if (!defer) {
    attach()
    return () => detach()
  }

  timer = window.setTimeout(() => attach(), 0)
  return () => {
    if (timer !== undefined) window.clearTimeout(timer)
    detach()
  }
}

export interface UseVueEscapeKeyOptions {
  enabled: Ref<boolean>
  onEscape: () => void
  layerRef?: Ref<HTMLElement | null>
  /** Portal target of the layer. Teleport moves the same node, so the layer ref alone does not report a document change. */
  targetRef?: Ref<HTMLElement | null>
}

export function useVueEscapeKey({
  enabled,
  onEscape,
  layerRef,
  targetRef
}: UseVueEscapeKeyOptions): () => void {
  if (!isBrowser()) return () => undefined
  const releases = new Map<Document, () => void>()
  // The layer can mount or move to another document while enabled, so each sync only
  // releases the documents that are no longer needed and registers new ones.
  const sync = () => {
    const documents = enabled.value
      ? collectOverlayListenerDocuments([layerRef?.value, targetRef?.value])
      : []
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
          registerEscapeDismiss(doc, onEscape, () => layerRef?.value ?? null)
        )
      }
    }
  }
  const stopEnabled = watch(enabled, sync, { immediate: true, flush: 'sync' })
  // Post flush: Teleport has moved the layer node by then.
  const stopDocuments = watch(
    [() => layerRef?.value?.ownerDocument, () => targetRef?.value?.ownerDocument],
    sync,
    { flush: 'post' }
  )

  return () => {
    stopEnabled()
    stopDocuments()
    for (const release of releases.values()) release()
  }
}

export interface UseVueBodyScrollLockReturn {
  /**
   * Runs `scroll` while the document can scroll. A held lock is released before
   * and retaken after, so the lock ends up recording wherever `scroll` left the
   * page. Without a held lock it just runs `scroll`.
   */
  scrollUnlocked: (scroll: () => void) => void
}

export function useVueBodyScrollLock(enabled: Ref<boolean>): UseVueBodyScrollLockReturn {
  // The lock held while enabled. Replaced when scrollUnlocked retakes it.
  let heldUnlock: (() => void) | null = null
  watch(
    enabled,
    (isEnabled, _prevEnabled, onCleanup) => {
      if (!isEnabled || !isBrowser()) return

      heldUnlock = lockBodyScroll()
      onCleanup(() => {
        const current = heldUnlock
        heldUnlock = null
        current?.()
      })
    },
    { immediate: true }
  )
  const scrollUnlocked = (scroll: () => void) => {
    const held = heldUnlock
    if (!held) {
      scroll()
      return
    }
    held()
    scroll()
    heldUnlock = lockBodyScroll()
  }
  return { scrollUnlocked }
}

const portaledLayerReleases = new WeakMap<HTMLElement, () => void>()

const portaledOverlayLifecycle = {
  mounted(el: HTMLElement) {
    portaledLayerReleases.set(el, retainPortaledOverlay(el))
  },
  unmounted(el: HTMLElement) {
    portaledLayerReleases.get(el)?.()
    portaledLayerReleases.delete(el)
  }
}

function wrapVueOverlayLayer(children: VNodeChild, target: HTMLElement | null): VNodeChild {
  const dirLang = getOverlayDirLang(target)
  return withDirectives(
    h('div', { class: 'contents', 'data-tiger-overlay-layer': '', ...dirLang }, [
      children,
      h('div', { class: 'contents', 'data-tiger-overlay-host': '' })
    ]),
    [[portaledOverlayLifecycle]]
  )
}

/** Tracks a teleported element without inserting a parent node. */
export function trackVuePortaledNode(layer: VNodeChild): VNodeChild {
  if (!isVNode(layer)) return layer
  return withDirectives(layer, [[portaledOverlayLifecycle]])
}

/**
 * True while the rendering component mounts against server markup. Lifecycle
 * hooks registered during render miss Vue's cached `instance.m`, so the
 * re-render is scheduled from `onVnodeMounted` on the in-place layer vnode.
 */
function isHydrationMount(): boolean {
  const instance = getCurrentInstance()
  return instance != null && !instance.isMounted && instance.vnode.el != null
}

const hydrationRerenderQueued = new WeakSet<object>()

function wrapInPlaceHydration(layer: VNodeChild): VNodeChild {
  if (!isVNode(layer)) return layer
  const instance = getCurrentInstance()
  if (!instance) return layer
  return cloneVNode(layer, {
    onVnodeMounted: () => {
      if (hydrationRerenderQueued.has(instance) || instance.isUnmounted) return
      hydrationRerenderQueued.add(instance)
      Promise.resolve().then(() => {
        hydrationRerenderQueued.delete(instance)
        if (!instance.isUnmounted) instance.update()
      })
    }
  })
}

export function renderVueBodyTeleport(children: VNodeChild, disabled = false): VNodeChild {
  if (children == null || typeof children === 'boolean') return children
  const inPlaceHydration = isBrowser() && !disabled && isHydrationMount()
  const target = isBrowser() && !inPlaceHydration ? resolveAnchoredOverlayTarget(null) : null
  const layeredChildren = wrapVueOverlayLayer(children, target)
  if (disabled || inPlaceHydration || !isBrowser()) {
    return inPlaceHydration ? wrapInPlaceHydration(layeredChildren) : layeredChildren
  }
  return h(Teleport as never, { to: target ?? 'body', disabled: !target }, [layeredChildren])
}

export function renderVueOverlayTeleport(
  children: VNodeChild,
  target: HTMLElement | null,
  disabled = false
): VNodeChild {
  if (children == null || typeof children === 'boolean') return children
  const inPlaceHydration = isBrowser() && !disabled && !!target && isHydrationMount()
  const layeredChildren = wrapVueOverlayLayer(children, inPlaceHydration ? null : target)
  if (disabled || !target || !isBrowser()) return layeredChildren
  if (inPlaceHydration) return wrapInPlaceHydration(layeredChildren)
  return h(Teleport as never, { to: target }, [layeredChildren])
}

interface AnchorDocumentWatch {
  observer: MutationObserver
  checks: Set<() => void>
}

/** One mutation observer per document, shared by the layers whose anchor sits in it. */
const anchorDocumentWatches = new WeakMap<Document, AnchorDocumentWatch>()

function watchAnchorDocument(doc: Document, check: () => void): void {
  let watch = anchorDocumentWatches.get(doc)
  if (!watch) {
    const View = doc.defaultView
    if (!View) return
    const checks = new Set<() => void>()
    const observer = new View.MutationObserver(() => checks.forEach((run) => run()))
    observer.observe(doc, { childList: true, subtree: true })
    watch = { observer, checks }
    anchorDocumentWatches.set(doc, watch)
  }
  watch.checks.add(check)
}

function unwatchAnchorDocument(doc: Document, check: () => void): void {
  const watch = anchorDocumentWatches.get(doc)
  if (!watch) return
  watch.checks.delete(check)
  if (!watch.checks.size) {
    watch.observer.disconnect()
    anchorDocumentWatches.delete(doc)
  }
}

/** Viewport layers stay in their document; anchored popups may leave it. Nested layers use their parent host. */
export function useVueOverlayPortalTarget(layout: 'anchored' | 'viewport' = 'anchored'): {
  anchorRef: Ref<HTMLElement | null>
  target: Ref<HTMLElement | null>
} {
  const anchorRef = ref<HTMLElement | null>(null)
  const target = ref<HTMLElement | null>(isBrowser() ? resolveAnchoredOverlayTarget(null) : null)
  let watchedDocument: Document | null = null

  // A Teleport or a native move changes the anchor's document without changing the
  // ref, and the consumer does not necessarily render again. A move completes within
  // one task, so the observer callback sees the document the anchor lives in now.
  const resolveTargetAfterMove = () => {
    if (anchorRef.value?.ownerDocument !== watchedDocument) resolveTarget()
  }

  const resolveTarget = () => {
    const anchor = anchorRef.value
    const resolved = isBrowser() ? resolveAnchoredOverlayTarget(anchor) : null
    const owner = anchor?.ownerDocument ?? (isBrowser() ? document : null)
    target.value =
      layout === 'viewport' && resolved?.ownerDocument !== owner
        ? resolveViewportPortalTarget(owner)
        : resolved
    const doc = anchor?.ownerDocument ?? null
    if (doc !== watchedDocument) {
      if (watchedDocument) unwatchAnchorDocument(watchedDocument, resolveTargetAfterMove)
      watchedDocument = doc
      if (doc) watchAnchorDocument(doc, resolveTargetAfterMove)
    }
  }

  onMounted(resolveTarget)
  watch(anchorRef, resolveTarget, { flush: 'post' })
  onBeforeUnmount(() => {
    if (watchedDocument) unwatchAnchorDocument(watchedDocument, resolveTargetAfterMove)
  })

  return { anchorRef, target }
}

export interface UseVueFocusTrapOptions {
  enabled: Ref<boolean>
  containerRef: Ref<HTMLElement | null>
  /** Inert the rest of the document while the trap is active. */
  inert?: Ref<boolean> | boolean
  /** Capture the active element, focus the trap, and restore on disable or unmount. */
  autoFocus?: boolean
  /**
   * Restore focus when the trap closes. Defaults to `autoFocus`.
   * Set false when the previously focused control opens the layer on focus.
   */
  returnFocus?: boolean
  /** Focus this node instead of the first tabbable control. */
  initialFocusRef?: Ref<HTMLElement | null>
  /** Outside node that stays active (interactive tour target). */
  exemptRef?: Ref<HTMLElement | null>
  /** Modal scopes lock scroll unless this is false. */
  lockScroll?: Ref<boolean> | boolean
  /**
   * The caller holds `useVueBodyScrollLock` for the same `enabled`. The scope
   * then takes no second lock while it sits in that lock's document. A layer
   * moved into another document still locks that document.
   */
  sharedScrollLock?: boolean
}

export function useVueFocusTrap({
  enabled,
  containerRef,
  inert = false,
  autoFocus = false,
  returnFocus,
  initialFocusRef,
  exemptRef,
  lockScroll = true,
  sharedScrollLock = false
}: UseVueFocusTrapOptions): void {
  let scope: { activate: () => void; deactivate: () => void } | undefined
  let restoreTarget: HTMLElement | null = null
  let activeContainer: HTMLElement | null = null
  let activeModal = false
  let activeDocument: Document | null = null

  const deactivate = () => {
    scope?.deactivate()
    scope = undefined
    activeContainer = null
    activeDocument = null
  }

  watch(
    enabled,
    (isEnabled) => {
      if (autoFocus && isEnabled && !restoreTarget) {
        restoreTarget = captureActiveElement()
      }
      if (!isEnabled) {
        deactivate()
        restoreTarget = null
      }
    },
    { flush: 'sync', immediate: true }
  )

  watch(
    [enabled, containerRef, () => toValue(inert)],
    ([isEnabled, container, inertEnabled]) => {
      if (
        isEnabled &&
        container &&
        scope &&
        activeContainer === container &&
        activeModal === inertEnabled
      ) {
        return
      }
      deactivate()
      if (!isEnabled || !container || !isBrowser()) return
      const active = captureActiveElement()
      if (autoFocus && active && !container.contains(active)) {
        restoreTarget = active
      }
      activeContainer = container
      activeModal = inertEnabled
      activeDocument = container.ownerDocument
      const restore = returnFocus ?? autoFocus
      scope = createFocusScope(container, {
        modal: inertEnabled,
        moveFocus: autoFocus || Boolean(initialFocusRef?.value),
        initialFocus: initialFocusRef?.value ?? null,
        returnFocus: restore,
        previouslyFocused: restore ? (restoreTarget ?? undefined) : null,
        // A caller that already locked the application document needs no second
        // lock there. A layer portaled into another document still locks that
        // document: the scope reads this on every entry, after a move too.
        get lockScroll() {
          return (
            toValue(lockScroll) !== false &&
            !(sharedScrollLock && container.ownerDocument === document)
          )
        },
        exempt: exemptRef ? () => exemptRef.value : undefined
      })
      scope.activate()
    },
    { immediate: true, flush: 'post' }
  )

  // Teleport moves the layer node into another document without changing the
  // ref. The post-flush watch above does not run, so re-check after the update;
  // `activate` on the active scope moves its registration to the new document.
  onUpdated(() => {
    const doc = activeContainer?.ownerDocument
    if (!scope || !doc || doc === activeDocument) return
    activeDocument = doc
    scope.activate()
  })

  onBeforeUnmount(() => {
    deactivate()
    restoreTarget = null
  })
}

// ============================================================================
// Floating UI positioning composable
// ============================================================================

interface VueFloatingClientRect {
  bottom: number
  height: number
  left: number
  right: number
  top: number
  width: number
  x: number
  y: number
}

export type VueFloatingReference =
  | HTMLElement
  | {
      getBoundingClientRect: () => VueFloatingClientRect
      contextElement?: Element
    }

export interface UseVueFloatingOptions {
  /**
   * Reference element (trigger) or a virtual rect.
   */
  referenceRef: Ref<VueFloatingReference | null>
  /** Reposition when this value changes (virtual point). */
  revision?: Ref<unknown>
  /**
   * Floating element (popup/tooltip)
   */
  floatingRef: Ref<HTMLElement | null>
  /**
   * Whether floating positioning is enabled
   */
  enabled: Ref<boolean>
  /**
   * Preferred placement. Accepts a value, ref, or getter so open overlays
   * follow later placement changes (same as React render-time props).
   * @default 'bottom'
   */
  placement?: MaybeRefOrGetter<FloatingPlacement>
  /**
   * Offset distance in pixels. Accepts a value, ref, or getter.
   * @default 8
   */
  offset?: MaybeRefOrGetter<number>
  /**
   * Arrow element ref
   */
  arrowRef?: MaybeRefOrGetter<HTMLElement | null>
  /**
   * Callback when placement changes (due to collision)
   */
  onPlacementChange?: (placement: FloatingPlacement) => void
}

export interface UseVueFloatingReturn {
  /**
   * X position
   */
  x: Ref<number>
  /**
   * Y position
   */
  y: Ref<number>
  /**
   * Current placement (may differ from requested)
   */
  placement: Ref<FloatingPlacement>
  /**
   * Arrow X position
   */
  arrowX: Ref<number | undefined>
  /**
   * Arrow Y position
   */
  arrowY: Ref<number | undefined>
  /**
   * Manually trigger position update
   */
  update: () => Promise<void>
  isPositioned: Ref<boolean>
  referenceHidden: Ref<boolean>
  referenceWidth: Ref<number>
}

/**
 * Vue composable for positioning floating elements using Floating UI.
 * Provides automatic position updates on scroll, resize, and layout changes.
 *
 * @example
 * ```ts
 * const referenceRef = ref<HTMLElement | null>(null)
 * const floatingRef = ref<HTMLElement | null>(null)
 * const visible = ref(false)
 *
 * const { x, y, placement } = useVueFloating({
 *   referenceRef,
 *   floatingRef,
 *   enabled: visible,
 *   placement: 'top',
 *   offset: 8
 * })
 *
 * // In template: style="position: absolute; left: `${x}px`; top: `${y}px`"
 * ```
 */
export function useVueFloating(options: UseVueFloatingOptions): UseVueFloatingReturn {
  const { referenceRef, floatingRef, enabled, onPlacementChange } = options

  const requestedPlacement = () => toValue(options.placement) ?? 'bottom'
  const requestedOffset = () => toValue(options.offset) ?? 8
  const requestedArrow = () => toValue(options.arrowRef) ?? null

  const x = ref(0)
  const y = ref(0)
  const placement = ref<FloatingPlacement>(requestedPlacement())
  const arrowX = ref<number | undefined>(undefined)
  const arrowY = ref<number | undefined>(undefined)
  const isPositioned = ref(false)
  const referenceHidden = ref(false)
  const referenceWidth = ref(0)

  let cleanup: FloatingCleanup | null = null
  let updateRequest = 0

  const update = async () => {
    const request = ++updateRequest
    const reference = referenceRef.value
    const floating = floatingRef.value

    if (!enabled.value || !reference || !floating) return

    const floatingOptions: FloatingOptions = {
      placement: requestedPlacement(),
      offset: requestedOffset(),
      flip: true,
      shift: true,
      arrowElement: requestedArrow()
    }

    const result: FloatingResult = await computeFloatingPosition(
      reference,
      floating,
      floatingOptions
    )

    if (
      request !== updateRequest ||
      !enabled.value ||
      referenceRef.value !== reference ||
      floatingRef.value !== floating
    ) {
      return
    }

    referenceWidth.value = Number(reference.getBoundingClientRect().width) || 0
    x.value = result.x
    y.value = result.y
    referenceHidden.value = result.referenceHidden

    if (result.placement !== placement.value) {
      placement.value = result.placement
      onPlacementChange?.(result.placement)
    }

    if (result.arrow) {
      arrowX.value = result.arrow.x
      arrowY.value = result.arrow.y
    }
    isPositioned.value = true
  }

  watch(
    () =>
      [
        enabled.value,
        referenceRef.value,
        floatingRef.value,
        requestedPlacement(),
        requestedOffset(),
        requestedArrow(),
        options.revision?.value
      ] as const,
    ([isEnabled, reference, floating]) => {
      updateRequest += 1
      // Cleanup previous auto-update
      if (cleanup) {
        cleanup()
        cleanup = null
      }

      if (!isEnabled || !reference || !floating || !isBrowser()) {
        isPositioned.value = false
        return
      }

      // autoUpdate computes the first position synchronously after binding its listeners.
      cleanup = autoUpdateFloating(reference, floating, update)
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    updateRequest += 1
    if (cleanup) {
      cleanup()
      cleanup = null
    }
  })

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

export interface UseVueAnchoredOverlayOptions {
  enabled: Ref<boolean>
  referenceRef: Ref<HTMLElement | null>
  positionReferenceRef?: Ref<VueFloatingReference | null>
  revision?: Ref<unknown>
  floatingRef: Ref<HTMLElement | null>
  containerRef?: Ref<HTMLElement | null>
  outsideRefs?: Array<Ref<HTMLElement | null> | undefined>
  placement?: MaybeRefOrGetter<FloatingPlacement>
  offset?: MaybeRefOrGetter<number>
  layout?: MaybeRefOrGetter<AnchoredOverlayLayout>
  matchReferenceWidth?: MaybeRefOrGetter<boolean>
  portal?: Ref<boolean> | boolean
  getContainer?: MaybeRefOrGetter<HTMLElement | null | undefined>
  dismissOnOutside?: Ref<boolean> | boolean
  dismissOnEscape?: Ref<boolean> | boolean
  restoreFocusOnDismiss?: boolean
  restoreFocusRef?: Ref<HTMLElement | null>
  arrowRef?: MaybeRefOrGetter<HTMLElement | null>
  onDismiss?: (reason: AnchoredOverlayDismissReason) => void
}

export type AnchoredOverlayDismissReason = 'outside' | 'escape'

export function useVueAnchoredOverlay(options: UseVueAnchoredOverlayOptions) {
  const floatingLayerRef = computed(
    () => resolveOverlayLayer(options.floatingRef.value) ?? options.floatingRef.value
  )
  const portalEnabled = () =>
    typeof options.portal === 'object' ? options.portal.value : (options.portal ?? true)
  const optionEnabled = (value: Ref<boolean> | boolean | undefined) =>
    typeof value === 'object' ? value.value : Boolean(value)

  const target = computed(() => {
    if (!portalEnabled() || !isBrowser()) return null
    return toValue(options.getContainer) ?? resolveAnchoredOverlayTarget(options.referenceRef.value)
  })

  watch(
    [options.enabled, options.floatingRef],
    ([enabled, floating], _previous, onCleanup) => {
      if (!enabled || !floating || !isBrowser()) return

      const handleTab = (event: KeyboardEvent) => {
        if (event.key !== 'Tab') return
        const target = getAnchoredOverlayTabTarget(
          options.referenceRef.value,
          options.floatingRef.value,
          event.shiftKey
        )
        if (!target) return

        event.preventDefault()
        window.setTimeout(() => restoreFocus(target, { preventScroll: true }), 0)
      }

      floating.addEventListener('keydown', handleTab, true)
      onCleanup(() => floating.removeEventListener('keydown', handleTab, true))
    },
    { immediate: true, flush: 'post' }
  )

  const floating = useVueFloating({
    referenceRef: options.positionReferenceRef ?? options.referenceRef,
    revision: options.revision,
    floatingRef: options.floatingRef,
    enabled: options.enabled,
    placement: () => toValue(options.placement) ?? 'bottom-start',
    offset: () => toValue(options.offset) ?? 4,
    arrowRef: options.arrowRef
  })

  const dismiss = (reason: AnchoredOverlayDismissReason) => {
    options.onDismiss?.(reason)
    if (options.restoreFocusOnDismiss && reason === 'escape') {
      window.setTimeout(
        () =>
          restoreFocus((options.restoreFocusRef ?? options.referenceRef).value, {
            preventScroll: true
          }),
        0
      )
    }
  }

  let outsideCleanup: (() => void) | undefined
  let escapeCleanup: (() => void) | undefined
  const dismissSources = [
    options.enabled,
    ...(typeof options.dismissOnOutside === 'object' ? [options.dismissOnOutside] : []),
    ...(typeof options.dismissOnEscape === 'object' ? [options.dismissOnEscape] : [])
  ]
  watch(
    dismissSources,
    ([enabled]) => {
      outsideCleanup?.()
      escapeCleanup?.()
      outsideCleanup = undefined
      escapeCleanup = undefined
      if (!enabled) return
      if (optionEnabled(options.dismissOnOutside)) {
        outsideCleanup = useVueClickOutside({
          enabled: options.enabled,
          refs: [
            options.containerRef,
            options.referenceRef,
            floatingLayerRef,
            ...(options.outsideRefs ?? [])
          ],
          onOutsideClick: () => dismiss('outside'),
          defer: true
        })
      }
      if (optionEnabled(options.dismissOnEscape)) {
        escapeCleanup = useVueEscapeKey({
          enabled: options.enabled,
          onEscape: () => dismiss('escape'),
          layerRef: floatingLayerRef,
          targetRef: target
        })
      }
    },
    { immediate: true }
  )

  onBeforeUnmount(() => {
    outsideCleanup?.()
    escapeCleanup?.()
  })

  const floatingStyles = computed(() => ({
    '--tiger-overlay-x': `${floating.x.value}px`,
    '--tiger-overlay-y': `${floating.y.value}px`,
    '--tiger-overlay-reference-width': `${floating.referenceWidth.value}px`,
    zIndex: OVERLAY_Z_INDEX.overlay,
    transformOrigin: getTransformOrigin(floating.placement.value),
    ...(floating.referenceHidden.value ? { visibility: 'hidden' as const } : {})
  }))
  const floatingClasses = computed(() =>
    getAnchoredOverlayLayoutClasses(
      toValue(options.layout) ?? 'anchored',
      toValue(options.matchReferenceWidth) ?? false
    )
  )

  return {
    target,
    floatingStyles,
    floatingClasses,
    positioned: floating.isPositioned,
    referenceHidden: floating.referenceHidden,
    placement: floating.placement,
    x: floating.x,
    y: floating.y,
    arrowX: floating.arrowX,
    arrowY: floating.arrowY
  }
}
