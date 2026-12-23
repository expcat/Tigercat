import React, { forwardRef, useEffect, useMemo, useState } from 'react'
import type { RateProps as CoreRateProps } from '@expcat/tigercat-core'
import {
  rateBaseClasses,
  getRateStarClasses,
  rateCharacterGlyphClasses,
  rateHalfStarInnerClasses,
  rateActiveColor,
  rateInactiveColor,
  rateHoverColor,
  rateIsInlineStartHalf,
  resolveRateCount,
  rateKeyboardValue,
  starPathD,
  starViewBox,
  classNames,
  mergeTigerLocale,
  getRateLabels,
  formatRateValueText,
  sliderNormalizeValue,
  mergeAriaDescribedBy,
  readFiniteFormNumber,
  type TigerLocale,
  type TigerLocaleRate
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { useFormItemControlContext } from './FormItemContext'
import { useControlledState } from '../hooks/useControlledState'

export interface RateProps
  extends
    Omit<CoreRateProps, 'character'>,
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  value?: number
  defaultValue?: number
  onChange?: (value: number) => void
  onHoverChange?: (value: number) => void
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleRate>
  character?: React.ReactNode
}

export const Rate = forwardRef<HTMLDivElement, RateProps>(function Rate(
  {
    value,
    defaultValue = 0,
    count: countProp = 5,
    allowHalf = false,
    disabled = false,
    readOnly = false,
    size = 'md',
    allowClear = true,
    character,
    className,
    locale,
    labels: labelsOverride,
    onChange,
    onHoverChange,
    onKeyDown,
    onMouseLeave,
    'aria-label': ariaLabel,
    ...rest
  },
  ref
) {
  const config = useTigerConfig()
  const formItemControl = useFormItemControlContext()
  const formItemName = formItemControl?.name
  const formItemOnChange = formItemName ? formItemControl?.onChange : undefined
  const effectiveValue =
    value !== undefined
      ? value
      : formItemName
        ? (readFiniteFormNumber(formItemControl?.value) ?? 0)
        : undefined
  const emitChange = (next: number) => {
    onChange?.(next)
    formItemOnChange?.(next)
  }
  const [currentValue, setCurrentValue] = useControlledState({
    value: effectiveValue,
    defaultValue,
    onChange: emitChange
  })
  const [hoverValue, setHoverValue] = useState(0)
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getRateLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const count = resolveRateCount(countProp)
  const isReadOnly = readOnly
  const effectiveDisabled = Boolean(disabled || (formItemName && formItemControl?.disabled))
  const locked = effectiveDisabled || isReadOnly
  const step = allowHalf ? 0.5 : 1
  const normalized = sliderNormalizeValue(currentValue, 0, count, step)
  const displayValue = !locked && hoverValue > 0 ? hoverValue : normalized
  const isChar = character != null && character !== false
  const emptyColor = effectiveDisabled ? 'text-[var(--tiger-text-disabled)]' : rateInactiveColor
  const describedBy = mergeAriaDescribedBy(
    typeof rest['aria-describedby'] === 'string' ? rest['aria-describedby'] : undefined,
    formItemName ? formItemControl?.describedBy : undefined
  )
  const ariaLabelledby = rest['aria-labelledby']
  const labelledby =
    typeof ariaLabelledby === 'string' && ariaLabelledby.trim()
      ? ariaLabelledby
      : formItemName
        ? formItemControl?.labelId
        : undefined

  useEffect(() => {
    if (!locked || hoverValue === 0) return
    setHoverValue(0)
    onHoverChange?.(0)
  }, [locked, hoverValue, onHoverChange])

  const glyph = () =>
    isChar ? (
      <span className={rateCharacterGlyphClasses}>{character}</span>
    ) : (
      <svg viewBox={starViewBox} fill="currentColor" className="h-full w-full">
        <path d={starPathD} />
      </svg>
    )

  const hitValue = (index: number, clientX: number, el: HTMLElement) => {
    const rtl = getComputedStyle(el).direction === 'rtl'
    const half = allowHalf && rateIsInlineStartHalf(clientX, el.getBoundingClientRect(), rtl)
    return half ? index + 0.5 : index + 1
  }

  const commit = (next: number) => {
    if (locked) return
    if (effectiveValue !== undefined) {
      if (Object.is(next, effectiveValue)) return
      emitChange(next)
      return
    }
    setCurrentValue(next)
  }

  const stars = []
  for (let i = 0; i < count; i++) {
    const full = displayValue >= i + 1
    const half = allowHalf && !full && displayValue >= i + 0.5
    const isHovering = !locked && hoverValue > 0
    const colorClass = full || half ? (isHovering ? rateHoverColor : rateActiveColor) : emptyColor

    const content = half ? (
      <>
        <span className={classNames('absolute inset-0', emptyColor)}>{glyph()}</span>
        <span
          className={classNames(
            rateHalfStarInnerClasses,
            isHovering ? rateHoverColor : rateActiveColor
          )}>
          {glyph()}
        </span>
      </>
    ) : (
      <span className={colorClass}>{glyph()}</span>
    )

    stars.push(
      <span
        key={i}
        className={getRateStarClasses(size, Boolean(isChar), locked)}
        aria-hidden="true"
        onClick={(e) => {
          if (locked) return
          const val = hitValue(i, e.clientX, e.currentTarget)
          commit(allowClear && val === normalized ? 0 : val)
          e.currentTarget.parentElement?.focus()
        }}
        onMouseMove={(e) => {
          if (locked) return
          const val = hitValue(i, e.clientX, e.currentTarget)
          if (val !== hoverValue) {
            setHoverValue(val)
            onHoverChange?.(val)
          }
        }}>
        {content}
      </span>
    )
  }

  const valueText = formatRateValueText(labels.valueText, normalized, mergedLocale?.locale)

  return (
    <div
      ref={ref}
      className={classNames(rateBaseClasses, className)}
      role="slider"
      aria-label={labelledby ? undefined : (ariaLabel ?? labels.ariaLabel)}
      aria-valuemin={0}
      aria-valuemax={count}
      aria-valuenow={normalized}
      aria-valuetext={valueText}
      aria-disabled={effectiveDisabled || undefined}
      aria-readonly={isReadOnly || undefined}
      aria-orientation="horizontal"
      tabIndex={effectiveDisabled ? -1 : 0}
      {...rest}
      id={rest.id ?? (formItemName ? formItemControl?.id : undefined)}
      aria-labelledby={labelledby}
      aria-describedby={describedBy}
      aria-required={
        rest['aria-required'] ?? (formItemName && formItemControl?.required ? true : undefined)
      }
      onBlur={(event) => {
        rest.onBlur?.(event)
        if (formItemName) formItemControl?.onBlur?.()
      }}
      onMouseLeave={(event) => {
        onMouseLeave?.(event)
        if (event.defaultPrevented || (locked && hoverValue === 0)) return
        setHoverValue(0)
        onHoverChange?.(0)
      }}
      onKeyDown={(e) => {
        onKeyDown?.(e)
        if (e.defaultPrevented || effectiveDisabled) return
        const rtl = getComputedStyle(e.currentTarget).direction === 'rtl'
        const next = rateKeyboardValue(e.key, normalized, count, step, rtl)
        if (next == null) return
        e.preventDefault()
        commit(next)
      }}>
      {stars}
    </div>
  )
})
