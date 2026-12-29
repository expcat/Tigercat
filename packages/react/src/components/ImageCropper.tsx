import React, {
  useState,
  useRef,
  useEffect,
  useCallback,
  useMemo,
  useId,
  useImperativeHandle,
  forwardRef
} from 'react'
import {
  basicLabel,
  classNames,
  CROP_ASPECT_PRESETS,
  CROP_HANDLES,
  IMAGE_CROPPER_MASK_FILL,
  constrainCropRect,
  createCropperImageLoader,
  createDocumentDragSession,
  cropCanvas,
  formatCropperResizeAriaLabel,
  getCropperDisplaySize,
  getCropperHandleClasses,
  getCropperHandleName,
  getCropperHandleStyle,
  getImageEditorLabels,
  getInitialCropRect,
  cropAspectPresetLabelKey,
  imageCropperAspectGroupClasses,
  imageCropperContainerClasses,
  imageCropperSizeHostClasses,
  imageCropperToolButtonClasses,
  imageCropperToolbarClasses,
  planCropperDisplaySize,
  resolveCropperAvailableSize,
  imageCropperDragAreaClasses,
  imageCropperFrameClasses,
  imageCropperGuideClasses,
  imageCropperImgClasses,
  imageCropperMaskClasses,
  imageCropperSelectionClasses,
  imageErrorClasses,
  imageErrorIconPath,
  imageLoadingSpinnerClasses,
  imageLoadingSpinnerPath,
  formatCropSizeText,
  nudgeCropHandle,
  mergeTigerLocale,
  moveCropRect,
  remapCropRect,
  resolveCropAspectRatio,
  resolvePressedCropAspectPreset,
  resizeCropRect,
  type CropHandle,
  type CropRect,
  type CropResult,
  type DocumentDragSession,
  type DocumentDragSessionEvent,
  type ImageCropperProps as CoreImageCropperProps
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'

export interface ImageCropperProps
  extends
    Omit<CoreImageCropperProps, 'className' | 'style'>,
    Omit<React.ComponentPropsWithoutRef<'div'>, keyof CoreImageCropperProps> {
  className?: string
  style?: React.CSSProperties
  onCropChange?: (rect: CropRect) => void
  onReady?: () => void
  onError?: (error: Error) => void
}

export interface ImageCropperRef {
  getCropResult: () => Promise<CropResult>
}

type CropperStatus = 'loading' | 'ready' | 'error'

function renderErrorIcon(): React.ReactNode {
  return (
    <svg
      className="w-8 h-8"
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d={imageErrorIconPath} />
    </svg>
  )
}

function renderLoadingSpinner(): React.ReactNode {
  return (
    <svg
      className={imageLoadingSpinnerClasses}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
      aria-hidden="true">
      <circle
        className="opacity-25"
        cx="12"
        cy="12"
        r="10"
        stroke="currentColor"
        strokeWidth="4"
        fill="none"
      />
      <path className="opacity-75" fill="currentColor" d={imageLoadingSpinnerPath} />
    </svg>
  )
}

export const ImageCropper = forwardRef<ImageCropperRef, ImageCropperProps>(
  (
    {
      src,
      cropRect: controlledCropRect,
      defaultCropRect,
      aspectRatio: aspectRatioProp,
      aspectPreset,
      circular = false,
      minWidth = 20,
      minHeight = 20,
      outputType = 'image/png',
      quality = 0.92,
      guides = true,
      locale,
      className,
      style,
      onCropChange,
      onReady,
      onError,
      ...rest
    },
    ref
  ) => {
    const reactId = useId()
    const maskId = `tiger-crop-mask-${reactId.replace(/:/g, '')}`
    const config = useTigerConfig()
    const mergedLocale = useMemo(
      () => mergeTigerLocale(config.locale, locale),
      [config.locale, locale]
    )
    const labels = useMemo(() => getImageEditorLabels(mergedLocale), [mergedLocale])
    const [preset, setPreset] = useState(aspectPreset)
    const [aspectPresetProp, setAspectPresetProp] = useState(aspectPreset)
    if (!Object.is(aspectPreset, aspectPresetProp)) {
      setAspectPresetProp(aspectPreset)
      setPreset(aspectPreset)
    }
    const [rotation, setRotation] = useState(0)
    const [flipX, setFlipX] = useState(false)
    const aspectRatio = resolveCropAspectRatio(preset ?? aspectPreset, aspectRatioProp)
    const containerRef = useRef<HTMLDivElement>(null)
    const imageRef = useRef<HTMLImageElement | null>(null)
    const loaderRef = useRef(createCropperImageLoader())
    const dragSessionRef = useRef<DocumentDragSession | null>(null)
    const displayDimsRef = useRef({ w: 0, h: 0 })
    const naturalSizeRef = useRef({ w: 0, h: 0 })
    const aspectRef = useRef(aspectRatio)
    const defaultCropRectRef = useRef(defaultCropRect)
    const onReadyRef = useRef(onReady)
    const onErrorRef = useRef(onError)
    const styleRef = useRef(style)
    aspectRef.current = aspectRatio
    defaultCropRectRef.current = defaultCropRect
    onReadyRef.current = onReady
    onErrorRef.current = onError
    styleRef.current = style

    const [status, setStatus] = useState<CropperStatus>('loading')
    const [displayWidth, setDisplayWidth] = useState(0)
    const [displayHeight, setDisplayHeight] = useState(0)
    const [cropRect, setCropRect] = useControlledState({
      value: controlledCropRect,
      defaultValue: defaultCropRect ?? { x: 0, y: 0, width: 0, height: 0 },
      onChange: onCropChange,
      postState: (rect) =>
        constrainCropRect(
          rect,
          displayDimsRef.current.w || displayWidth,
          displayDimsRef.current.h || displayHeight,
          aspectRatio,
          minWidth,
          minHeight
        )
    })

    // A resize must start from the displayed crop even if the parent declined the last edit.
    const displayedControlledCrop = useRef<CropRect | undefined>(undefined)
    displayedControlledCrop.current = controlledCropRect === undefined ? undefined : cropRect

    useEffect(() => {
      displayDimsRef.current = { w: displayWidth, h: displayHeight }
    }, [displayWidth, displayHeight])

    useEffect(() => {
      const loader = loaderRef.current
      setStatus('loading')
      imageRef.current = null
      loader.load(src, {
        onLoad: (img, naturalWidth, naturalHeight) => {
          const container = containerRef.current
          const box = resolveCropperAvailableSize(
            container?.clientWidth ?? 0,
            container?.clientHeight ?? 0,
            styleRef.current
          )
          const size = getCropperDisplaySize(naturalWidth, naturalHeight, box.width, box.height)
          if (!size) {
            setStatus('error')
            onErrorRef.current?.(new Error('Image not loaded'))
            return
          }
          imageRef.current = img
          naturalSizeRef.current = { w: naturalWidth, h: naturalHeight }
          displayDimsRef.current = { w: size.width, h: size.height }
          setDisplayWidth(size.width)
          setDisplayHeight(size.height)
          if (!displayedControlledCrop.current) {
            setCropRect(
              defaultCropRectRef.current ??
                getInitialCropRect(size.width, size.height, aspectRef.current, minWidth, minHeight)
            )
          }
          setStatus('ready')
          onReadyRef.current?.()
        },
        onError: () => {
          imageRef.current = null
          setStatus('error')
          onErrorRef.current?.(new Error('Image not loaded'))
        }
      })
      return () => loader.dispose()
    }, [src, minWidth, minHeight, setCropRect])

    const loadedAspectRef = useRef({ aspectRatio, preset, aspectPreset })
    useEffect(() => {
      const previous = loadedAspectRef.current
      loadedAspectRef.current = { aspectRatio, preset, aspectPreset }
      if (status !== 'ready' || Object.is(previous.aspectRatio, aspectRatio)) return
      const fromToolbar = preset !== previous.preset && aspectPreset === previous.aspectPreset
      if (displayedControlledCrop.current && !fromToolbar) return
      const dims = displayDimsRef.current
      setCropRect(getInitialCropRect(dims.w, dims.h, aspectRatio, minWidth, minHeight))
    }, [aspectRatio, preset, aspectPreset, minHeight, minWidth, setCropRect, status])

    useEffect(() => {
      const container = containerRef.current
      if (!container || status !== 'ready' || typeof ResizeObserver === 'undefined') return
      const observer = new ResizeObserver(() => {
        const natural = naturalSizeRef.current
        const box = resolveCropperAvailableSize(
          container.clientWidth,
          container.clientHeight,
          styleRef.current
        )
        const current = displayDimsRef.current
        const next = planCropperDisplaySize(
          natural.w,
          natural.h,
          box.width,
          box.height,
          current.w,
          current.h
        )
        if (!next) return
        // postState reads displayDimsRef while setCropRect is still synchronous.
        displayDimsRef.current = { w: next.width, h: next.height }
        setCropRect((prev) =>
          remapCropRect(
            displayedControlledCrop.current ?? prev,
            current.w,
            current.h,
            next.width,
            next.height,
            aspectRatio,
            minWidth,
            minHeight
          )
        )
        setDisplayWidth(next.width)
        setDisplayHeight(next.height)
      })
      observer.observe(container)
      return () => observer.disconnect()
    }, [aspectRatio, minHeight, minWidth, setCropRect, status])

    useEffect(
      () => () => {
        dragSessionRef.current?.dispose()
        dragSessionRef.current = null
      },
      []
    )

    useImperativeHandle(
      ref,
      () => ({
        getCropResult: async (): Promise<CropResult> => {
          if (status !== 'ready' || !imageRef.current) {
            throw new Error('Image not loaded')
          }
          const blob = await cropCanvas(
            imageRef.current,
            cropRect,
            displayWidth,
            displayHeight,
            outputType,
            quality,
            { rotation, flipX, circular }
          )
          const extension = (outputType.split('/')[1] || 'png').replace('jpeg', 'jpg')
          const file = new File([blob], `crop.${extension}`, { type: blob.type || outputType })
          return { blob, cropRect: { ...cropRect }, file }
        }
      }),
      [
        circular,
        cropRect,
        displayHeight,
        displayWidth,
        flipX,
        outputType,
        quality,
        rotation,
        status
      ]
    )

    const startDrag = useCallback(
      (event: React.PointerEvent, mode: 'move' | 'resize', handle?: CropHandle) => {
        if (event.defaultPrevented) return
        if (event.button !== 0) return
        event.preventDefault()
        event.stopPropagation()
        const startRect = { ...cropRect }
        dragSessionRef.current?.dispose()
        let last = startRect
        const updateRect = (
          { event, deltaX, deltaY }: DocumentDragSessionEvent,
          ending = false
        ) => {
          if (!ending && event.cancelable) event.preventDefault()
          const { w, h } = displayDimsRef.current
          const next =
            mode === 'resize' && handle
              ? resizeCropRect(
                  startRect,
                  handle,
                  deltaX,
                  deltaY,
                  w,
                  h,
                  aspectRatio,
                  minWidth,
                  minHeight
                )
              : moveCropRect(startRect, deltaX, deltaY, w, h)
          // A controlled parent may still be displaying the initial rect.
          if (
            ending &&
            next.x === last.x &&
            next.y === last.y &&
            next.width === last.width &&
            next.height === last.height
          ) {
            return
          }
          last = next
          setCropRect(next)
        }
        dragSessionRef.current = createDocumentDragSession({
          startX: event.clientX,
          startY: event.clientY,
          ownerDocument: event.currentTarget.ownerDocument,
          pointerId: event.pointerId,
          pointerTarget: event.currentTarget,
          onMove: updateRect,
          onEnd: (payload) => {
            if (!payload.cancelled) updateRect(payload, true)
            dragSessionRef.current = null
          }
        })
      },
      [aspectRatio, cropRect, minHeight, minWidth, setCropRect]
    )

    const handleMoveKeyDown = useCallback(
      (event: React.KeyboardEvent<HTMLDivElement>) => {
        const step = event.shiftKey ? 10 : 1
        const deltas: Record<string, { dx: number; dy: number } | undefined> = {
          ArrowLeft: { dx: -step, dy: 0 },
          ArrowRight: { dx: step, dy: 0 },
          ArrowUp: { dx: 0, dy: -step },
          ArrowDown: { dx: 0, dy: step }
        }
        const delta = deltas[event.key]
        if (!delta) return
        event.preventDefault()
        setCropRect(
          moveCropRect(
            cropRect,
            delta.dx,
            delta.dy,
            displayDimsRef.current.w,
            displayDimsRef.current.h
          )
        )
      },
      [cropRect, setCropRect]
    )

    const containerClasses = classNames(imageCropperSizeHostClasses, className)
    const rootStyle: React.CSSProperties = { ...style }
    if (status === 'loading' || status === 'error') {
      if (rootStyle.minHeight == null) rootStyle.minHeight = 200
    }

    if (status !== 'ready') {
      return (
        <div
          {...rest}
          ref={containerRef}
          className={classNames(containerClasses, 'justify-center')}
          style={rootStyle}
          data-image-cropper=""
          data-image-cropper-status={status}
          data-crop-rotation={rotation}
          data-crop-aspect={preset ?? aspectPreset ?? ''}
          role="img"
          aria-label={
            status === 'error' ? labels.loadErrorAriaLabel : labels.loadingCropImageAriaLabel
          }>
          {status === 'error' ? (
            <div className={imageErrorClasses}>{renderErrorIcon()}</div>
          ) : (
            renderLoadingSpinner()
          )}
        </div>
      )
    }

    const cr = cropRect

    return (
      <div
        {...rest}
        ref={containerRef}
        className={containerClasses}
        style={rootStyle}
        data-image-cropper=""
        data-image-cropper-status="ready"
        data-crop-rotation={rotation}
        data-crop-flip={flipX ? 'true' : 'false'}
        data-crop-circle={circular ? 'true' : 'false'}
        data-crop-aspect={preset ?? ''}>
        <div className={imageCropperToolbarClasses} data-crop-tools="">
          <div
            className={imageCropperAspectGroupClasses}
            role="group"
            aria-label={basicLabel(mergedLocale, 'imageCropper', 'aspect')}>
            {CROP_ASPECT_PRESETS.map((item) => (
              <button
                key={item}
                type="button"
                className={imageCropperToolButtonClasses}
                data-crop-preset={item}
                aria-pressed={
                  resolvePressedCropAspectPreset(preset ?? aspectPreset, aspectRatioProp) === item
                }
                onClick={() => setPreset(item)}>
                {basicLabel(mergedLocale, 'imageCropper', cropAspectPresetLabelKey(item))}
              </button>
            ))}
          </div>
          <button
            type="button"
            className={imageCropperToolButtonClasses}
            data-crop-action="rotate"
            onClick={() => setRotation((value) => (value + 90) % 360)}>
            {basicLabel(mergedLocale, 'imageCropper', 'rotate')}
          </button>
          <button
            type="button"
            className={imageCropperToolButtonClasses}
            data-crop-action="flip"
            aria-pressed={flipX}
            onClick={() => setFlipX((value) => !value)}>
            {basicLabel(mergedLocale, 'imageCropper', 'flip')}
          </button>
        </div>
        <div
          className={imageCropperContainerClasses}
          style={{ width: displayWidth, height: displayHeight }}
          data-image-cropper-stage=""
          role="group"
          aria-label={labels.cropperDialogAriaLabel}>
          <div
            className={imageCropperFrameClasses}
            style={{ width: displayWidth, height: displayHeight }}>
            <img
              crossOrigin="anonymous"
              src={src}
              className={imageCropperImgClasses}
              style={{
                width: displayWidth,
                height: displayHeight,
                transform: `rotate(${rotation}deg) scaleX(${flipX ? -1 : 1})`,
                transformOrigin: 'center'
              }}
              draggable={false}
              alt={labels.imageToCropAriaLabel}
            />
            <svg
              className={imageCropperMaskClasses}
              width={displayWidth}
              height={displayHeight}
              xmlns="http://www.w3.org/2000/svg">
              <defs>
                <mask id={maskId}>
                  <rect width={displayWidth} height={displayHeight} fill="white" />
                  {circular ? (
                    <circle
                      cx={cr.x + cr.width / 2}
                      cy={cr.y + cr.height / 2}
                      r={Math.min(cr.width, cr.height) / 2}
                      fill="black"
                    />
                  ) : (
                    <rect x={cr.x} y={cr.y} width={cr.width} height={cr.height} fill="black" />
                  )}
                </mask>
              </defs>
              <rect
                width={displayWidth}
                height={displayHeight}
                fill={IMAGE_CROPPER_MASK_FILL}
                mask={`url(#${maskId})`}
              />
            </svg>
          </div>

          <div
            className={imageCropperSelectionClasses}
            style={
              // circular crops a true inscribed circle, so the outline follows
              // the same circle instead of the rectangular selection box
              circular
                ? {
                    left: cr.x + (cr.width - Math.min(cr.width, cr.height)) / 2,
                    top: cr.y + (cr.height - Math.min(cr.width, cr.height)) / 2,
                    width: Math.min(cr.width, cr.height),
                    height: Math.min(cr.width, cr.height),
                    borderRadius: '50%'
                  }
                : {
                    left: cr.x,
                    top: cr.y,
                    width: cr.width,
                    height: cr.height
                  }
            }
          />

          <div
            className={imageCropperDragAreaClasses}
            style={{
              left: cr.x,
              top: cr.y,
              width: cr.width,
              height: cr.height
            }}
            data-crop-move=""
            role="button"
            tabIndex={0}
            aria-label={labels.moveCropAreaAriaLabel}
            onPointerDown={(event) => startDrag(event, 'move')}
            onKeyDown={handleMoveKeyDown}
          />

          {guides && (
            <>
              <div
                className={imageCropperGuideClasses}
                data-guide="true"
                style={{
                  left: cr.x,
                  top: cr.y + cr.height / 3,
                  width: cr.width,
                  height: 0,
                  borderTopWidth: 1,
                  borderTopStyle: 'dashed'
                }}
              />
              <div
                className={imageCropperGuideClasses}
                data-guide="true"
                style={{
                  left: cr.x,
                  top: cr.y + (cr.height * 2) / 3,
                  width: cr.width,
                  height: 0,
                  borderTopWidth: 1,
                  borderTopStyle: 'dashed'
                }}
              />
              <div
                className={imageCropperGuideClasses}
                data-guide="true"
                style={{
                  left: cr.x + cr.width / 3,
                  top: cr.y,
                  width: 0,
                  height: cr.height,
                  borderLeftWidth: 1,
                  borderLeftStyle: 'dashed'
                }}
              />
              <div
                className={imageCropperGuideClasses}
                data-guide="true"
                style={{
                  left: cr.x + (cr.width * 2) / 3,
                  top: cr.y,
                  width: 0,
                  height: cr.height,
                  borderLeftWidth: 1,
                  borderLeftStyle: 'dashed'
                }}
              />
            </>
          )}

          <span className="sr-only" aria-live="polite">
            {formatCropSizeText(labels.cropSizeText, cr.width, cr.height)}
          </span>
          {CROP_HANDLES.map((handle) => (
            <div
              key={handle}
              className={getCropperHandleClasses(handle)}
              style={getCropperHandleStyle(handle, cr)}
              data-crop-handle={handle}
              role="button"
              tabIndex={0}
              aria-label={formatCropperResizeAriaLabel(
                labels.resizeCropAreaAriaLabel,
                getCropperHandleName(handle, labels)
              )}
              onKeyDown={(event) => {
                const next = nudgeCropHandle(
                  cr,
                  handle,
                  event.key,
                  1,
                  displayWidth,
                  displayHeight,
                  aspectRatio,
                  minWidth,
                  minHeight
                )
                if (!next) return
                event.preventDefault()
                setCropRect(next)
              }}
              onPointerDown={(event) => startDrag(event, 'resize', handle)}
            />
          ))}
        </div>
      </div>
    )
  }
)

ImageCropper.displayName = 'ImageCropper'
