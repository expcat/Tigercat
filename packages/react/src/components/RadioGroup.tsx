import React, { Children, useCallback, useId, useMemo, useState } from 'react'
import {
  coerceChoiceFormValue,
  collectRadioGroupInputs,
  getChoiceGroupClasses,
  getElementTextDirection,
  getRadioGroupKeyboardNextIndex,
  markFormItemGroupControl,
  resolveFormItemSeed,
  mergeAriaDescribedBy,
  type ChoiceGroupDirection,
  type ComponentSize,
  type InputStatus,
  type RadioGroupOption,
  type RadioGroupProps as CoreRadioGroupProps
} from '@expcat/tigercat-core'
import { Radio } from './Radio'
import { useControlledState } from '../hooks/useControlledState'
import { useFormItemControlContext } from './FormItemContext'

export interface RadioGroupProps
  extends
    Omit<React.HTMLAttributes<HTMLDivElement>, 'onChange' | 'children' | 'defaultValue'>,
    CoreRadioGroupProps {
  onChange?: (value: string | number) => void
  options?: RadioGroupOption[]
  children?: React.ReactNode
  className?: string
  orientation?: ChoiceGroupDirection
}

interface RadioGroupContextValue {
  value?: string | number
  name: string
  disabled: boolean
  size: ComponentSize
  invalid: boolean
  describedBy?: string
  invalidValue?: string | number
  claimInvalid: (value: string | number) => () => void
  onChange: (value: string | number) => void
}

const RadioGroupContext = React.createContext<RadioGroupContextValue | null>(null)

const RadioGroupInner: React.FC<RadioGroupProps> = ({
  value,
  defaultValue,
  name,
  disabled = false,
  size = 'md',
  orientation = 'vertical',
  status: statusProp,
  onChange,
  options,
  children,
  className,
  onKeyDown,
  ...props
}) => {
  const formItemControl = useFormItemControlContext()
  const [currentValue, setValue] = useControlledState<string | number | undefined>({
    value: resolveFormItemSeed(
      value,
      formItemControl?.name,
      formItemControl?.value,
      coerceChoiceFormValue
    ),
    defaultValue,
    onChange: (next) => {
      if (next === undefined) return
      onChange?.(next)
      formItemControl?.onChange?.(next)
    }
  })
  const reactId = useId()
  const groupName = name || `tiger-radio-${reactId}`
  const effectiveDisabled = Boolean(disabled || formItemControl?.disabled)
  const status: InputStatus = statusProp ?? formItemControl?.status ?? 'default'
  const [invalidCandidates, setInvalidCandidates] = useState<{ value: string | number }[]>([])
  const claimInvalid = useCallback((optionValue: string | number) => {
    const candidate = { value: optionValue }
    setInvalidCandidates((current) => [...current, candidate])
    return () => setInvalidCandidates((current) => current.filter((item) => item !== candidate))
  }, [])
  const labelledby =
    typeof props['aria-labelledby'] === 'string' && props['aria-labelledby'].trim()
      ? props['aria-labelledby'].trim()
      : formItemControl?.labelId
  const describedBy = mergeAriaDescribedBy(
    typeof props['aria-describedby'] === 'string' ? props['aria-describedby'] : undefined,
    formItemControl?.describedBy
  )
  const role = 'radiogroup'

  const handleChange = useCallback(
    (newValue: string | number) => {
      if (effectiveDisabled) return
      setValue(newValue)
    },
    [effectiveDisabled, setValue]
  )

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event)
    if (event.defaultPrevented || effectiveDisabled) return

    const target = event.target as HTMLElement
    const currentInput = target.closest('input[type="radio"]') as HTMLInputElement | null
    if (!currentInput) return

    const container = event.currentTarget
    const enabledInputs = collectRadioGroupInputs(container).filter((input) => !input.disabled)
    if (enabledInputs.length === 0) return

    const currentIndex = enabledInputs.indexOf(currentInput)
    if (currentIndex === -1) return

    const rtl = getElementTextDirection(container) === 'rtl'
    const nextIndex = getRadioGroupKeyboardNextIndex(
      event.key,
      currentIndex,
      enabledInputs.length,
      rtl
    )
    if (nextIndex === null) return

    event.preventDefault()
    const nextInput = enabledInputs[nextIndex]
    nextInput.focus()
    nextInput.click()
  }

  const invalidOptions = effectiveDisabled
    ? []
    : Children.count(children) > 0
      ? invalidCandidates
      : (options ?? []).filter((option) => !option.disabled)
  const invalidValue =
    invalidOptions.find((option) => option.value === currentValue)?.value ??
    invalidOptions[0]?.value
  const contextValue = useMemo<RadioGroupContextValue>(
    () => ({
      value: currentValue,
      name: groupName,
      disabled: effectiveDisabled,
      size,
      invalid: status === 'error',
      describedBy,
      invalidValue,
      claimInvalid,
      onChange: handleChange
    }),
    [
      claimInvalid,
      currentValue,
      describedBy,
      effectiveDisabled,
      groupName,
      handleChange,
      invalidValue,
      size,
      status
    ]
  )

  const handleFocusOut = (event: React.FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget
    if (next && event.currentTarget.contains(next)) return
    formItemControl?.onBlur?.()
  }

  return (
    <RadioGroupContext.Provider value={contextValue}>
      <div
        {...props}
        className={getChoiceGroupClasses({ orientation, className })}
        role={role}
        aria-labelledby={labelledby}
        aria-describedby={describedBy}
        aria-disabled={effectiveDisabled || undefined}
        aria-required={props['aria-required'] ?? (formItemControl?.required || undefined)}
        onKeyDown={handleKeyDown}
        onBlur={handleFocusOut}>
        {Children.count(children) > 0
          ? children
          : options?.map((option) => (
              <Radio key={String(option.value)} value={option.value} disabled={option.disabled}>
                {option.label}
              </Radio>
            ))}
      </div>
    </RadioGroupContext.Provider>
  )
}

// PURE on both calls lets a bundle that only uses Radio drop the group construction.
// A used group keeps the FormItem mark and displayName. The type annotation keeps the
// published declaration at React.FC<RadioGroupProps>; Object.assign returns an intersection.
export const RadioGroup: React.FC<RadioGroupProps> = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ markFormItemGroupControl(RadioGroupInner),
  { displayName: 'RadioGroup' }
)

export { RadioGroupContext }
