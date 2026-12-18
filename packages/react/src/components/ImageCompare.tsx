import React, { forwardRef, useCallback, useEffect, useRef, useState } from 'react'
import {
  createDocumentDragSession,
  getImageCompareAfterClasses,
  getImageCompareBeforeClasses,
  getImageCompareClipStyle,
  getImageCompareHandleClasses,
  getImageCompareHandleStyle,
  getImageCompareImgClasses,
  getImageCompareKeyboardPosition,
  getImageCompareKnobClasses,
  getImageCompareLabels,
  getImageCompareLineClasses,
  getImageComparePointerClientPoint,
  getImageComparePositionFromPointer,
  getImageCompareRootClasses,
  getImageCompareRootStyle,
  isImageCompareHandleTarget,
  resolveImageCompareAlt,
  formatImageCompareValueText,
  isImageCompareVertical,
  resolveImageCompareAriaLabel,
  resolveImageCompareFit,
  resolveImageCompareOrientation,
  resolveImageComparePosition,
  resolveImageCompareRtl,
  resolveImageCompareStep,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type ImageCompareProps as CoreImageCompareProps
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'

export interface ImageCompareProps
  extends
    Omit<CoreImageCompareProps, 'style' | 'beforeTitle' | 'afterTitle'>,
    Omit<React.ComponentPropsWithoutRef<'div'>, keyof CoreImageCompareProps | 'onChange'> {
  beforeTitle?: React.ReactNode
  afterTitle?: React.ReactNode
  /** Before pane content. Takes precedence over `beforeSrc`. */
  before?: React.ReactNode
  /** After pane content. Takes precedence over `afterSrc`. */
  after?: React.ReactNode
  style?: React.CSSProperties
  /** Called when the handle position changes */
  onChange?: (position: number) => void
}

function renderPaneContent(
  slot: React.ReactNode,
  src: string | undefined,
  alt: string,
  fit: CoreImageCompareProps['fit']
): React.ReactNode {
  if (slot != null) return slot
  if (!src) return null
  return (
    <img
      src={src}
      alt={alt}
      className={getImageCompareImgClasses(resolveImageCompareFit(fit))}
      draggable={false}
    />
  )
}

export const ImageCompare = forwardRef<HTMLDivElement, ImageCompareProps>(
  (
    {
      beforeSrc,
      afterSrc,
      beforeAlt,
      afterAlt,
      beforeTitle,
      afterTitle,
      fit,
      position: controlledPosition,
      defaultPosition,
      orientation,
      step,
      disabled = false,
      width,
      height,
      ariaLabel,
      className,
      style,
      before,
      after,
      onChange,
      onPointerDown,
      onKeyDown,
      dir,
      ...rest
    },
    ref
  ) => {
    const {
      'aria-label': ariaLabelAttr,
      'aria-labelledby': ariaLabelledby,
      'aria-describedby': ariaDescribedby,
      ...domProps
    } = rest

    const config = useTigerConfig()
    const labels = getImageCompareLabels(config.locale)
    const resolvedOrientation = resolveImageCompareOrientation(orientation)
    const resolvedStep = resolveImageCompareStep(step)
    const resolvedDir = typeof dir === 'string' ? dir : config.direction
    const rtl = resolveImageCompareRtl(resolvedDir)
    const lastProposalRef = useRef<number | undefined>(undefined)
    const [current, commit] = useControlledState({
      value: controlledPosition,
      defaultValue: defaultPosition ?? 50,
      onChange: (position) => {
        lastProposalRef.current = position
        onChange?.(position)
      },
      postState: (position) => resolveImageComparePosition(position, step)
    })
    const [dragging, setDragging] = useState(false)
    const rootRef = useRef<HTMLDivElement | null>(null)
    const handleRef = useRef<HTMLDivElement | null>(null)
    const dragSessionRef = useRef<DocumentDragSession | null>(null)
    const disabledRef = useRef(disabled)
    disabledRef.current = disabled
    const vertical = isImageCompareVertical(resolvedOrientation)
    const explicitAriaLabel = resolveImageCompareAriaLabel(
      typeof ariaLabelAttr === 'string' ? ariaLabelAttr : ariaLabel
    )
    const resolvedAriaLabel = ariaLabelledby
      ? explicitAriaLabel
      : (explicitAriaLabel ?? labels.ariaLabel)

    const setRootRef = useCallback(
      (node: HTMLDivElement | null) => {
        rootRef.current = node
        if (typeof ref === 'function') ref(node)
        else if (ref) ref.current = node
      },
      [ref]
    )

    // A controlled parent may still display the release position while holding a newer proposal.
    const releaseRef = useRef<(next: number) => void>(commit)
    releaseRef.current = (next) => {
      const position = resolveImageComparePosition(next, step)
      if (position === lastProposalRef.current) return
      if (controlledPosition === undefined) commit(position)
      else onChange?.(position)
    }

    const positionFromPoint = useCallback(
      (clientX: number, clientY: number): number | null => {
        const root = rootRef.current
        if (!root) return null
        return getImageComparePositionFromPointer({
          clientX,
          clientY,
          rect: root.getBoundingClientRect(),
          orientation: resolvedOrientation,
          step: resolvedStep,
          rtl
        })
      },
      [resolvedOrientation, resolvedStep, rtl]
    )

    const stopDrag = useCallback(() => {
      dragSessionRef.current?.dispose()
      dragSessionRef.current = null
      setDragging(false)
    }, [])

    useEffect(() => stopDrag, [stopDrag])

    useEffect(() => {
      if (disabled) stopDrag()
    }, [disabled, stopDrag])

    const handlePointerDown = useCallback(
      (event: React.PointerEvent<HTMLDivElement>) => {
        onPointerDown?.(event)
        if (event.defaultPrevented) return
        if (disabled) return
        if (event.button !== 0) return
        if (!isImageCompareHandleTarget(event.target, handleRef.current)) return

        event.preventDefault()
        const point = getImageComparePointerClientPoint(event)
        if (!point) return
        lastProposalRef.current = current
        const next = positionFromPoint(point.clientX, point.clientY)
        if (next !== null) commit(next)
        handleRef.current?.focus()
        setDragging(true)
        dragSessionRef.current?.dispose()
        const updatePosition = (
          { event, currentX, currentY }: DocumentDragSessionEvent,
          ending = false
        ) => {
          if (disabledRef.current) return
          if (!ending && event.cancelable) event.preventDefault()
          const moved = positionFromPoint(currentX, currentY)
          if (moved === null) return
          if (ending) releaseRef.current(moved)
          else commit(moved)
        }
        dragSessionRef.current = createDocumentDragSession({
          startX: point.clientX,
          startY: point.clientY,
          ownerDocument: event.currentTarget.ownerDocument,
          pointerId: event.pointerId,
          pointerTarget: event.currentTarget,
          onMove: updatePosition,
          onEnd: (payload) => {
            if (!payload.cancelled) updatePosition(payload, true)
            dragSessionRef.current = null
            setDragging(false)
          }
        })
      },
      [commit, current, disabled, onPointerDown, positionFromPoint]
    )

    const handleKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        if (disabled) {
          onKeyDown?.(event)
          return
        }
        const next = getImageCompareKeyboardPosition(event.key, current, resolvedStep, {
          orientation: resolvedOrientation,
          rtl
        })
        if (next !== null) {
          event.preventDefault()
          commit(next)
        }
        onKeyDown?.(event)
      },
      [commit, current, disabled, onKeyDown, resolvedOrientation, resolvedStep, rtl]
    )

    return (
      <div
        {...domProps}
        ref={setRootRef}
        dir={resolvedDir}
        data-image-compare=""
        data-image-compare-orientation={resolvedOrientation}
        data-image-compare-position={String(current)}
        data-image-compare-disabled={disabled ? 'true' : 'false'}
        data-image-compare-dragging={dragging ? 'true' : 'false'}
        className={getImageCompareRootClasses({
          orientation: resolvedOrientation,
          disabled,
          className
        })}
        style={{
          ...getImageCompareRootStyle({
            width,
            height
          }),
          ...style
        }}
        onPointerDown={handlePointerDown}>
        <div className={getImageCompareAfterClasses()} data-image-compare-after="">
          {afterTitle ? (
            <span
              className="pointer-events-none absolute end-2 top-2 text-sm"
              data-compare-title=""
              data-compare-after-title="">
              {afterTitle}
            </span>
          ) : null}
          {renderPaneContent(
            after,
            afterSrc,
            resolveImageCompareAlt(afterAlt, labels.afterAlt),
            fit
          )}
        </div>
        <div
          className={getImageCompareBeforeClasses()}
          style={getImageCompareClipStyle(current, resolvedOrientation, resolvedStep, rtl)}
          data-image-compare-before="">
          {beforeTitle ? (
            <span
              className="pointer-events-none absolute start-2 top-2 text-sm"
              data-compare-title=""
              data-compare-before-title="">
              {beforeTitle}
            </span>
          ) : null}
          {renderPaneContent(
            before,
            beforeSrc,
            resolveImageCompareAlt(beforeAlt, labels.beforeAlt),
            fit
          )}
        </div>
        <div
          ref={handleRef}
          className={getImageCompareHandleClasses({
            orientation: resolvedOrientation,
            disabled
          })}
          style={getImageCompareHandleStyle(current, resolvedOrientation, resolvedStep, rtl)}
          data-image-compare-handle=""
          role="slider"
          tabIndex={disabled ? -1 : 0}
          aria-label={resolvedAriaLabel}
          aria-labelledby={ariaLabelledby}
          aria-describedby={ariaDescribedby}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={current}
          aria-valuetext={formatImageCompareValueText(labels.valueText, current, {
            before: typeof beforeTitle === 'string' ? beforeTitle : undefined,
            after: typeof afterTitle === 'string' ? afterTitle : undefined
          })}
          aria-orientation={vertical ? 'vertical' : 'horizontal'}
          aria-disabled={disabled}
          onKeyDown={handleKeyDown}>
          <div
            className={getImageCompareLineClasses(resolvedOrientation)}
            data-image-compare-line=""
            aria-hidden="true"
          />
          <div
            className={getImageCompareKnobClasses()}
            data-image-compare-knob=""
            aria-hidden="true"
          />
        </div>
      </div>
    )
  }
)
ImageCompare.displayName = 'ImageCompare'

export default ImageCompare
