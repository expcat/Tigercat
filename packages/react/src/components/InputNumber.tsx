import React, { useState, useCallback, useMemo, useRef, useEffect, forwardRef } from 'react'
import {
  classNames,
  shouldSubmitNativeField,
  getInputNumberWrapperClasses,
  getInputNumberSizeClasses,
  getInputNumberInputClasses,
  getInputNumberStepButtonClasses,
  getInputNumberSideButtonClasses,
  inputNumberControlsRightClasses,
  inputNumberUpIconPathD,
  inputNumberDownIconPathD,
  inputNumberMinusIconPathD,
  inputNumberPlusIconPathD,
  isAtMin,
  isAtMax,
  isImeCompositionEvent,
  formatInputNumberDisplay,
  formatInputNumberEditingDisplay,
  parseInputNumberValue,
  parseInputNumberModel,
  commitInputNumberModel,
  stepInputNumberModel,
  addDecimalString,
  getInputNumberKeyboardNextValue,
  resolveInputNumberControlsLayout,
  createRafRepeatActionController,
  mergeAriaDescribedBy,
  runShakeAnimation,
  SHAKE_CLASS,
  TIGER_CHROME_ATTR,
  getInputNumberLabels,
  type InputNumberProps as CoreInputNumberProps
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'
import { useInputGroupContext } from './InputGroup'
import { useFormItemControlContext } from './FormItemContext'

export interface InputNumberProps
  extends
    CoreInputNumberProps,
    Omit<
      React.InputHTMLAttributes<HTMLInputElement>,
      | 'size'
      | 'value'
      | 'defaultValue'
      | 'onChange'
      | 'onFocus'
      | 'onBlur'
      | 'min'
      | 'max'
      | 'step'
      | 'readOnly'
    > {
  onChange?: (value: number | string | null) => void
  onFocus?: (e: React.FocusEvent<HTMLInputElement>) => void
  onBlur?: (e: React.FocusEvent<HTMLInputElement>) => void
  className?: string
  readOnly?: boolean
  /** @internal */
  _shakeTrigger?: number
}

function numericInputNumber(value: number | string | null | undefined): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value === 'string') return parseInputNumberValue(value)
  return null
}

export const InputNumber = forwardRef<HTMLInputElement, InputNumberProps>(function InputNumber(
  {
    value: controlledValue,
    defaultValue,
    size,
    status: statusProp,
    min = -Infinity,
    max = Infinity,
    step = 1,
    precision,
    disabled = false,
    readOnly = false,
    placeholder,
    name,
    id,
    keyboard = true,
    controls = true,
    controlsPosition = 'right',
    formatter,
    parser,
    snapToStep = false,
    autoFocus = false,
    incrementAriaLabel,
    decrementAriaLabel,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    className,
    style,
    _shakeTrigger: shakeTriggerProp,
    ...rest
  },
  ref
) {
  const inputGroup = useInputGroupContext()
  const formItemControl = useFormItemControlContext()
  const config = useTigerConfig()
  const labels = getInputNumberLabels(config.locale, {
    incrementAriaLabel,
    decrementAriaLabel
  })
  const inGroup = inputGroup != null
  const effectiveSize = size ?? inputGroup?.size ?? 'md'
  const status = statusProp ?? formItemControl?.status ?? 'default'
  const shakeTrigger = shakeTriggerProp ?? formItemControl?.shakeTrigger
  const effectiveDisabled = Boolean(disabled) || Boolean(formItemControl?.disabled)
  const isReadOnly = readOnly
  const stepDisabled = effectiveDisabled || isReadOnly
  const effectiveId = id ?? formItemControl?.id
  const effectiveName = name ?? formItemControl?.name
  const formBoundValue = formItemControl?.value
  const readStored = (raw: unknown): number | string | null => {
    if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null
    if (typeof raw === 'string') return raw === '' ? null : parseInputNumberModel(raw)
    return null
  }
  const resolvedValue =
    controlledValue !== undefined
      ? readStored(controlledValue)
      : formItemControl?.name
        ? readStored(formBoundValue)
        : undefined

  const inputRef = useRef<HTMLInputElement>(null)
  const wrapperRef = useRef<HTMLDivElement>(null)
  const mountedRef = useRef(false)
  const focusedRef = useRef(false)
  const repeatControllerRef = useRef(createRafRepeatActionController())
  const repeatValueRef = useRef<number | string | null>(null)
  const suppressNextClickRef = useRef(false)
  const [focused, setFocused] = useState(false)
  const [currentValue, setValue] = useControlledState<number | string | null>({
    value: resolvedValue,
    defaultValue: readStored(defaultValue),
    onChange
  })
  const [displayDirty, setDisplayDirty] = useState(false)

  const setInputRefs = (node: HTMLInputElement | null) => {
    inputRef.current = node
    if (typeof ref === 'function') ref(node)
    else if (ref) ref.current = node
  }

  const toDisplayValue = useCallback(
    (val: number | string | null | undefined, editing: boolean): string => {
      if (typeof val === 'string') {
        return precision !== undefined ? addDecimalString(val, 0, precision) : val
      }
      return editing
        ? formatInputNumberEditingDisplay(val, precision)
        : formatInputNumberDisplay(val, { formatter, precision })
    },
    [formatter, precision]
  )
  const [displayValue, setDisplayValue] = useState(() => toDisplayValue(currentValue, false))

  const parseValue = (text: string): number | string | null =>
    parser ? parseInputNumberValue(text, { parser }) : parseInputNumberModel(text)

  // Empty text and a lone minus sign are skipped by the custom parser.
  const hasCustomDraft = parser && displayDirty && displayValue !== '' && displayValue !== '-'
  const defaultDraft = useMemo(
    () => (displayDirty && !parser ? parseInputNumberModel(displayValue) : null),
    [displayDirty, displayValue, parser]
  )
  const stepBaseValue = defaultDraft ?? currentValue

  const readStepBase = (): number | string | null => {
    if (hasCustomDraft) {
      const parsed = parseValue(displayValue)
      if (Number.isFinite(parsed)) return parsed
    }
    return stepBaseValue
  }

  useEffect(() => {
    focusedRef.current = focused
  }, [focused])

  useEffect(() => {
    if (displayDirty) return
    setDisplayValue(toDisplayValue(currentValue, focused))
  }, [currentValue, focused, toDisplayValue, displayDirty])

  useEffect(() => () => repeatControllerRef.current.stop(), [])

  useEffect(() => {
    if (effectiveDisabled || isReadOnly) repeatControllerRef.current.stop()
  }, [effectiveDisabled, isReadOnly])

  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true
      return
    }
    if (status === 'error') runShakeAnimation(wrapperRef.current)
  }, [status, shakeTrigger])

  const commit = (
    raw: number | string | null,
    nextFocused = focusedRef.current
  ): number | string | null => {
    const { value: next, changed } = commitInputNumberModel(raw, currentValue, {
      min,
      max,
      precision,
      step,
      snapToStep
    })
    setDisplayDirty(false)
    if (changed) {
      setValue(next)
      formItemControl?.onChange?.(next)
    }
    setDisplayValue(toDisplayValue(resolvedValue !== undefined ? currentValue : next, nextFocused))
    return next
  }

  const handleStep = (
    direction: 'up' | 'down',
    baseValue: number | string | null
  ): number | string | null => {
    if (stepDisabled) return baseValue
    return commit(stepInputNumberModel(baseValue, step, direction, min, max, precision))
  }

  const readButtonStepBase = (direction: 'up' | 'down'): number | string | null | undefined => {
    if (stepDisabled) return undefined
    const baseValue = readStepBase()
    const baseNumber = numericInputNumber(baseValue)
    if (direction === 'down' ? isAtMin(baseNumber, min) : isAtMax(baseNumber, max)) return undefined
    return baseValue
  }

  const handleStepClick = (direction: 'up' | 'down') => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false
      return
    }
    const baseValue = readButtonStepBase(direction)
    if (baseValue !== undefined) handleStep(direction, baseValue)
  }

  const focusInput = () => {
    inputRef.current?.focus()
  }

  const startStepRepeat = (direction: 'up' | 'down') => {
    return (event: React.PointerEvent<HTMLButtonElement>) => {
      event.preventDefault()
      suppressNextClickRef.current = true
      const initialValue = readButtonStepBase(direction)
      if (initialValue === undefined) return

      focusInput()
      repeatValueRef.current = initialValue
      repeatControllerRef.current.start(() => {
        const baseValue = repeatValueRef.current
        const nextValue = handleStep(direction, baseValue)
        repeatValueRef.current = nextValue
        if (nextValue === baseValue) repeatControllerRef.current.stop()
      })
    }
  }

  const stopStepRepeat = () => {
    repeatControllerRef.current.stop()
  }

  const handleInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    setDisplayDirty(true)
    setDisplayValue(e.target.value)
  }

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    commit(parseValue(displayValue), false)
    setFocused(false)
    formItemControl?.onBlur?.()
    onBlur?.(e)
  }

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setDisplayDirty(false)
    setFocused(true)
    setDisplayValue(toDisplayValue(currentValue, true))
    onFocus?.(e)
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (isImeCompositionEvent(e.nativeEvent)) {
      onKeyDown?.(e)
      return
    }
    const { key } = e
    if (key === 'Enter') {
      commit(parseValue(displayValue))
    } else if (keyboard && !stepDisabled) {
      const isStep =
        key === 'ArrowUp' || key === 'ArrowDown' || key === 'PageUp' || key === 'PageDown'
      const next = getInputNumberKeyboardNextValue(key, isStep ? readStepBase() : currentValue, {
        min,
        max,
        step,
        precision
      })
      if (next !== undefined) {
        e.preventDefault()
        commit(next)
      }
    }
    onKeyDown?.(e)
  }

  const stepBaseNumber = hasCustomDraft ? null : numericInputNumber(stepBaseValue)
  const atMin = isAtMin(stepBaseNumber, min)
  const atMax = isAtMax(stepBaseNumber, max)
  const layout = resolveInputNumberControlsLayout(controls, controlsPosition)

  const wrapperClasses = useMemo(
    () =>
      classNames(
        getInputNumberWrapperClasses({
          disabled: effectiveDisabled,
          inGroup,
          status
        }),
        getInputNumberSizeClasses(effectiveSize),
        className
      ),
    [effectiveDisabled, inGroup, status, effectiveSize, className]
  )

  const inputClasses = useMemo(
    () => getInputNumberInputClasses(effectiveSize, layout),
    [effectiveSize, layout]
  )

  const valueText =
    currentValue == null
      ? labels.emptyAriaValueText
      : formatter
        ? formatter(numericInputNumber(currentValue) ?? undefined)
        : String(currentValue)

  const describedBy = mergeAriaDescribedBy(
    typeof rest['aria-describedby'] === 'string' ? rest['aria-describedby'] : undefined,
    formItemControl?.describedBy
  )

  return (
    <div
      ref={wrapperRef}
      className={wrapperClasses}
      style={style}
      {...{ [TIGER_CHROME_ATTR]: '' }}
      onAnimationEnd={() => wrapperRef.current?.classList.remove(SHAKE_CLASS)}>
      {layout === 'both' && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          aria-label={labels.decrementAriaLabel}
          className={getInputNumberSideButtonClasses('start', stepDisabled || atMin)}
          disabled={stepDisabled || atMin}
          onPointerDown={startStepRepeat('down')}
          onPointerUp={stopStepRepeat}
          onPointerLeave={stopStepRepeat}
          onPointerCancel={stopStepRepeat}
          onClick={() => handleStepClick('down')}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
            aria-hidden="true">
            <path d={inputNumberMinusIconPathD} />
          </svg>
        </button>
      )}

      <input
        {...rest}
        ref={setInputRefs}
        type="text"
        inputMode="decimal"
        role="spinbutton"
        autoFocus={autoFocus}
        aria-valuemin={min === -Infinity ? undefined : min}
        aria-valuemax={max === Infinity ? undefined : max}
        aria-valuenow={numericInputNumber(currentValue) ?? undefined}
        aria-valuetext={valueText}
        aria-invalid={status === 'error' ? true : undefined}
        aria-required={rest['aria-required'] ?? (formItemControl?.required || undefined)}
        aria-describedby={describedBy}
        className={inputClasses}
        value={displayValue}
        placeholder={placeholder}
        disabled={effectiveDisabled}
        readOnly={isReadOnly}
        id={effectiveId}
        aria-labelledby={
          typeof rest['aria-label'] === 'string'
            ? undefined
            : typeof rest['aria-labelledby'] === 'string'
              ? rest['aria-labelledby']
              : formItemControl?.labelId
        }
        onChange={handleInput}
        onBlur={handleBlur}
        onFocus={handleFocus}
        onKeyDown={handleKeyDown}
      />

      {layout === 'both' && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          aria-label={labels.incrementAriaLabel}
          className={getInputNumberSideButtonClasses('end', stepDisabled || atMax)}
          disabled={stepDisabled || atMax}
          onPointerDown={startStepRepeat('up')}
          onPointerUp={stopStepRepeat}
          onPointerLeave={stopStepRepeat}
          onPointerCancel={stopStepRepeat}
          onClick={() => handleStepClick('up')}>
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            className="w-4 h-4"
            aria-hidden="true">
            <path d={inputNumberPlusIconPathD} />
          </svg>
        </button>
      )}

      {shouldSubmitNativeField({ name: effectiveName, disabled: effectiveDisabled }) ? (
        <input
          type="hidden"
          name={effectiveName}
          value={currentValue == null ? '' : String(currentValue)}
        />
      ) : null}

      {layout === 'end' && (
        <div className={inputNumberControlsRightClasses}>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            aria-label={labels.incrementAriaLabel}
            className={getInputNumberStepButtonClasses('up', stepDisabled || atMax)}
            disabled={stepDisabled || atMax}
            onPointerDown={startStepRepeat('up')}
            onPointerUp={stopStepRepeat}
            onPointerLeave={stopStepRepeat}
            onPointerCancel={stopStepRepeat}
            onClick={() => handleStepClick('up')}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-3 h-3"
              aria-hidden="true">
              <path d={inputNumberUpIconPathD} />
            </svg>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-hidden="true"
            aria-label={labels.decrementAriaLabel}
            className={getInputNumberStepButtonClasses('down', stepDisabled || atMin)}
            disabled={stepDisabled || atMin}
            onPointerDown={startStepRepeat('down')}
            onPointerUp={stopStepRepeat}
            onPointerLeave={stopStepRepeat}
            onPointerCancel={stopStepRepeat}
            onClick={() => handleStepClick('down')}>
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="w-3 h-3"
              aria-hidden="true">
              <path d={inputNumberDownIconPathD} />
            </svg>
          </button>
        </div>
      )}
    </div>
  )
})

InputNumber.displayName = 'InputNumber'
