import React, { Children, createContext, useCallback, useContext, useState } from 'react'
import {
  coerceArrayFormValue,
  getChoiceGroupClasses,
  markFormItemGroupControl,
  resolveFormItemSeed,
  mergeAriaDescribedBy,
  toggleCheckboxGroupValue,
  type CheckboxGroupOption,
  type CheckboxGroupValue,
  type ChoiceGroupDirection,
  type ComponentSize,
  type InputStatus
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useFormItemControlContext } from './FormItemContext'
import { Checkbox } from './Checkbox'

export interface CheckboxGroupContext {
  value: CheckboxGroupValue
  disabled: boolean
  size: ComponentSize
  invalid: boolean
  describedBy?: string
  invalidValue?: CheckboxGroupValue[number]
  claimInvalid: (value: CheckboxGroupValue[number]) => () => void
  updateValue: (val: CheckboxGroupValue[number], checked: boolean) => void
}

const CheckboxGroupContextProvider = createContext<CheckboxGroupContext | null>(null)

export const useCheckboxGroup = () => {
  return useContext(CheckboxGroupContextProvider)
}

export interface CheckboxGroupProps extends Omit<
  React.HTMLAttributes<HTMLDivElement>,
  'onChange' | 'defaultValue'
> {
  value?: CheckboxGroupValue
  defaultValue?: CheckboxGroupValue
  disabled?: boolean
  size?: ComponentSize
  orientation?: ChoiceGroupDirection
  status?: InputStatus
  onChange?: (value: CheckboxGroupValue) => void
  options?: CheckboxGroupOption[]
  children?: React.ReactNode
}

const CheckboxGroupInner: React.FC<CheckboxGroupProps> = ({
  value: controlledValue,
  defaultValue = [],
  disabled = false,
  size = 'md',
  orientation = 'vertical',
  status: statusProp,
  onChange,
  options,
  children,
  className,
  ...props
}) => {
  const formItemControl = useFormItemControlContext()
  const [value, setValue] = useControlledState({
    value: resolveFormItemSeed(
      controlledValue,
      formItemControl?.name,
      formItemControl?.value,
      coerceArrayFormValue<CheckboxGroupValue[number]>
    ),
    defaultValue,
    onChange: (next) => {
      onChange?.(next)
      formItemControl?.onChange?.(next)
    }
  })
  const effectiveDisabled = Boolean(disabled || formItemControl?.disabled)
  const status: InputStatus = statusProp ?? formItemControl?.status ?? 'default'
  const labelledby =
    typeof props['aria-labelledby'] === 'string' && props['aria-labelledby'].trim()
      ? props['aria-labelledby'].trim()
      : formItemControl?.labelId
  const describedBy = mergeAriaDescribedBy(
    typeof props['aria-describedby'] === 'string' ? props['aria-describedby'] : undefined,
    formItemControl?.describedBy
  )

  const [invalidCandidates, setInvalidCandidates] = useState<
    { value: CheckboxGroupValue[number] }[]
  >([])
  const claimInvalid = useCallback((optionValue: CheckboxGroupValue[number]) => {
    const candidate = { value: optionValue }
    setInvalidCandidates((current) => [...current, candidate])
    return () => setInvalidCandidates((current) => current.filter((item) => item !== candidate))
  }, [])
  const updateValue = (val: CheckboxGroupValue[number], checked: boolean) => {
    if (effectiveDisabled) return
    const next = toggleCheckboxGroupValue(value, val, checked)
    setValue(next)
  }

  const context: CheckboxGroupContext = {
    value,
    disabled: effectiveDisabled,
    size,
    invalid: status === 'error',
    describedBy,
    invalidValue: effectiveDisabled
      ? undefined
      : Children.count(children) > 0
        ? invalidCandidates[0]?.value
        : options?.find((option) => !option.disabled)?.value,
    claimInvalid,
    updateValue
  }

  return (
    <CheckboxGroupContextProvider.Provider value={context}>
      <div
        {...props}
        role="group"
        aria-labelledby={labelledby}
        aria-describedby={describedBy}
        aria-disabled={effectiveDisabled || undefined}
        className={getChoiceGroupClasses({ orientation, className })}>
        {Children.count(children) > 0
          ? children
          : options?.map((option) => (
              <Checkbox key={String(option.value)} value={option.value} disabled={option.disabled}>
                {option.label}
              </Checkbox>
            ))}
      </div>
    </CheckboxGroupContextProvider.Provider>
  )
}

// PURE on both calls lets a bundle that only uses Checkbox drop the group construction.
// A used group keeps the FormItem mark and displayName. The type annotation keeps the
// published declaration at React.FC<CheckboxGroupProps>; Object.assign returns an intersection.
export const CheckboxGroup: React.FC<CheckboxGroupProps> = /* @__PURE__ */ Object.assign(
  /* @__PURE__ */ markFormItemGroupControl(CheckboxGroupInner),
  { displayName: 'CheckboxGroup' }
)
