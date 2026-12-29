/**
 * Floating UI wrapper utilities for positioning popups, tooltips, and dropdowns.
 * Provides edge-aware positioning with automatic collision detection and flipping.
 */

import {
  computePosition,
  flip,
  shift,
  size,
  offset,
  arrow,
  autoUpdate,
  type Placement,
  type Middleware,
  type ComputePositionReturn,
  type MiddlewareData,
  type ReferenceElement
} from '@floating-ui/dom'
import type { FloatingPlacement } from '../types/floating-placement'
import { getFloatingArrowStyle } from './floating-arrow'
import { isElementOfAnyRealm } from './node-realm'

/**
 * Shared stacking scale for overlays.
 * viewport chrome < anchored overlay < modal/drawer/tour < fullscreen loading < message < loading-bar
 */
export const OVERLAY_Z_INDEX = {
  viewport: 200,
  overlay: 1000,
  modal: 1100,
  loading: 1150,
  message: 1200,
  loadingBar: 1300
} as const

export const overlayZIndexClass = {
  viewport: 'z-[200]',
  overlay: 'z-[1000]',
  modal: 'z-[1100]',
  loading: 'z-[1150]',
  message: 'z-[1200]',
  loadingBar: 'z-[1300]'
} as const

/**
 * Placement options supported by the floating system.
 * These map directly to Floating UI placements.
 *
 * Declared in the pure type leaf `../types/floating-placement` so type-only
 * consumers (for example a locale preset) do not load the Floating UI
 * declarations. Re-exported here to keep the Core root shipping the same name.
 */
export type { FloatingPlacement }

/**
 * Options used to build the Floating UI middleware chain.
 */
export interface FloatingMiddlewareOptions {
  /**
   * Distance (in pixels) between reference and floating element.
   * @default 8
   */
  offset?: number
  /**
   * Whether to flip placement when there's not enough space.
   * @default true
   */
  flip?: boolean
  /**
   * Whether to shift the floating element to stay within viewport.
   * @default true
   */
  shift?: boolean
  /**
   * Padding from viewport edges when shifting/flipping.
   * @default 8
   */
  shiftPadding?: number
  /** Whether to expose the collision-safe available size. @default true */
  size?: boolean
  /**
   * Arrow element for positioning the arrow indicator.
   */
  arrowElement?: HTMLElement | null
  /**
   * Arrow padding from edges.
   * @default 8
   */
  arrowPadding?: number
}

/**
 * Options for computing floating element position.
 * Low-level default placement is `bottom`. Popup components default to `top`;
 * pickers and dropdowns default to `bottom-start`.
 */
export interface FloatingOptions extends FloatingMiddlewareOptions {
  /**
   * Preferred placement of the floating element relative to the reference.
   * @default 'bottom'
   */
  placement?: FloatingPlacement
}

const floatingMiddlewareCache = new Map<string, Middleware[]>()
const floatingArrowMiddlewareCache = new WeakMap<HTMLElement, Map<string, Middleware[]>>()

function createFloatingMiddleware({
  offset: offsetDistance,
  flip: enableFlip,
  shift: enableShift,
  shiftPadding,
  size: enableSize,
  arrowElement,
  arrowPadding
}: Required<FloatingMiddlewareOptions>): Middleware[] {
  const middleware: Middleware[] = [offset(offsetDistance)]

  if (enableFlip) {
    middleware.push(flip({ padding: shiftPadding }))
  }

  if (enableShift) {
    middleware.push(shift({ padding: shiftPadding, crossAxis: true }))
  }

  if (enableSize) {
    middleware.push(
      size({
        padding: shiftPadding,
        apply({ availableWidth, availableHeight, elements }) {
          elements.floating.style.setProperty(
            '--tiger-overlay-available-width',
            `${Math.max(0, availableWidth)}px`
          )
          elements.floating.style.setProperty(
            '--tiger-overlay-available-height',
            `${Math.max(0, availableHeight)}px`
          )
        }
      })
    )
  }

  if (arrowElement) {
    middleware.push(arrow({ element: arrowElement, padding: arrowPadding }))
  }

  return middleware
}

interface ViewportRect {
  top: number
  right: number
  bottom: number
  left: number
  width: number
  height: number
}

function toViewportRect(rect: {
  top: number
  right: number
  bottom: number
  left: number
  width: number
  height: number
}): ViewportRect {
  return {
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
    left: rect.left,
    width: rect.width,
    height: rect.height
  }
}

function clippingOverflow(value: string): boolean {
  return value === 'hidden' || value === 'auto' || value === 'scroll' || value === 'clip'
}

function fullyOutside(
  rect: ViewportRect,
  bound: { top: number; right: number; bottom: number; left: number }
): boolean {
  return (
    rect.bottom <= bound.top ||
    rect.top >= bound.bottom ||
    rect.right <= bound.left ||
    rect.left >= bound.right
  )
}

function outsideViewport(rect: ViewportRect, view: Window): boolean {
  return (
    rect.bottom <= 0 ||
    rect.top >= view.innerHeight ||
    rect.right <= 0 ||
    rect.left >= view.innerWidth
  )
}

function outsideClippingAncestors(node: Element, rect: ViewportRect): boolean {
  const view = node.ownerDocument.defaultView
  if (!view) return false
  let current = node.parentElement
  while (
    current &&
    current !== node.ownerDocument.body &&
    current !== node.ownerDocument.documentElement
  ) {
    const style = view.getComputedStyle(current)
    const bound = current.getBoundingClientRect()
    if (
      clippingOverflow(style.overflowY) &&
      (rect.bottom <= bound.top || rect.top >= bound.bottom)
    ) {
      return true
    }
    if (
      clippingOverflow(style.overflowX) &&
      (rect.right <= bound.left || rect.left >= bound.right)
    ) {
      return true
    }
    current = current.parentElement
  }
  return false
}

function frameElementOf(view: Window): HTMLElement | null {
  try {
    const frame = view.frameElement
    if (!frame || frame.nodeType !== 1 || !view.parent || view.parent === view) return null
    void view.parent.document
    return frame as HTMLElement
  } catch {
    return null
  }
}

/**
 * True when the trigger is fully outside its frame or a clipping scrollport.
 * Floating UI's hide middleware compares a parent-document rect to the iframe
 * viewport, so a short demo frame looks clipped even while the trigger is on screen.
 */
function isAnchoredReferenceHidden(reference: Element): boolean {
  const rect = toViewportRect(reference.getBoundingClientRect())
  if (rect.width <= 0 || rect.height <= 0) return true
  return isRectHiddenInFrame(reference, rect, new Set())
}

function isRectHiddenInFrame(node: Element, rect: ViewportRect, seen: Set<Window>): boolean {
  const view = node.ownerDocument.defaultView
  if (!view || seen.has(view)) return false
  seen.add(view)
  if (outsideViewport(rect, view) || outsideClippingAncestors(node, rect)) return true

  const frame = frameElementOf(view)
  if (!frame) return false
  const frameRect = frame.getBoundingClientRect()
  const mapped = toViewportRect({
    top: frameRect.top + rect.top,
    left: frameRect.left + rect.left,
    right: frameRect.left + rect.right,
    bottom: frameRect.top + rect.bottom,
    width: rect.width,
    height: rect.height
  })
  if (fullyOutside(mapped, frameRect)) return true
  return isRectHiddenInFrame(frame, mapped, seen)
}

function getFloatingMiddlewareCacheKey({
  offset: offsetDistance,
  flip: enableFlip,
  shift: enableShift,
  shiftPadding,
  size: enableSize,
  arrowPadding
}: Required<FloatingMiddlewareOptions>): string {
  return [
    offsetDistance,
    enableFlip ? 1 : 0,
    enableShift ? 1 : 0,
    enableSize ? 1 : 0,
    shiftPadding,
    arrowPadding
  ].join('|')
}

/**
 * Get a stable Floating UI middleware chain for matching positioning options.
 * Middleware with arrows is cached per arrow element so component instances do
 * not share DOM-bound arrow middleware.
 */
export function getFloatingMiddleware(options: FloatingMiddlewareOptions = {}): Middleware[] {
  const normalizedOptions: Required<FloatingMiddlewareOptions> = {
    offset: options.offset ?? 8,
    flip: options.flip ?? true,
    shift: options.shift ?? true,
    shiftPadding: options.shiftPadding ?? 8,
    size: options.size ?? true,
    arrowElement: options.arrowElement ?? null,
    arrowPadding: options.arrowPadding ?? 8
  }
  const cacheKey = getFloatingMiddlewareCacheKey(normalizedOptions)
  const { arrowElement } = normalizedOptions

  if (!arrowElement) {
    const cachedMiddleware = floatingMiddlewareCache.get(cacheKey)
    if (cachedMiddleware) return cachedMiddleware

    if (floatingMiddlewareCache.size >= 64) {
      const oldest = floatingMiddlewareCache.keys().next().value
      if (oldest !== undefined) floatingMiddlewareCache.delete(oldest)
    }
    const middleware = createFloatingMiddleware(normalizedOptions)
    floatingMiddlewareCache.set(cacheKey, middleware)
    return middleware
  }

  let arrowCache = floatingArrowMiddlewareCache.get(arrowElement)
  if (!arrowCache) {
    arrowCache = new Map<string, Middleware[]>()
    floatingArrowMiddlewareCache.set(arrowElement, arrowCache)
  }

  const cachedMiddleware = arrowCache.get(cacheKey)
  if (cachedMiddleware) return cachedMiddleware

  const middleware = createFloatingMiddleware(normalizedOptions)
  arrowCache.set(cacheKey, middleware)
  return middleware
}

/**
 * Result of computing floating position.
 */
export interface FloatingResult {
  /**
   * X coordinate to position the floating element.
   */
  x: number
  /**
   * Y coordinate to position the floating element.
   */
  y: number
  /**
   * Final placement after auto-positioning (may differ from requested).
   */
  placement: FloatingPlacement
  /**
   * Arrow position data (if arrow element was provided).
   */
  arrow?: {
    x?: number
    y?: number
  }
  /**
   * Trigger is clipped by a scroll container, so the layer should not stay on screen.
   */
  referenceHidden: boolean
  /**
   * Middleware data from Floating UI.
   */
  middlewareData: MiddlewareData
}

/**
 * Compute the position of a floating element relative to a reference element.
 * Uses Floating UI for edge-aware positioning with automatic collision detection.
 *
 * @param reference - The reference element (trigger)
 * @param floating - The floating element (popup/tooltip)
 * @param options - Positioning options
 * @returns Promise resolving to position data
 *
 * @example
 * ```ts
 * const { x, y, placement } = await computeFloatingPosition(
 *   triggerEl,
 *   tooltipEl,
 *   { placement: 'top', offset: 8 }
 * )
 * tooltipEl.style.left = `${x}px`
 * tooltipEl.style.top = `${y}px`
 * ```
 */
export async function computeFloatingPosition(
  reference: ReferenceElement,
  floating: HTMLElement,
  options: FloatingOptions = {}
): Promise<FloatingResult> {
  const {
    placement = 'bottom',
    offset: offsetDistance = 8,
    flip: enableFlip = true,
    shift: enableShift = true,
    shiftPadding = 8,
    size: enableSize = true,
    arrowElement = null,
    arrowPadding = 8
  } = options

  const middleware = getFloatingMiddleware({
    offset: offsetDistance,
    flip: enableFlip,
    shift: enableShift,
    shiftPadding,
    size: enableSize,
    arrowElement,
    arrowPadding
  })

  const result: ComputePositionReturn = await computePosition(reference, floating, {
    placement: placement as Placement,
    middleware
  })

  return {
    x: result.x,
    y: result.y,
    placement: result.placement as FloatingPlacement,
    arrow: result.middlewareData.arrow,
    referenceHidden: isElementOfAnyRealm(reference) ? isAnchoredReferenceHidden(reference) : false,
    middlewareData: result.middlewareData
  }
}

/**
 * Cleanup function type returned by autoUpdateFloating.
 */
export type FloatingCleanup = () => void

/**
 * Set up automatic position updates for a floating element.
 * Updates position when reference/floating elements resize, scroll, or when
 * the reference moves in the viewport.
 *
 * @param reference - The reference element (trigger)
 * @param floating - The floating element (popup/tooltip)
 * @param update - Callback to run when position should be updated
 * @returns Cleanup function to stop auto-updates
 *
 * @example
 * ```ts
 * const cleanup = autoUpdateFloating(triggerEl, tooltipEl, async () => {
 *   const { x, y } = await computeFloatingPosition(triggerEl, tooltipEl)
 *   tooltipEl.style.left = `${x}px`
 *   tooltipEl.style.top = `${y}px`
 * })
 *
 * // Later, when unmounting:
 * cleanup()
 * ```
 */
export function autoUpdateFloating(
  reference: ReferenceElement,
  floating: HTMLElement,
  update: () => void
): FloatingCleanup {
  return autoUpdate(reference, floating, update, {
    ancestorScroll: true,
    ancestorResize: true,
    elementResize: true,
    layoutShift: true
  })
}

/**
 * Get CSS transform origin based on placement.
 * Useful for scaling/fading animations that should originate from the reference.
 *
 * @param placement - Current placement of the floating element
 * @returns CSS transform-origin value
 *
 * @example
 * ```ts
 * tooltipEl.style.transformOrigin = getTransformOrigin('top')
 * // Returns 'bottom center'
 * ```
 */
export function getTransformOrigin(placement: FloatingPlacement): string {
  const origins: Record<FloatingPlacement, string> = {
    top: 'bottom center',
    'top-start': 'bottom left',
    'top-end': 'bottom right',
    bottom: 'top center',
    'bottom-start': 'top left',
    'bottom-end': 'top right',
    left: 'right center',
    'left-start': 'right top',
    'left-end': 'right bottom',
    right: 'left center',
    'right-start': 'left top',
    'right-end': 'left bottom'
  }
  return origins[placement] || 'center center'
}

/**
 * Get the side of the reference element where the floating element is placed.
 *
 * @param placement - Current placement
 * @returns The side: 'top', 'bottom', 'left', or 'right'
 */
export function getPlacementSide(
  placement: FloatingPlacement
): 'top' | 'bottom' | 'left' | 'right' {
  return placement.split('-')[0] as 'top' | 'bottom' | 'left' | 'right'
}

/**
 * Get arrow positioning styles based on placement and arrow data.
 *
 * @param placement - Current placement of the floating element
 * @param arrowData - Arrow position data from computeFloatingPosition
 * @returns CSS styles object for the arrow element
 *
 * @example
 * ```ts
 * const arrowStyles = getArrowStyles('top', result.arrow)
 * Object.assign(arrowEl.style, arrowStyles)
 * ```
 */
export function getArrowStyles(
  placement: FloatingPlacement,
  arrowData?: { x?: number; y?: number }
): Record<string, string> {
  return getFloatingArrowStyle(placement, arrowData)
}
