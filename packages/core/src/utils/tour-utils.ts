/**
 * Tour component utilities
 * Shared styles, navigation, and positioning helpers for Tour
 */

import type { TourPlacement, TourStep, TourStepContext, TourTarget } from '../types/tour'
import { devWarn } from './dev-warn'
import { isBrowser } from './env'
import { isHTMLElement } from './focus-utils'
import { overlayZIndexClass } from './floating'
import { FLOATING_ARROW_SIZE_PX, getFloatingArrowStyle } from './floating-arrow'
import { isElementOfAnyRealm } from './node-realm'

// ---------------------------------------------------------------------------
// Classes
// ---------------------------------------------------------------------------

/** Full-screen mask overlay */
export const tourMaskClasses = `fixed inset-0 ${overlayZIndexClass.modal} bg-black/45`

/** Popover card — always viewport-fixed so body transform does not shift it. */
export const tourPopoverClasses = `fixed ${overlayZIndexClass.modal} w-[min(20rem,calc(100vw-2rem))] max-w-[calc(100vw-2rem)] rounded-[var(--tiger-radius-md)] bg-[var(--tiger-surface-raised)] shadow-xl border border-[var(--tiger-border)] p-4`

export const tourTitleClasses = 'text-base font-semibold text-[var(--tiger-text)] mb-1'

export const tourDescriptionClasses = 'text-sm text-[var(--tiger-text-secondary)] mb-4'

export const tourFooterClasses = 'flex items-center justify-between'

export const tourIndicatorClasses = 'text-xs text-[var(--tiger-text-disabled)]'

export const tourCloseButtonClasses =
  'absolute top-2 end-2 p-1 rounded-[var(--tiger-radius-md)] text-[var(--tiger-text-secondary)] hover:bg-[var(--tiger-surface-muted)] transition-colors'

export const tourPrevButtonGapClass = 'me-2'

// ---------------------------------------------------------------------------
// Active steps
// ---------------------------------------------------------------------------

export interface ActiveTourStep {
  step: TourStep
  index: number
}

export function isTourStepSkipped(step: TourStep): boolean {
  const skippedByPredicate =
    typeof step.skipWhen === 'function' ? step.skipWhen() : step.skipWhen === true

  return step.skip === true || skippedByPredicate
}

export function getActiveTourSteps(steps: TourStep[]): ActiveTourStep[] {
  return steps.reduce<ActiveTourStep[]>((activeSteps, step, index) => {
    if (!isTourStepSkipped(step)) {
      activeSteps.push({ step, index })
    }

    return activeSteps
  }, [])
}

export function getCurrentActiveTourStep(
  activeSteps: ActiveTourStep[],
  current: number,
  stepCount?: number
): ActiveTourStep | undefined {
  if (activeSteps.length === 0) return undefined
  if (stepCount !== undefined && (current < 0 || current >= stepCount)) return undefined

  return (
    activeSteps.find((item) => item.index === current) ??
    activeSteps.find((item) => item.index > current) ??
    activeSteps[activeSteps.length - 1]
  )
}

/** Original index of the first step that is not skipped. */
export function getFirstTourStepIndex(steps: TourStep[]): number {
  return getActiveTourSteps(steps)[0]?.index ?? 0
}

export function getActiveTourStepPosition(
  activeSteps: ActiveTourStep[],
  currentIndex: number | undefined
): number {
  if (currentIndex === undefined) return -1
  return activeSteps.findIndex((item) => item.index === currentIndex)
}

export interface TourNavState {
  current: number
  activeSteps: ActiveTourStep[]
  active: ActiveTourStep | undefined
  activePosition: number
  isFirst: boolean
  isLast: boolean
}

export function resolveTourNav(steps: TourStep[], current: number): TourNavState {
  const activeSteps = getActiveTourSteps(steps)
  const active = getCurrentActiveTourStep(activeSteps, current, steps.length)
  const activePosition = getActiveTourStepPosition(activeSteps, active?.index)
  return {
    current,
    activeSteps,
    active,
    activePosition,
    isFirst: activePosition <= 0,
    isLast: activeSteps.length === 0 || activePosition === activeSteps.length - 1
  }
}

export function getTourStepContext(nav: TourNavState): TourStepContext | undefined {
  if (!nav.active) return undefined
  return {
    step: nav.active.step,
    index: nav.active.index,
    position: nav.activePosition,
    total: nav.activeSteps.length
  }
}

/** Trap, scroll lock, and Escape only while a dialog is actually on screen. */
export function shouldLockTourOverlay(open: boolean, hasVisibleStep: boolean): boolean {
  return open && hasVisibleStep
}

export type TourNavEvent =
  | { type: 'change'; index: number }
  | { type: 'finish' }
  | { type: 'close' }
  | { type: 'openChange'; open: false }

export function tourChangeEvents(index: number): TourNavEvent[] {
  return [{ type: 'change', index }]
}

export function tourCloseEvents(): TourNavEvent[] {
  return [{ type: 'close' }, { type: 'openChange', open: false }]
}

export function tourFinishEvents(): TourNavEvent[] {
  return [{ type: 'finish' }, { type: 'close' }, { type: 'openChange', open: false }]
}

export function tourNextEvents(nav: TourNavState): TourNavEvent[] {
  const nextStep = nav.activeSteps[nav.activePosition + 1]
  if (nextStep) return tourChangeEvents(nextStep.index)
  return tourFinishEvents()
}

export function tourPrevEvents(nav: TourNavState): TourNavEvent[] {
  const prevStep = nav.activeSteps[nav.activePosition - 1]
  if (prevStep) return tourChangeEvents(prevStep.index)
  return []
}

// ---------------------------------------------------------------------------
// Target resolution
// ---------------------------------------------------------------------------

export type TourTargetInput =
  TourTarget | { value: TourTarget | null | undefined } | null | undefined

function unwrapTourTarget(target: TourTargetInput): TourTarget | undefined {
  if (target == null) return undefined
  if (typeof target === 'string' || isHTMLElement(target)) {
    return target
  }
  if (typeof target === 'object' && 'value' in target) {
    const inner = target.value
    if (inner == null) return undefined
    if (typeof inner === 'string') return inner
    if (isHTMLElement(inner)) return inner
  }
  return undefined
}

export function resolveTourTarget(
  target: TourTargetInput,
  root?: ParentNode
): HTMLElement | undefined {
  if (!isBrowser()) return undefined
  const resolved = unwrapTourTarget(target)
  if (resolved == null) return undefined
  if (isHTMLElement(resolved)) return resolved
  if (typeof resolved !== 'string' || resolved.trim() === '') return undefined

  try {
    const el = (root ?? document).querySelector(resolved)
    if (isHTMLElement(el)) return el
    devWarn(`Tour.target.missing:${resolved}`, `Tour target not found: ${resolved}`)
    return undefined
  } catch {
    devWarn(`Tour.target.invalid:${resolved}`, `Invalid tour target selector: ${resolved}`)
    return undefined
  }
}

export function scrollTourTargetIntoView(target: HTMLElement): void {
  if (typeof target.scrollIntoView === 'function') {
    target.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }
}

function clipsOnAxis(overflow: string): boolean {
  return overflow === 'auto' || overflow === 'scroll' || overflow === 'hidden'
}

/**
 * Whether a clipping ancestor that lies entirely inside `view` hides `target`,
 * so scrolling the ancestor reveals it and the document need not scroll.
 */
function hiddenByInsetScroller(target: HTMLElement, view: Window): boolean {
  const rect = target.getBoundingClientRect()
  let current = target.parentElement
  while (current && current !== target.ownerDocument.body) {
    const style = view.getComputedStyle(current)
    const bound = current.getBoundingClientRect()
    const inset =
      bound.top >= 0 &&
      bound.left >= 0 &&
      bound.bottom <= view.innerHeight &&
      bound.right <= view.innerWidth
    const clips =
      (clipsOnAxis(style.overflowY) && (rect.bottom <= bound.top || rect.top >= bound.bottom)) ||
      (clipsOnAxis(style.overflowX) && (rect.right <= bound.left || rect.left >= bound.right))
    if (inset && clips) return true
    current = current.parentElement
  }
  return false
}

/**
 * Whether `target` lies entirely inside its document's viewport, so scrolling
 * it into view needs no scroll of the document itself. A target hidden by a
 * scroll container that itself lies inside the viewport counts as inside: the
 * scroll reveals it without moving the document. Out of the browser, with no
 * layout, this is true.
 */
export function isTourTargetInViewport(target: HTMLElement): boolean {
  const view = target.ownerDocument.defaultView
  if (!view) return true
  const rect = target.getBoundingClientRect()
  const inside =
    rect.top >= 0 &&
    rect.left >= 0 &&
    rect.bottom <= view.innerHeight &&
    rect.right <= view.innerWidth
  return inside || hiddenByInsetScroller(target, view)
}

// ---------------------------------------------------------------------------
// Positioning helpers
// ---------------------------------------------------------------------------

const OFFSET = 12
const VIEWPORT_MARGIN = 8
const TOUR_MASK_HOLE_PADDING = 4

export interface TourRect {
  top: number
  left: number
  width: number
  height: number
}

export interface TourSize {
  width: number
  height: number
}

export function getTourRectFromElement(el: HTMLElement): TourRect {
  const r = el.getBoundingClientRect()
  return { top: r.top, left: r.left, width: r.width, height: r.height }
}

export function getTourSizeFromElement(el: HTMLElement | null | undefined): TourSize | undefined {
  if (!el) return undefined
  const r = el.getBoundingClientRect()
  if (r.width <= 0 || r.height <= 0) return undefined
  return { width: r.width, height: r.height }
}

/**
 * Bounding rect of a target in viewport coordinates.
 * Returns undefined if the selector is illegal or the node is missing.
 */
export function getTourTargetRect(
  target: TourTargetInput,
  root?: ParentNode
): TourRect | undefined {
  const el = resolveTourTarget(target, root)
  if (!el) return undefined
  return getTourRectFromElement(el)
}

/**
 * `start` / `end` follow the writing direction. Physical `left` / `right` stay put.
 */
export function resolveTourLogicalPlacement(
  placement: TourPlacement,
  direction: 'ltr' | 'rtl' = 'ltr'
): TourPlacement {
  if (direction !== 'rtl') return placement
  if (placement.endsWith('-start')) return placement.replace(/-start$/, '-end') as TourPlacement
  if (placement.endsWith('-end')) return placement.replace(/-end$/, '-start') as TourPlacement
  return placement
}

export function getOppositeTourPlacement(placement: TourPlacement): TourPlacement {
  if (placement.startsWith('top')) return placement.replace('top', 'bottom') as TourPlacement
  if (placement.startsWith('bottom')) return placement.replace('bottom', 'top') as TourPlacement
  if (placement.startsWith('left')) return placement.replace('left', 'right') as TourPlacement
  if (placement.startsWith('right')) return placement.replace('right', 'left') as TourPlacement
  return placement
}

function rawTourPopoverPosition(
  targetRect: TourRect,
  popoverWidth: number,
  popoverHeight: number,
  placement: TourPlacement
): { top: number; left: number } {
  const cx = targetRect.left + targetRect.width / 2
  const cy = targetRect.top + targetRect.height / 2

  switch (placement) {
    case 'top':
      return { top: targetRect.top - popoverHeight - OFFSET, left: cx - popoverWidth / 2 }
    case 'top-start':
      return { top: targetRect.top - popoverHeight - OFFSET, left: targetRect.left }
    case 'top-end':
      return {
        top: targetRect.top - popoverHeight - OFFSET,
        left: targetRect.left + targetRect.width - popoverWidth
      }
    case 'bottom':
      return { top: targetRect.top + targetRect.height + OFFSET, left: cx - popoverWidth / 2 }
    case 'bottom-start':
      return { top: targetRect.top + targetRect.height + OFFSET, left: targetRect.left }
    case 'bottom-end':
      return {
        top: targetRect.top + targetRect.height + OFFSET,
        left: targetRect.left + targetRect.width - popoverWidth
      }
    case 'left':
      return { top: cy - popoverHeight / 2, left: targetRect.left - popoverWidth - OFFSET }
    case 'left-start':
      return { top: targetRect.top, left: targetRect.left - popoverWidth - OFFSET }
    case 'left-end':
      return {
        top: targetRect.top + targetRect.height - popoverHeight,
        left: targetRect.left - popoverWidth - OFFSET
      }
    case 'right':
      return { top: cy - popoverHeight / 2, left: targetRect.left + targetRect.width + OFFSET }
    case 'right-start':
      return { top: targetRect.top, left: targetRect.left + targetRect.width + OFFSET }
    case 'right-end':
      return {
        top: targetRect.top + targetRect.height - popoverHeight,
        left: targetRect.left + targetRect.width + OFFSET
      }
    default:
      return { top: targetRect.top + targetRect.height + OFFSET, left: cx - popoverWidth / 2 }
  }
}

/**
 * Viewport the server assumes for an unmeasured popover, as it cannot read the
 * client's. A hydration render reuses it so its markup matches the server's.
 */
export const TOUR_SSR_VIEWPORT = {
  width: 1024,
  height: 768
} as const

function getTourViewportSize(): { width: number; height: number } {
  if (!isBrowser()) return TOUR_SSR_VIEWPORT
  return { width: window.innerWidth, height: window.innerHeight }
}

function tourPopoverOverflows(
  position: { top: number; left: number },
  popoverWidth: number,
  popoverHeight: number,
  viewport: { width: number; height: number }
): boolean {
  return (
    position.left < VIEWPORT_MARGIN ||
    position.top < VIEWPORT_MARGIN ||
    position.left + popoverWidth > viewport.width - VIEWPORT_MARGIN ||
    position.top + popoverHeight > viewport.height - VIEWPORT_MARGIN
  )
}

export function clampTourPopoverPosition(
  position: { top: number; left: number },
  popoverWidth: number,
  popoverHeight: number,
  viewport = getTourViewportSize()
): { top: number; left: number } {
  const minLeft = VIEWPORT_MARGIN
  const minTop = VIEWPORT_MARGIN
  const maxLeft = Math.max(minLeft, viewport.width - popoverWidth - VIEWPORT_MARGIN)
  const maxTop = Math.max(minTop, viewport.height - popoverHeight - VIEWPORT_MARGIN)

  return {
    top: Math.min(Math.max(position.top, minTop), maxTop),
    left: Math.min(Math.max(position.left, minLeft), maxLeft)
  }
}

function resolveTourPopoverPosition(
  targetRect: TourRect,
  popoverWidth: number,
  popoverHeight: number,
  placement: TourPlacement,
  viewport: { width: number; height: number } = getTourViewportSize()
): { top: number; left: number; placement: TourPlacement } {
  const vertical = placement.startsWith('top') || placement.startsWith('bottom')
  const candidates: TourPlacement[] = [
    placement,
    getOppositeTourPlacement(placement),
    ...(vertical ? (['right', 'left'] as const) : (['bottom', 'top'] as const))
  ]
  for (const candidate of candidates) {
    const raw = rawTourPopoverPosition(targetRect, popoverWidth, popoverHeight, candidate)
    const clamped = clampTourPopoverPosition(raw, popoverWidth, popoverHeight, viewport)
    const alongVertical = candidate.startsWith('top') || candidate.startsWith('bottom')
    const shifted = alongVertical
      ? { top: raw.top, left: clamped.left }
      : { top: clamped.top, left: raw.left }
    if (!tourPopoverOverflows(shifted, popoverWidth, popoverHeight, viewport)) {
      return { ...shifted, placement: candidate }
    }
  }
  return {
    ...clampTourPopoverPosition(
      rawTourPopoverPosition(targetRect, popoverWidth, popoverHeight, placement),
      popoverWidth,
      popoverHeight,
      viewport
    ),
    placement
  }
}

/**
 * Shift across the target, then try another side before clamping over it.
 * `viewport` defaults to the live one, or the server fallback outside a browser.
 */
export function getTourPopoverPosition(
  targetRect: TourRect,
  popoverWidth: number,
  popoverHeight: number,
  placement: TourPlacement,
  viewport: { width: number; height: number } = getTourViewportSize()
): { top: number; left: number } {
  const { top, left } = resolveTourPopoverPosition(
    targetRect,
    popoverWidth,
    popoverHeight,
    placement,
    viewport
  )
  return { top, left }
}

/** Keep the caret aimed at the target after shifting or changing sides. */
export function getTourArrowStyle(
  targetRect: TourRect | undefined,
  popoverSize: TourSize | undefined,
  placement: TourPlacement,
  direction: 'ltr' | 'rtl' = 'ltr'
): Record<string, string> {
  const resolved = resolveTourLogicalPlacement(placement, direction)
  if (!targetRect || !popoverSize) return getFloatingArrowStyle(resolved)
  const position = resolveTourPopoverPosition(
    targetRect,
    popoverSize.width,
    popoverSize.height,
    resolved
  )
  const vertical = position.placement.startsWith('top') || position.placement.startsWith('bottom')
  const offset = vertical
    ? targetRect.left + targetRect.width / 2 - position.left
    : targetRect.top + targetRect.height / 2 - position.top
  const size = FLOATING_ARROW_SIZE_PX
  const edge = vertical ? popoverSize.width : popoverSize.height
  const coordinate = Math.max(8, Math.min(offset - size / 2, edge - size - 8))
  return getFloatingArrowStyle(position.placement, vertical ? { x: coordinate } : { y: coordinate })
}

export function getTourCenteredPosition(
  popoverWidth: number,
  popoverHeight: number,
  viewport: { width: number; height: number } = getTourViewportSize()
): { top: number; left: number } {
  return clampTourPopoverPosition(
    {
      top: (viewport.height - popoverHeight) / 2,
      left: (viewport.width - popoverWidth) / 2
    },
    popoverWidth,
    popoverHeight,
    viewport
  )
}

/**
 * `viewport` defaults to the live one, or the server fallback outside a browser;
 * pass `TOUR_SSR_VIEWPORT` to reproduce the server's placeholder.
 */
export function getTourPopoverStyle(
  targetRect: TourRect | undefined,
  popoverSize: TourSize | undefined,
  placement: TourPlacement,
  direction: 'ltr' | 'rtl' = 'ltr',
  viewport: { width: number; height: number } = getTourViewportSize()
): Record<string, string> {
  const resolved = resolveTourLogicalPlacement(placement, direction)
  const width = popoverSize?.width ?? 0
  const height = popoverSize?.height ?? 0
  const pos = targetRect
    ? getTourPopoverPosition(targetRect, width, height, resolved, viewport)
    : getTourCenteredPosition(width, height, viewport)
  return {
    position: 'fixed',
    top: `${pos.top}px`,
    left: `${pos.left}px`
  }
}

function getTourMaskHoleRect(
  rect: TourRect,
  padding: number
): { top: number; left: number; width: number; height: number } {
  return {
    top: rect.top - padding,
    left: rect.left - padding,
    width: rect.width + padding * 2,
    height: rect.height + padding * 2
  }
}

/**
 * Visual hole. `pointer-events: none` so the full-screen mask underneath
 * still receives the click. `rect` is in viewport coordinates.
 */
export function getTourShadeStyle(rect: TourRect | undefined): Record<string, string> {
  if (!rect) return { pointerEvents: 'none' }
  const hole = getTourMaskHoleRect(rect, TOUR_MASK_HOLE_PADDING)
  return {
    pointerEvents: 'none',
    position: 'fixed',
    top: `${hole.top}px`,
    left: `${hole.left}px`,
    width: `${hole.width}px`,
    height: `${hole.height}px`,
    borderRadius: 'var(--tiger-radius-md)',
    boxShadow: '0 0 0 9999px rgb(0 0 0 / 0.45)'
  }
}

/**
 * Clip-path used only when a step sets `interact`, so clicks in the hole
 * reach the target. The default mask does not use this.
 */
export function getTourMaskHoleStyle(
  rect: TourRect,
  padding = TOUR_MASK_HOLE_PADDING
): Record<string, string> {
  const hole = getTourMaskHoleRect(rect, padding)
  const left = hole.left
  const top = hole.top
  const right = hole.left + hole.width
  const bottom = hole.top + hole.height
  return {
    clipPath: `polygon(evenodd, 0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${left}px ${top}px, ${right}px ${top}px, ${right}px ${bottom}px, ${left}px ${bottom}px, ${left}px ${top}px)`
  }
}

export function tourStepAdvancesOnTarget(step: TourStep | undefined): boolean {
  return step?.type === 'advanceOnTarget'
}

/** Target stays outside inert when the step is interactive or advances on click. */
export function tourTargetExempt(step: TourStep | undefined): boolean {
  return Boolean(step && (step.interact || tourStepAdvancesOnTarget(step)))
}

export function tourArrowKey(key: string, target: EventTarget | null): 'prev' | 'next' | null {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return null
  if (isElementOfAnyRealm(target)) {
    const field = target.closest('input, textarea, select, [contenteditable="true"]')
    if (field) return null
  }
  return key === 'ArrowLeft' ? 'prev' : 'next'
}
