import {
  defineComponent,
  computed,
  provide,
  ref,
  shallowRef,
  h,
  inject,
  watch,
  type PropType
} from 'vue'
import {
  classNames,
  coerceArrayFormValue,
  coerceClassValue,
  getChoiceGroupClasses,
  markFormItemGroupControl,
  mergeAriaDescribedBy,
  resolveFormItemSeed,
  mergeStyleValues,
  toggleCheckboxGroupValue,
  type CheckboxGroupOption,
  type CheckboxGroupValue,
  type ChoiceGroupDirection,
  type ComponentSize,
  type InputStatus
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { Checkbox } from './Checkbox'
import { checkboxGroupControlModes } from './checkbox-group-control'

export const CheckboxGroupKey = Symbol('CheckboxGroup')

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

export interface VueCheckboxGroupProps {
  modelValue?: CheckboxGroupValue
  defaultValue?: CheckboxGroupValue
  disabled?: boolean
  size?: ComponentSize
  orientation?: ChoiceGroupDirection
  status?: InputStatus
  options?: CheckboxGroupOption[]
  className?: string
  style?: Record<string, string | number>
}

// PURE on both calls lets a bundle that only uses Checkbox drop this construction.
// A used group is still marked, because defineComponent returns the options object as is.
export const CheckboxGroup = /* @__PURE__ */ markFormItemGroupControl(
  /* @__PURE__ */ defineComponent({
    name: 'TigerCheckboxGroup',
    inheritAttrs: false,
    props: {
      modelValue: {
        type: Array as PropType<CheckboxGroupValue>
      },
      defaultValue: {
        type: Array as PropType<CheckboxGroupValue>,
        default: () => []
      },
      disabled: {
        type: Boolean,
        default: false
      },
      size: {
        type: String as PropType<ComponentSize>,
        default: 'md' as ComponentSize
      },
      orientation: {
        type: String as PropType<ChoiceGroupDirection>,
        default: 'vertical' as ChoiceGroupDirection
      },
      status: {
        type: String as PropType<InputStatus>
      },
      options: {
        type: Array as PropType<CheckboxGroupOption[]>,
        default: undefined
      },
      className: {
        type: String
      },
      style: {
        type: Object as PropType<Record<string, string | number>>
      }
    },
    emits: {
      'update:modelValue': (value: CheckboxGroupValue) => Array.isArray(value),
      change: (value: CheckboxGroupValue) => Array.isArray(value)
    },
    setup(props, { slots, emit, attrs }) {
      const formItemControl = inject<VueFormItemControlContext | null>(
        FORM_ITEM_CONTROL_INJECTION_KEY,
        null
      )
      const internalValue = ref<CheckboxGroupValue>(props.defaultValue)
      const isControlled = computed(
        () => props.modelValue !== undefined || Boolean(formItemControl?.name.value)
      )
      const value = computed(() => {
        const seeded = resolveFormItemSeed(
          props.modelValue,
          formItemControl?.name.value,
          formItemControl?.value.value,
          coerceArrayFormValue<CheckboxGroupValue[number]>
        )
        return seeded ?? internalValue.value
      })
      watch(
        () => (isControlled.value ? value.value.slice() : undefined),
        (controlled, previous) => {
          if (controlled === undefined && previous !== undefined) internalValue.value = previous
        }
      )
      const effectiveDisabled = computed(
        () => props.disabled || (formItemControl?.disabled.value ?? false)
      )

      const invalidCandidates = shallowRef<{ value: CheckboxGroupValue[number] }[]>([])
      const claimInvalid = (optionValue: CheckboxGroupValue[number]) => {
        const candidate = { value: optionValue }
        invalidCandidates.value = [...invalidCandidates.value, candidate]
        return () => {
          invalidCandidates.value = invalidCandidates.value.filter((item) => item !== candidate)
        }
      }
      const updateValue = (val: CheckboxGroupValue[number], checked: boolean) => {
        if (effectiveDisabled.value) return
        const currentValue = toggleCheckboxGroupValue(value.value, val, checked)
        if (!isControlled.value) internalValue.value = currentValue
        emit('update:modelValue', currentValue)
        emit('change', currentValue)
        formItemControl?.onChange(currentValue)
      }

      const context = computed<CheckboxGroupContext>(() => ({
        value: value.value,
        disabled: effectiveDisabled.value,
        size: props.size,
        invalid: (props.status ?? formItemControl?.status.value ?? 'default') === 'error',
        describedBy: formItemControl?.describedBy.value,
        invalidValue: effectiveDisabled.value
          ? undefined
          : slots.default
            ? invalidCandidates.value[0]?.value
            : props.options?.find((option) => !option.disabled)?.value,
        claimInvalid,
        updateValue
      }))
      checkboxGroupControlModes.set(context, isControlled)
      provide(CheckboxGroupKey, context)

      return () => {
        const { class: _class, style: _style, ...restAttrs } = attrs
        const labelledby =
          typeof restAttrs['aria-labelledby'] === 'string' &&
          (restAttrs['aria-labelledby'] as string).trim()
            ? (restAttrs['aria-labelledby'] as string).trim()
            : formItemControl?.labelId.value
        const describedBy = mergeAriaDescribedBy(
          typeof restAttrs['aria-describedby'] === 'string'
            ? (restAttrs['aria-describedby'] as string)
            : undefined,
          formItemControl?.describedBy.value
        )

        return h(
          'div',
          {
            ...restAttrs,
            role: 'group',
            class: classNames(
              getChoiceGroupClasses({
                orientation: props.orientation,
                className: classNames(props.className, coerceClassValue(attrs.class))
              })
            ),
            ...styleProp(mergeStyleValues(attrs.style, props.style)),
            'aria-labelledby': labelledby,
            'aria-describedby': describedBy,
            'aria-disabled': effectiveDisabled.value || undefined
          },
          (() => {
            const slotted = slots.default?.()
            if (slotted && slotted.length > 0) return slotted
            return (props.options ?? []).map((option) =>
              h(Checkbox, { value: option.value, disabled: option.disabled }, () => option.label)
            )
          })()
        )
      }
    }
  })
)

export default CheckboxGroup
