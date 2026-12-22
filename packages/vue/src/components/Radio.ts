import {
  defineComponent,
  computed,
  h,
  inject,
  ref,
  watch,
  type ComputedRef,
  type PropType
} from 'vue'
import {
  classNames,
  coerceChoiceFormValue,
  coerceClassValue,
  callUnknownEventHandler,
  defaultRadioColors,
  devWarn,
  getRadioDotClasses,
  getRadioLabelClasses,
  getRadioVisualClasses,
  mergeAriaDescribedBy,
  mergeStyleValues,
  radioRootBaseClasses,
  resolveRadioInputName,
  runShakeAnimation,
  type ComponentSize,
  type InputStatus
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { RadioGroupKey, type RadioGroupContext } from './RadioGroup'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { isEventOfAnyRealm } from '../utils/event-realm'

export interface VueRadioProps {
  value: string | number
  size?: ComponentSize
  disabled?: boolean
  name?: string
  modelValue?: boolean
  defaultValue?: boolean
  status?: InputStatus
  className?: string
  style?: Record<string, string | number>
}

export const Radio = defineComponent({
  name: 'TigerRadio',
  inheritAttrs: false,
  props: {
    value: {
      type: [String, Number] as PropType<string | number>,
      required: true
    },
    size: {
      type: String as PropType<ComponentSize>
    },
    disabled: {
      type: Boolean
    },
    name: {
      type: String
    },
    modelValue: {
      type: Boolean as PropType<boolean | undefined>,
      default: undefined
    },
    defaultValue: {
      type: Boolean,
      default: false
    },
    status: {
      type: String as PropType<InputStatus>
    },
    className: {
      type: String
    },
    style: {
      type: Object as PropType<Record<string, string | number>>
    }
  },
  emits: {
    change: (value: boolean, event: Event) =>
      typeof value === 'boolean' && isEventOfAnyRealm(event),
    'update:modelValue': (value: boolean) => typeof value === 'boolean'
  },
  setup(props, { slots, emit, attrs, expose }) {
    const groupContextRef = inject<ComputedRef<RadioGroupContext> | null>(RadioGroupKey, null)
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    const groupContext = computed(() => groupContextRef?.value)
    const isInGroup = computed(() => !!groupContext.value)

    watch(
      () => [isInGroup.value, props.modelValue] as const,
      ([grouped, model]) => {
        if (grouped && model !== undefined) {
          devWarn(
            'Radio.groupChecked',
            'Radio inside RadioGroup follows the group value. Per-item `v-model` is ignored.'
          )
        }
      },
      { immediate: true }
    )

    const internalChecked = ref(props.defaultValue)
    const isCheckedControlled = computed(() => props.modelValue !== undefined)

    const actualSize = computed<ComponentSize>(() => props.size || groupContext.value?.size || 'md')
    const actualDisabled = computed(
      () =>
        Boolean(props.disabled) ||
        Boolean(groupContext.value?.disabled) ||
        Boolean(formItemControl?.disabled.value)
    )
    const actualName = computed(() => resolveRadioInputName(props.name, groupContext.value?.name))
    const status = computed<InputStatus>(
      () =>
        props.status ??
        (groupContext.value?.invalid ? 'error' : formItemControl?.status.value) ??
        'default'
    )

    const formBound = computed(() => !isInGroup.value && Boolean(formItemControl?.name.value))
    const isChecked = computed(() => {
      if (isInGroup.value) return groupContext.value?.value === props.value
      if (formBound.value) {
        return coerceChoiceFormValue(formItemControl?.value.value) === props.value
      }
      return isCheckedControlled.value ? props.modelValue === true : internalChecked.value
    })
    const ownsInvalid = computed(() => {
      if (status.value !== 'error') return false
      if (!isInGroup.value) return true
      return groupContext.value?.invalidValue === props.value
    })

    const inputRef = ref<HTMLInputElement | null>(null)
    const rootRef = ref<HTMLElement | null>(null)
    expose({
      focus: () => inputRef.value?.focus(),
      input: inputRef
    })

    watch(
      () => [status.value, formItemControl?.shakeTrigger.value] as const,
      ([nextStatus], oldValue) => {
        if (oldValue === undefined) return
        if (nextStatus === 'error') runShakeAnimation(rootRef.value)
      },
      { flush: 'post' }
    )

    const radioClasses = computed(() =>
      getRadioVisualClasses({
        size: actualSize.value,
        checked: !!isChecked.value,
        disabled: actualDisabled.value,
        colors: defaultRadioColors,
        status: status.value
      })
    )
    const dotClasses = computed(() =>
      getRadioDotClasses({
        size: actualSize.value,
        checked: !!isChecked.value,
        colors: defaultRadioColors
      })
    )
    const labelClasses = computed(() =>
      getRadioLabelClasses({
        size: actualSize.value,
        disabled: actualDisabled.value,
        colors: defaultRadioColors
      })
    )

    const handleChange = (event: Event) => {
      if (actualDisabled.value) {
        event.preventDefault()
        return
      }
      const target = event.target as HTMLInputElement
      const newChecked = target.checked
      if (!newChecked) return

      if (isInGroup.value) {
        groupContext.value?.onChange(props.value)
        restoreGroupRadios(target)
        return
      }

      if (formBound.value) {
        formItemControl?.onChange(props.value)
        target.checked = !!isChecked.value
        return
      }

      if (!isCheckedControlled.value) internalChecked.value = true
      emit('update:modelValue', true)
      emit('change', true, event)
      if (isCheckedControlled.value) target.checked = !!isChecked.value
    }

    function restoreGroupRadios(target: HTMLInputElement) {
      const expected = groupContext.value?.value
      const name = target.name
      const root = target.getRootNode()
      if (!name || !('querySelectorAll' in root)) {
        target.checked = !!isChecked.value
        return
      }
      const nodes = (root as ParentNode).querySelectorAll<HTMLInputElement>(
        'input[type="radio"][name="' + CSS.escape(name) + '"]'
      )
      nodes.forEach((input) => {
        if (input.form !== target.form) return
        input.checked = expected !== undefined && input.value === String(expected)
      })
    }

    const handleBlur = (event: FocusEvent) => {
      callUnknownEventHandler(attrs.onBlur, event)
      if (!isInGroup.value) formItemControl?.onBlur()
    }

    watch(
      [() => groupContext.value?.claimInvalid, () => props.value, () => actualDisabled.value],
      ([claimInvalid, optionValue, disabled], _previous, onCleanup) => {
        if (!disabled && claimInvalid) onCleanup(claimInvalid(optionValue))
      },
      { immediate: true }
    )

    return () => {
      const { class: _class, style: _style, onBlur: _onBlur, ...restAttrs } = attrs
      const describedBy = mergeAriaDescribedBy(
        typeof restAttrs['aria-describedby'] === 'string'
          ? (restAttrs['aria-describedby'] as string)
          : undefined,
        isInGroup.value
          ? ownsInvalid.value
            ? groupContext.value?.describedBy
            : undefined
          : formItemControl?.describedBy.value
      )
      const attrId = typeof restAttrs.id === 'string' ? restAttrs.id : undefined
      const effectiveId = isInGroup.value ? attrId : (attrId ?? formItemControl?.id.value)

      const input = h('input', {
        ...restAttrs,
        ref: inputRef,
        id: effectiveId,
        type: 'radio',
        class: 'sr-only peer',
        name: actualName.value,
        value: props.value,
        checked: isChecked.value,
        disabled: actualDisabled.value,
        'aria-invalid': ownsInvalid.value ? true : restAttrs['aria-invalid'],
        'aria-describedby': describedBy,
        onChange: handleChange,
        onBlur: handleBlur
      })
      const visual = h('span', { class: radioClasses.value, 'aria-hidden': 'true' }, [
        h('span', { class: dotClasses.value })
      ])
      const rootClass = classNames(
        radioRootBaseClasses,
        props.className,
        coerceClassValue(attrs.class)
      )
      const rootStyle = mergeStyleValues(attrs.style, props.style)
      const children = slots.default?.()

      if (!children) {
        return h('span', { ref: rootRef, class: rootClass, ...styleProp(rootStyle) }, [
          input,
          visual
        ])
      }

      return h('label', { ref: rootRef, class: rootClass, ...styleProp(rootStyle) }, [
        input,
        visual,
        h('span', { class: labelClasses.value }, children)
      ])
    }
  }
})

export default Radio
