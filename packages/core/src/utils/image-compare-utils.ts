/**
 * ImageCompare utility functions
 *
 * Class builders, position math, and clip/handle styles shared by the
 * Vue and React ImageCompare implementations. Resolvers are number/string
 * only so they stay safe to evaluate during server-side rendering.
 */

import {
  DEFAULT_IMAGE_COMPARE_FIT,
  DEFAULT_IMAGE_COMPARE_ORIENTATION,
  DEFAULT_IMAGE_COMPARE_POSITION,
  DEFAULT_IMAGE_COMPARE_STEP,
  type ImageCompareOrientation
} from '../types/image-compare'
import type { ImageFit } from '../types/image'
import { classNames } from './class-names'
import { getImageImgClasses, toCSSSize } from './image-utils'
import { isElementOfAnyRealm, isNodeOfAnyRealm } from './node-realm'
import {
  sliderGetKeyboardValue,
  sliderGetValueFromPosition,
  sliderNormalizeValue
} from './helpers/slider-utils'

/** Root surface. Overflow clip lives on the panes so the handle knob stays visible. */
export const imageCompareRootClasses =
  'tiger-image-compare relative select-none max-w-full [&_[data-compare-title]]:rounded-[var(--tiger-radius-sm)] [&_[data-compare-title]]:bg-black/70 [&_[data-compare-title]]:px-2 [&_[data-compare-title]]:py-1 [&_[data-compare-title]]:text-white [&_[data-compare-title]]:shadow-sm'

/** Horizontal axis */
export const imageCompareHorizontalClasses = 'tiger-image-compare-horizontal'

/** Vertical axis */
export const imageCompareVerticalClasses = 'tiger-image-compare-vertical'

/** Disabled pointer and keyboard */
export const imageCompareDisabledClasses = 'tiger-image-compare-disabled cursor-not-allowed'

/** After (ending) image sits in flow and sizes the widget */
export const imageCompareAfterClasses =
  'tiger-image-compare-after relative block w-full h-full overflow-hidden [&>img]:pointer-events-none [&>img]:select-none [&>img]:max-w-none'

/** Before (starting) image overlays and is clipped by handle position */
export const imageCompareBeforeClasses =
  'tiger-image-compare-before absolute inset-0 overflow-hidden pointer-events-none [&>img]:pointer-events-none [&>img]:select-none [&>img]:max-w-none'

/** Focusable divider / slider handle. Ring lives on the knob via group-focus-visible. */
export const imageCompareHandleClasses =
  'tiger-image-compare-handle group absolute z-10 flex items-center justify-center outline-none'

/** Horizontal handle hit area. Centering uses inline transform, not a physical -translate-x. */
export const imageCompareHandleHorizontalClasses = 'inset-y-0 w-6 cursor-ew-resize'

/** Vertical handle hit area */
export const imageCompareHandleVerticalClasses = 'inset-x-0 h-6 cursor-ns-resize'

/** Disabled handle */
export const imageCompareHandleDisabledClasses = 'cursor-not-allowed'

/** Visible divider line inside the handle */
export const imageCompareLineClasses =
  'tiger-image-compare-line absolute bg-[var(--tiger-text)] shadow-[0_0_0_1px_var(--tiger-surface)] pointer-events-none'

export const imageCompareLineHorizontalClasses = 'inset-y-0 left-1/2 w-0.5 -translate-x-1/2'

export const imageCompareLineVerticalClasses = 'inset-x-0 top-1/2 h-0.5 -translate-y-1/2'

/** Circular grabber on the divider */
export const imageCompareKnobClasses =
  'tiger-image-compare-knob relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-[var(--tiger-primary)] text-[var(--tiger-primary-foreground)] shadow pointer-events-none group-focus-visible:ring-2 group-focus-visible:ring-offset-2 group-focus-visible:ring-[var(--tiger-focus-ring)]'

const IMAGE_COMPARE_ORIENTATIONS = new Set<ImageCompareOrientation>(['horizontal', 'vertical'])

const IMAGE_FITS = new Set<ImageFit>(['contain', 'cover', 'fill', 'none', 'scale-down'])

/**
 * Resolve orientation, falling back to {@link DEFAULT_IMAGE_COMPARE_ORIENTATION}.
 */
export function resolveImageCompareOrientation(
  orientation?: ImageCompareOrientation
): ImageCompareOrientation {
  if (orientation && IMAGE_COMPARE_ORIENTATIONS.has(orientation)) return orientation
  return DEFAULT_IMAGE_COMPARE_ORIENTATION
}

/**
 * Whether the resolved orientation clips on the block axis.
 */
export function isImageCompareVertical(orientation?: ImageCompareOrientation): boolean {
  return resolveImageCompareOrientation(orientation) === 'vertical'
}

/**
 * Whether comparison geometry should use RTL inline axes.
 */
export function resolveImageCompareRtl(dir?: string): boolean {
  return dir === 'rtl'
}

/**
 * Resolve object-fit, falling back to {@link DEFAULT_IMAGE_COMPARE_FIT}.
 */
export function resolveImageCompareFit(fit?: ImageFit): ImageFit {
  if (fit && IMAGE_FITS.has(fit)) return fit
  return DEFAULT_IMAGE_COMPARE_FIT
}

/**
 * Resolve snap increment. Non-finite or non-positive numbers fall back
 * to {@link DEFAULT_IMAGE_COMPARE_STEP}.
 */
export function resolveImageCompareStep(step?: number): number {
  if (typeof step === 'number' && Number.isFinite(step) && step > 0) return step
  return DEFAULT_IMAGE_COMPARE_STEP
}

/**
 * Clamp and snap a handle position to 0..100.
 * Non-finite values fall back to {@link DEFAULT_IMAGE_COMPARE_POSITION}.
 */
export function resolveImageComparePosition(position?: number, step?: number): number {
  const safeStep = resolveImageCompareStep(step)
  const raw =
    typeof position === 'number' && Number.isFinite(position)
      ? position
      : DEFAULT_IMAGE_COMPARE_POSITION
  return sliderNormalizeValue(raw, 0, 100, safeStep)
}

/**
 * Resolve an explicit accessible name. Empty or whitespace-only values are
 * omitted so the caller can fall back to locale or `aria-labelledby`.
 */
export function resolveImageCompareAlt(alt: string | undefined, fallback: string): string {
  const trimmed = alt?.trim()
  return trimmed ? trimmed : fallback
}

/** Value text names the revealed side, not a bare percentage. Titles join when set. */
export function formatImageCompareValueText(
  template: string,
  position: number,
  titles?: { before?: string; after?: string }
): string {
  const percent = String(Math.round(Number.isFinite(position) ? position : 0))
  const base = template.replace('{percent}', percent)
  const before = titles?.before?.trim() ?? ''
  const after = titles?.after?.trim() ?? ''
  if (!before && !after) return base
  return [before, base, after].filter((part) => part.length > 0).join(' ')
}

export function resolveImageCompareAriaLabel(label?: string): string | undefined {
  if (typeof label === 'string') {
    const trimmed = label.trim()
    if (trimmed) return trimmed
  }
  return undefined
}

export interface ImageComparePointerRect {
  left: number
  top: number
  width: number
  height: number
}

const IMAGE_COMPARE_INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, label, summary, [contenteditable], [role="button"], [role="link"], [role="slider"]'

function asElement(target: EventTarget | null): Element | null {
  if (isElementOfAnyRealm(target)) return target
  if (isNodeOfAnyRealm(target)) {
    const parent = target.parentElement
    return isElementOfAnyRealm(parent) ? parent : null
  }
  return null
}

/**
 * Whether a pointer target is an interactive slot child that should not start
 * a handle drag. Clicks on the handle itself are never ignored.
 */
/** Drag starts only when the pointer is on the handle. */
export function isImageCompareHandleTarget(
  target: EventTarget | null,
  handle: EventTarget | null
): boolean {
  if (!isNodeOfAnyRealm(handle)) return false
  const element = asElement(target)
  if (!element) return false
  return handle.contains(element)
}

export function isImageCompareInteractiveTarget(
  target: EventTarget | null,
  handle: EventTarget | null
): boolean {
  const element = asElement(target)
  if (!element) return false
  if (isNodeOfAnyRealm(handle) && handle.contains(element)) return false
  return element.closest(IMAGE_COMPARE_INTERACTIVE_SELECTOR) !== null
}

/**
 * Read client coordinates from a mouse, touch, or pointer event-like object.
 */
export function getImageComparePointerClientPoint(event: {
  clientX?: number
  clientY?: number
  touches?: ArrayLike<{ clientX: number; clientY: number }>
}): { clientX: number; clientY: number } | null {
  if (event.touches && event.touches.length > 0) {
    const touch = event.touches[0]
    return { clientX: touch.clientX, clientY: touch.clientY }
  }
  if (typeof event.clientX === 'number' && typeof event.clientY === 'number') {
    return { clientX: event.clientX, clientY: event.clientY }
  }
  return null
}

/**
 * Convert a pointer location inside the comparison surface into a snapped
 * 0..100 position. Horizontal RTL measures from inline-start (the right edge).
 */
export function getImageComparePositionFromPointer(input: {
  clientX: number
  clientY: number
  rect: ImageComparePointerRect
  orientation?: ImageCompareOrientation
  step?: number
  rtl?: boolean
}): number {
  const orientation = resolveImageCompareOrientation(input.orientation)
  const step = resolveImageCompareStep(input.step)
  const { rect } = input
  if (orientation === 'vertical') {
    return sliderGetValueFromPosition(input.clientY - rect.top, rect.height, 0, 100, step)
  }
  const offset = input.rtl ? rect.left + rect.width - input.clientX : input.clientX - rect.left
  return sliderGetValueFromPosition(offset, rect.width, 0, 100, step)
}

export interface ImageCompareKeyboardOptions {
  orientation?: ImageCompareOrientation
  rtl?: boolean
}

/**
 * Keyboard adjustment for the comparison handle. Reuses slider key mapping.
 * Horizontal RTL swaps ArrowLeft/ArrowRight so ArrowRight decreases.
 */
export function getImageCompareKeyboardPosition(
  key: string,
  current: number,
  step?: number,
  options?: ImageCompareKeyboardOptions
): number | null {
  const vertical = isImageCompareVertical(options?.orientation)
  const rtl = Boolean(options?.rtl) && !vertical
  let mapped = key
  if (rtl) {
    if (key === 'ArrowRight') mapped = 'ArrowLeft'
    else if (key === 'ArrowLeft') mapped = 'ArrowRight'
  }
  return sliderGetKeyboardValue(
    mapped,
    resolveImageComparePosition(current, step),
    0,
    100,
    resolveImageCompareStep(step)
  )
}

/**
 * Clip-path that reveals `position` percent of the before image from
 * inline-start (or from the top when vertical).
 */
export function getImageCompareClipStyle(
  position?: number,
  orientation?: ImageCompareOrientation,
  step?: number,
  rtl?: boolean
): Record<string, string> {
  const resolved = resolveImageComparePosition(position, step)
  const clipped = `${100 - resolved}%`
  if (isImageCompareVertical(orientation)) {
    return { clipPath: `inset(0 0 ${clipped} 0)` }
  }
  if (rtl) {
    return { clipPath: `inset(0 0 0 ${clipped})` }
  }
  return { clipPath: `inset(0 ${clipped} 0 0)` }
}

/**
 * Absolute offset for the divider handle, from inline-start (or top).
 */
export function getImageCompareHandleStyle(
  position?: number,
  orientation?: ImageCompareOrientation,
  step?: number,
  rtl?: boolean
): Record<string, string> {
  const resolved = resolveImageComparePosition(position, step)
  if (isImageCompareVertical(orientation)) {
    return { top: `${resolved}%`, transform: 'translateY(-50%)' }
  }
  return {
    insetInlineStart: `${resolved}%`,
    transform: rtl ? 'translateX(50%)' : 'translateX(-50%)'
  }
}

/**
 * Optional width/height on the root.
 */
export function getImageCompareRootStyle(
  input: {
    width?: number | string
    height?: number | string
  } = {}
): Record<string, string> {
  const style: Record<string, string> = {}
  const width = toCSSSize(input.width)
  const height = toCSSSize(input.height)
  if (width) style.width = width
  if (height) style.height = height
  return style
}

/**
 * Classes for the root comparison surface.
 */
export function getImageCompareRootClasses(
  input: {
    orientation?: ImageCompareOrientation
    disabled?: boolean
    className?: string
  } = {}
): string {
  return classNames(
    imageCompareRootClasses,
    isImageCompareVertical(input.orientation)
      ? imageCompareVerticalClasses
      : imageCompareHorizontalClasses,
    input.disabled && imageCompareDisabledClasses,
    input.className
  )
}

/**
 * Classes for the after (in-flow) pane.
 */
export function getImageCompareAfterClasses(className?: string): string {
  return classNames(imageCompareAfterClasses, className)
}

/**
 * Classes for the before (clipped overlay) pane.
 */
export function getImageCompareBeforeClasses(className?: string): string {
  return classNames(imageCompareBeforeClasses, className)
}

/**
 * Classes for the focusable divider handle.
 */
export function getImageCompareHandleClasses(
  input: {
    orientation?: ImageCompareOrientation
    disabled?: boolean
    className?: string
  } = {}
): string {
  return classNames(
    imageCompareHandleClasses,
    isImageCompareVertical(input.orientation)
      ? imageCompareHandleVerticalClasses
      : imageCompareHandleHorizontalClasses,
    input.disabled && imageCompareHandleDisabledClasses,
    input.className
  )
}

/**
 * Classes for the visible divider line.
 */
export function getImageCompareLineClasses(orientation?: ImageCompareOrientation): string {
  return classNames(
    imageCompareLineClasses,
    isImageCompareVertical(orientation)
      ? imageCompareLineVerticalClasses
      : imageCompareLineHorizontalClasses
  )
}

/**
 * Classes for the circular grabber.
 */
export function getImageCompareKnobClasses(className?: string): string {
  return classNames(imageCompareKnobClasses, className)
}

/**
 * Classes for a src-driven `<img>` inside a pane. Reuses Image object-fit map.
 */
export function getImageCompareImgClasses(fit?: ImageFit): string {
  return getImageImgClasses(resolveImageCompareFit(fit))
}
