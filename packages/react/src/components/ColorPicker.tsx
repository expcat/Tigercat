import React, {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useImperativeHandle,
  useLayoutEffect,
  useMemo,
  useRef,
  useState
} from 'react'
import type {
  ColorFormat,
  ColorPickerProps as CoreColorPickerProps,
  ColorPickerRef,
  FloatingPlacement,
  HsvaColor,
  InputStatus
} from '@expcat/tigercat-core'
import {
  applyColorPickerAlpha,
  applyColorPickerHue,
  classNames,
  COLOR_PICKER_PRESET_COLUMNS,
  colorPickerBaseClasses,
  colorPickerCheckerboardStyle,
  colorPickerChromeLabelClasses,
  colorPickerClearButtonClasses,
  colorPickerFieldClasses,
  colorPickerHueTrackStyle,
  colorPickerInputClasses,
  colorPickerPanelClasses,
  colorPickerPreviewClasses,
  colorPickerSliderTrackClasses,
  colorPickerSvPlaneClasses,
  colorPickerSvThumbClasses,
  colorPickerTriggerSwatchClasses,
  colorPickerValueClasses,
  commitPresetColor,
  createDocumentDragSession,
  cssColorFromHsva,
  DEFAULT_COLOR_PICKER_HSVA,
  describeColorPickerValue,
  formatHsva,
  getColorPickerAlphaTrackStyle,
  getColorPickerFormatLabel,
  getColorPickerLabels,
  getColorPickerSvPlaneStyle,
  getColorPickerTriggerClasses,
  hsvaFromSvPointer,
  isColorPickerEmpty,
  mergeAriaDescribedBy,
  mergeHsvaHue,
  mergeTigerLocale,
  nudgeColorPickerSv,
  parseColorToHsva,
  selectDoneActionClasses,
  selectDoneButtonClasses,
  SHAKE_CLASS,
  runShakeAnimation,
  submittedColorPickerValue
} from '@expcat/tigercat-core'
import {
  renderOverlayPortal,
  useAnchoredOverlay,
  useBodyScrollLock,
  useFocusTrap
} from '../utils/overlay'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'
import { FormItemControlProvider, useFormItemControlContext } from './FormItemContext'
import { ColorSwatch } from './ColorSwatch'

export interface ColorPickerProps
  extends
    CoreColorPickerProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreColorPickerProps | 'onChange'> {
  value?: string | null
  defaultValue?: string | null
  onChange?: (value: string | null) => void
  onOpenChange?: (open: boolean) => void
  onBlur?: React.FocusEventHandler<HTMLElement>
  style?: React.CSSProperties
  'aria-describedby'?: string
  'aria-labelledby'?: string
}

export type { ColorPickerRef, ColorFormat }

function isSliderCommitKey(key: string): boolean {
  return key.startsWith('Arrow') || key === 'Home' || key === 'End'
}

export const ColorPicker = forwardRef<ColorPickerRef, ColorPickerProps>(
  function ColorPicker(props, ref) {
    const {
      value,
      defaultValue,
      disabled = false,
      readOnly = false,
      size = 'md',
      showAlpha = false,
      format = 'hex',
      presets,
      className,
      locale,
      labels: labelsOverride,
      open,
      defaultOpen = false,
      clearable = true,
      closeOnSelect = true,
      name,
      id,
      status: statusProp,
      placement = 'bottom-start' as FloatingPlacement,
      offset = 4,
      dropdownClassName,
      getPopupContainer,
      onChange,
      onOpenChange,
      onBlur,
      style,
      ...rest
    } = props

    const config = useTigerConfig()
    const formItemControl = useFormItemControlContext()
    const mergedLocale = useMemo(
      () => mergeTigerLocale(config.locale, locale),
      [config.locale, locale]
    )
    const labels = useMemo(
      () => getColorPickerLabels(mergedLocale, labelsOverride),
      [mergedLocale, labelsOverride]
    )
    const effectiveDisabled = Boolean(disabled || formItemControl?.disabled)
    const status: InputStatus = statusProp ?? formItemControl?.status ?? 'default'
    const effectiveId = id ?? formItemControl?.id
    const effectiveName = name ?? formItemControl?.name
    const describedBy = mergeAriaDescribedBy(
      typeof props['aria-describedby'] === 'string' ? props['aria-describedby'] : undefined,
      formItemControl?.describedBy
    )
    const labelledby =
      typeof props['aria-labelledby'] === 'string' && props['aria-labelledby'].trim()
        ? props['aria-labelledby']
        : formItemControl?.labelId
    const externalValue =
      value !== undefined ? value : (formItemControl?.value as string | null | undefined)

    const [source, setValue] = useControlledState<string | null>({
      value: externalValue,
      defaultValue: defaultValue ?? null,
      onChange: (next) => {
        onChange?.(next)
        formItemControl?.onChange?.(next)
      }
    })
    const [isOpen, setOpen] = useControlledState({
      value: open,
      defaultValue: defaultOpen,
      onChange: onOpenChange
    })

    const initialDescribed = describeColorPickerValue(source, format, showAlpha)
    const [baseHsva, setBaseHsva] = useState<HsvaColor | null>(initialDescribed.hsva)
    const [previewHsva, setPreviewHsva] = useState<HsvaColor | null>(null)
    const previewRef = useRef<HsvaColor | null>(null)
    const textDirtyRef = useRef(false)
    const [inputValue, setInputValue] = useState(initialDescribed.text)
    const [inputInvalid, setInputInvalid] = useState(initialDescribed.invalid)
    const editingHsva = previewHsva ?? baseHsva ?? DEFAULT_COLOR_PICKER_HSVA
    const editingRef = useRef(editingHsva)
    editingRef.current = editingHsva

    const rootRef = useRef<HTMLDivElement>(null)
    const triggerRef = useRef<HTMLButtonElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    const svRef = useRef<HTMLDivElement>(null)
    const dragSessionRef = useRef<{ dispose: () => void } | null>(null)
    const sliderDragRef = useRef<{
      input: HTMLInputElement
      pointerId: number
      cancelled: boolean
    } | null>(null)
    const instanceId = useId()
    const panelId = `${instanceId}-panel`
    const inputErrorId = `${instanceId}-error`

    const setPreview = useCallback((next: HsvaColor | null) => {
      previewRef.current = next
      setPreviewHsva(next)
    }, [])

    const cancelDrag = useCallback(() => {
      dragSessionRef.current?.dispose()
      dragSessionRef.current = null
      if (sliderDragRef.current) sliderDragRef.current.cancelled = true
      setPreview(null)
    }, [setPreview])

    const overlay = useAnchoredOverlay({
      enabled: isOpen,
      referenceRef: triggerRef,
      floatingRef: panelRef,
      containerRef: rootRef,
      placement,
      offset,
      layout: 'fullscreen-sm',
      dismissOnOutside: true,
      dismissOnEscape: true,
      restoreFocusOnDismiss: true,
      getContainer: getPopupContainer,
      onDismiss: () => {
        cancelDrag()
        setOpen(false)
        window.setTimeout(() => triggerRef.current?.focus({ preventScroll: true }), 0)
      }
    })

    useBodyScrollLock({ enabled: isOpen })
    useFocusTrap({ enabled: isOpen, containerRef: panelRef, inert: true, sharedScrollLock: true })

    useEffect(() => {
      if (textDirtyRef.current && isColorPickerEmpty(source)) return
      const { hsva, text, invalid } = describeColorPickerValue(source, format, showAlpha)
      setBaseHsva((previous) => (hsva ? mergeHsvaHue(previous, hsva) : null))
      setInputValue(text)
      setInputInvalid(invalid)
      textDirtyRef.current = false
    }, [source, format, showAlpha])

    useEffect(() => {
      if (status === 'error') runShakeAnimation(rootRef.current)
    }, [status, formItemControl?.shakeTrigger])

    useEffect(() => {
      if (!isOpen) return
      const plane = svRef.current
      plane?.focus()
    }, [isOpen])

    useEffect(() => {
      return () => dragSessionRef.current?.dispose()
    }, [])

    useLayoutEffect(() => {
      if (!isOpen || effectiveDisabled || readOnly) cancelDrag()
    }, [cancelDrag, effectiveDisabled, isOpen, readOnly])

    const setOpenSafe = useCallback(
      (next: boolean) => {
        if (effectiveDisabled) return
        setOpen(next)
      },
      [effectiveDisabled, setOpen]
    )

    useImperativeHandle(
      ref,
      () => ({
        focus: () => triggerRef.current?.focus(),
        open: () => setOpenSafe(true),
        close: () => setOpenSafe(false)
      }),
      [setOpenSafe]
    )

    function writeCommitted(next: string | null) {
      if (effectiveDisabled || readOnly) return
      const current = source ?? null
      if (current === next) return
      if (isColorPickerEmpty(current) && (next == null || next === '')) return
      setValue(next)
    }

    function previewHsvaValue(next: HsvaColor) {
      if (!effectiveDisabled && !readOnly) setPreview(next)
    }

    function commitHsva(next: HsvaColor) {
      if (effectiveDisabled || readOnly) return
      const color = formatHsva(next, format, showAlpha)
      setPreview(null)
      textDirtyRef.current = false
      setInputInvalid(false)
      if (externalValue === undefined) {
        setBaseHsva(next)
        setInputValue(color)
      }
      writeCommitted(color)
    }
    const commitHsvaRef = useRef(commitHsva)
    commitHsvaRef.current = commitHsva

    function commitTextDraft() {
      if (effectiveDisabled || readOnly) return
      const parsed = parseColorToHsva(inputValue)
      if (parsed) {
        commitHsva(mergeHsvaHue(baseHsva, parsed))
        return
      }
      const invalid = inputValue.trim() !== ''
      textDirtyRef.current = invalid
      setInputInvalid(invalid)
      setPreview(null)
      setBaseHsva(null)
      writeCommitted(null)
    }

    const submittedValue = submittedColorPickerValue(source)
    const paintableHsva = submittedValue ? baseHsva : null
    const displayedHsva = previewHsva ?? paintableHsva
    const displayColor = paintableHsva ? cssColorFromHsva(paintableHsva, showAlpha) : ''
    const previewColor = previewHsva ? cssColorFromHsva(previewHsva, showAlpha) : displayColor
    const hasValue = paintableHsva != null
    const showClear = Boolean(clearable && hasValue && !effectiveDisabled && !readOnly)

    function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
      if (effectiveDisabled) return
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault()
        setOpenSafe(!isOpen)
      } else if (event.key === 'Escape' && isOpen) {
        event.preventDefault()
        setOpenSafe(false)
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && showClear) {
        event.preventDefault()
        handleClear()
      }
    }

    function handleFocusOut(event: React.FocusEvent<HTMLElement>) {
      const next = event.relatedTarget as Node | null
      if (
        (rootRef.current && next && rootRef.current.contains(next)) ||
        (panelRef.current && next && panelRef.current.contains(next))
      ) {
        return
      }
      formItemControl?.onBlur?.()
      onBlur?.(event)
    }

    function startSvDrag(event: React.PointerEvent<HTMLDivElement>) {
      if (effectiveDisabled || readOnly) return
      event.preventDefault()
      const { currentTarget: plane, clientX, clientY, pointerId } = event
      const apply = (clientX: number, clientY: number) => {
        previewHsvaValue(
          hsvaFromSvPointer(
            clientX,
            clientY,
            plane.getBoundingClientRect(),
            editingRef.current.h,
            editingRef.current.a
          )
        )
      }
      apply(clientX, clientY)
      dragSessionRef.current?.dispose()
      dragSessionRef.current = createDocumentDragSession({
        startX: clientX,
        startY: clientY,
        pointerId,
        pointerTarget: plane,
        dragThreshold: 0,
        onMove: (payload) => apply(payload.currentX, payload.currentY),
        onEnd: ({ cancelled }) => {
          dragSessionRef.current = null
          if (cancelled) setPreview(null)
          else if (previewRef.current) commitHsvaRef.current(previewRef.current)
        }
      })
    }

    function handleSvKeyDown(event: React.KeyboardEvent<HTMLDivElement>) {
      if (readOnly) return
      const step = event.shiftKey ? 10 : 2
      const current = editingRef.current
      let next: HsvaColor | null = null
      if (event.key === 'ArrowRight') next = nudgeColorPickerSv(current, step, 0)
      else if (event.key === 'ArrowLeft') next = nudgeColorPickerSv(current, -step, 0)
      else if (event.key === 'ArrowUp') next = nudgeColorPickerSv(current, 0, step)
      else if (event.key === 'ArrowDown') next = nudgeColorPickerSv(current, 0, -step)
      if (!next) return
      event.preventDefault()
      commitHsva(next)
    }

    function handleInputChange(event: React.ChangeEvent<HTMLInputElement>) {
      if (readOnly) return
      const raw = event.target.value
      textDirtyRef.current = true
      setInputValue(raw)
      setInputInvalid(raw.trim() !== '' && parseColorToHsva(raw) == null)
    }

    function handleTextKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
      if (event.key !== 'Enter') return
      event.preventDefault()
      commitTextDraft()
    }

    function handlePreset(color: string) {
      if (readOnly) return
      const formatted = commitPresetColor(color, editingRef.current, format, showAlpha)
      if (!formatted) return
      const next = parseColorToHsva(formatted)
      if (!next) return
      commitHsva(next)
      if (closeOnSelect) setOpenSafe(false)
    }

    function handleClear() {
      textDirtyRef.current = false
      setInputInvalid(false)
      setInputValue('')
      setBaseHsva(null)
      setPreview(null)
      writeCommitted(null)
    }

    function renderSlider(kind: 'hue' | 'alpha') {
      const hue = kind === 'hue'
      const label = labels[kind]
      const position = (color: HsvaColor) => Math.round(hue ? color.h : color.a * 100)

      function edit(input: HTMLInputElement, commit: boolean) {
        const drag = sliderDragRef.current
        // A native range can still send input or a release after cancellation.
        if (drag?.input === input && drag.cancelled) {
          input.value = String(position(baseHsva ?? DEFAULT_COLOR_PICKER_HSVA))
          return
        }
        const current = previewRef.current ?? editingRef.current
        const raw = Number(input.value)
        const next = hue
          ? applyColorPickerHue(current, raw)
          : applyColorPickerAlpha(current, raw / 100)
        if (commit) {
          sliderDragRef.current = null
          commitHsva(next)
        } else {
          previewHsvaValue(next)
        }
      }

      return (
        <div className={colorPickerFieldClasses}>
          <label className={colorPickerChromeLabelClasses}>{label}</label>
          <input
            type="range"
            min={0}
            max={hue ? 360 : 100}
            value={position(editingHsva)}
            className={colorPickerSliderTrackClasses}
            style={hue ? colorPickerHueTrackStyle : getColorPickerAlphaTrackStyle(editingHsva)}
            aria-label={label}
            aria-readonly={readOnly || undefined}
            disabled={effectiveDisabled}
            onPointerDown={({ currentTarget, pointerId }) => {
              if (effectiveDisabled || readOnly) return
              sliderDragRef.current = { input: currentTarget, pointerId, cancelled: false }
            }}
            onPointerCancel={({ pointerId }) => {
              if (sliderDragRef.current?.pointerId === pointerId) cancelDrag()
            }}
            onChange={(event) => edit(event.currentTarget, false)}
            onPointerUp={(event) => edit(event.currentTarget, true)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') cancelDrag()
              else if (isSliderCommitKey(event.key)) sliderDragRef.current = null
            }}
            onKeyUp={(event) => {
              if (isSliderCommitKey(event.key)) edit(event.currentTarget, true)
            }}
          />
        </div>
      )
    }

    const triggerSwatchStyle: React.CSSProperties = {
      ...colorPickerCheckerboardStyle,
      backgroundColor: hasValue ? displayColor : undefined
    }
    if (hasValue) {
      triggerSwatchStyle.boxShadow = `inset 0 0 0 999px ${displayColor}`
    }

    const svStyle = {
      ...getColorPickerSvPlaneStyle(editingHsva.h)
    }
    const panel = isOpen ? (
      <div
        ref={panelRef}
        id={panelId}
        role="dialog"
        aria-modal="true"
        aria-label={labels.panelTitle}
        className={classNames(colorPickerPanelClasses, overlay.floatingClasses, dropdownClassName)}
        style={overlay.floatingStyles}
        data-positioned={overlay.positioned}
        data-tiger-colorpicker-panel=""
        onBlur={handleFocusOut}>
        <div className="flex min-w-0 items-center justify-between gap-2">
          <span className="text-xs font-medium text-[var(--tiger-text)]">{labels.panelTitle}</span>
          {showClear ? (
            <button
              type="button"
              className={colorPickerClearButtonClasses}
              data-tiger-colorpicker-clear=""
              onClick={handleClear}>
              {labels.clear}
            </button>
          ) : null}
        </div>

        <div
          ref={svRef}
          className={colorPickerSvPlaneClasses}
          style={svStyle}
          role="slider"
          tabIndex={effectiveDisabled ? -1 : 0}
          aria-label={`${labels.saturation}, ${labels.brightness}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(editingHsva.s)}
          aria-valuetext={`${labels.saturation} ${Math.round(editingHsva.s)}, ${labels.brightness} ${Math.round(editingHsva.v)}`}
          aria-readonly={readOnly || undefined}
          data-tiger-colorpicker-sv=""
          onPointerDown={startSvDrag}
          onKeyDown={handleSvKeyDown}>
          <span
            className={colorPickerSvThumbClasses}
            style={{ left: `${editingHsva.s}%`, top: `${100 - editingHsva.v}%` }}
            aria-hidden="true"
          />
        </div>

        {renderSlider('hue')}
        {showAlpha ? renderSlider('alpha') : null}

        <div className={colorPickerFieldClasses}>
          <label className={classNames(colorPickerChromeLabelClasses, 'uppercase')}>
            {getColorPickerFormatLabel(format, labels)}
          </label>
          <input
            type="text"
            className={classNames(
              colorPickerInputClasses,
              inputInvalid && 'border-[var(--tiger-error)]'
            )}
            value={inputValue}
            aria-label={labels.value}
            aria-invalid={inputInvalid || undefined}
            aria-describedby={inputInvalid ? inputErrorId : undefined}
            disabled={effectiveDisabled}
            readOnly={readOnly}
            onChange={handleInputChange}
            onBlur={commitTextDraft}
            onKeyDown={handleTextKeyDown}
          />
          {inputInvalid ? (
            <p id={inputErrorId} className="text-xs text-[var(--tiger-error)]" aria-live="polite">
              {labels.invalidValueText}
            </p>
          ) : null}
        </div>

        <div className="flex min-w-0 items-center gap-2">
          <div
            className={colorPickerPreviewClasses}
            style={{
              ...colorPickerCheckerboardStyle,
              boxShadow: previewColor ? `inset 0 0 0 999px ${previewColor}` : undefined
            }}
            role="img"
            aria-hidden="true"
          />
          <span className={colorPickerValueClasses}>
            {displayedHsva ? formatHsva(displayedHsva, format, showAlpha) : ''}
          </span>
        </div>

        {presets && presets.length > 0 ? (
          <FormItemControlProvider value={null}>
            <ColorSwatch
              colors={presets}
              value={hasValue ? formatHsva(paintableHsva!, format, showAlpha) : undefined}
              columns={Math.min(COLOR_PICKER_PRESET_COLUMNS, presets.length)}
              size="sm"
              readOnly={readOnly}
              ariaLabel={labels.swatches}
              onChange={(color) => handlePreset(color)}
            />
          </FormItemControlProvider>
        ) : null}

        <div className={selectDoneActionClasses}>
          <button
            type="button"
            className={selectDoneButtonClasses}
            onClick={() => setOpenSafe(false)}>
            {labels.done}
          </button>
        </div>
      </div>
    ) : null

    return (
      <div
        {...rest}
        ref={rootRef}
        className={classNames(colorPickerBaseClasses, className, status === 'error' && SHAKE_CLASS)}
        style={style}
        onBlur={handleFocusOut}>
        {effectiveName ? (
          <input
            type="hidden"
            name={effectiveName}
            value={submittedValue}
            disabled={effectiveDisabled || undefined}
          />
        ) : null}
        <button
          ref={triggerRef}
          type="button"
          id={effectiveId}
          className={getColorPickerTriggerClasses(size, effectiveDisabled, status)}
          data-tiger-colorpicker-trigger=""
          aria-label={labelledby ? undefined : labels.trigger}
          aria-labelledby={labelledby}
          aria-describedby={describedBy}
          title={labels.trigger}
          aria-haspopup="dialog"
          aria-expanded={isOpen}
          aria-controls={panelId}
          aria-invalid={status === 'error' ? true : undefined}
          aria-required={formItemControl?.required || undefined}
          disabled={effectiveDisabled}
          onClick={() => setOpenSafe(!isOpen)}
          onKeyDown={handleTriggerKeyDown}>
          <span className={colorPickerTriggerSwatchClasses} style={triggerSwatchStyle} />
        </button>
        {renderOverlayPortal(panel, overlay.target)}
      </div>
    )
  }
)

export default ColorPicker
