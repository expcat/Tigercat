import { defineComponent, h, ref, computed, inject, watch, type PropType } from 'vue'
import type { RateSize } from '@expcat/tigercat-core'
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
  callUnknownEventHandler,
  coerceClassValue,
  mergeTigerLocale,
  getRateLabels,
  formatRateValueText,
  sliderNormalizeValue,
  mergeAriaDescribedBy,
  readFiniteFormNumber,
  type TigerLocale,
  type TigerLocaleRate
} from '@expcat/tigercat-core'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { useTigerConfig } from './tiger-config'

export type VueRateProps = InstanceType<typeof Rate>['$props']

export const Rate = defineComponent({
  name: 'TigerRate',
  inheritAttrs: false,
  props: {
    modelValue: { type: Number, default: undefined },
    defaultValue: { type: Number, default: 0 },
    count: { type: Number, default: 5 },
    allowHalf: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    readOnly: { type: Boolean, default: false },
    size: { type: String as PropType<RateSize>, default: 'md' },
    allowClear: { type: Boolean, default: true },
    character: { type: String, default: undefined },
    className: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleRate>>, default: undefined }
  },
  emits: ['update:modelValue', 'change', 'hover-change'],
  setup(props, { emit, attrs, slots }) {
    const config = useTigerConfig()
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    const hoverValue = ref(0)
    const innerValue = ref(props.defaultValue)
    const formItemName = computed(() => formItemControl?.name.value)
    const formBound = computed(() => props.modelValue === undefined && Boolean(formItemName.value))
    const currentValue = computed(() => {
      if (props.modelValue !== undefined) return props.modelValue
      if (formBound.value) return readFiniteFormNumber(formItemControl?.value.value) ?? 0
      return innerValue.value
    })
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getRateLabels(mergedLocale.value, props.labels))
    const starCount = computed(() => resolveRateCount(props.count))
    const effectiveDisabled = computed(
      () => props.disabled || Boolean(formItemName.value && formItemControl?.disabled.value)
    )
    const isReadOnly = computed(() => props.readOnly)
    const locked = computed(() => effectiveDisabled.value || isReadOnly.value)
    const step = computed(() => (props.allowHalf ? 0.5 : 1))
    const normalized = computed(() =>
      sliderNormalizeValue(currentValue.value, 0, starCount.value, step.value)
    )

    watch(
      () => props.modelValue,
      (next) => {
        if (next !== undefined) innerValue.value = next
      }
    )

    function commitValue(next: number) {
      if (locked.value || Object.is(next, currentValue.value)) return
      if (!formBound.value && props.modelValue === undefined) innerValue.value = next
      emit('update:modelValue', next)
      emit('change', next)
      if (formItemName.value) formItemControl?.onChange(next)
    }

    const displayValue = computed(() =>
      !locked.value && hoverValue.value > 0 ? hoverValue.value : normalized.value
    )

    watch(locked, (isLocked) => {
      if (!isLocked || hoverValue.value === 0) return
      hoverValue.value = 0
      emit('hover-change', 0)
    })

    function hitValue(index: number, clientX: number, el: HTMLElement): number {
      const rtl = getComputedStyle(el).direction === 'rtl'
      const half =
        props.allowHalf && rateIsInlineStartHalf(clientX, el.getBoundingClientRect(), rtl)
      return half ? index + 0.5 : index + 1
    }

    function handleClick(index: number, e: MouseEvent) {
      if (locked.value) return
      const val = hitValue(index, e.clientX, e.currentTarget as HTMLElement)
      commitValue(props.allowClear && val === normalized.value ? 0 : val)
      const root = (e.currentTarget as HTMLElement | null)?.parentElement
      root?.focus()
    }

    function handleMouseMove(index: number, e: MouseEvent) {
      if (locked.value) return
      const val = hitValue(index, e.clientX, e.currentTarget as HTMLElement)
      if (val !== hoverValue.value) {
        hoverValue.value = val
        emit('hover-change', val)
      }
    }

    function handleMouseLeave(event: MouseEvent) {
      callUnknownEventHandler(attrs.onMouseleave, event)
      if (event.defaultPrevented || (locked.value && hoverValue.value === 0)) return
      hoverValue.value = 0
      emit('hover-change', 0)
    }

    function handleKeydown(e: KeyboardEvent) {
      callUnknownEventHandler(attrs.onKeydown, e)
      if (e.defaultPrevented || effectiveDisabled.value) return
      const target = e.currentTarget
      const rtl = target instanceof HTMLElement && getComputedStyle(target).direction === 'rtl'
      const next = rateKeyboardValue(e.key, normalized.value, starCount.value, step.value, rtl)
      if (next == null) return
      e.preventDefault()
      commitValue(next)
    }

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const isChar = Boolean(slots.character || props.character)
      const emptyColor = effectiveDisabled.value
        ? 'text-[var(--tiger-text-disabled)]'
        : rateInactiveColor
      const glyph = () => {
        const slotChar = slots.character?.()
        return slotChar
          ? h('span', { class: rateCharacterGlyphClasses }, slotChar)
          : isChar
            ? h('span', { class: rateCharacterGlyphClasses }, props.character)
            : h(
                'svg',
                {
                  viewBox: starViewBox,
                  fill: 'currentColor',
                  class: 'h-full w-full'
                },
                [h('path', { d: starPathD })]
              )
      }

      const stars: ReturnType<typeof h>[] = []
      for (let i = 0; i < starCount.value; i++) {
        const full = displayValue.value >= i + 1
        const half = props.allowHalf && !full && displayValue.value >= i + 0.5
        const isHovering = !locked.value && hoverValue.value > 0
        const colorClass =
          full || half ? (isHovering ? rateHoverColor : rateActiveColor) : emptyColor

        const children = half
          ? [
              h('span', { class: classNames('absolute inset-0', emptyColor) }, [glyph()]),
              h(
                'span',
                {
                  class: classNames(
                    rateHalfStarInnerClasses,
                    isHovering ? rateHoverColor : rateActiveColor
                  )
                },
                [glyph()]
              )
            ]
          : [h('span', { class: colorClass }, [glyph()])]

        stars.push(
          h(
            'span',
            {
              key: i,
              class: getRateStarClasses(props.size, isChar, locked.value),
              'aria-hidden': 'true',
              onClick: (e: MouseEvent) => handleClick(i, e),
              onMousemove: (e: MouseEvent) => handleMouseMove(i, e)
            },
            children
          )
        )
      }

      const valueText = formatRateValueText(
        labels.value.valueText,
        normalized.value,
        mergedLocale.value?.locale
      )
      const ariaLabel =
        (typeof attrsRecord['aria-label'] === 'string' && attrsRecord['aria-label']) ||
        labels.value.ariaLabel
      const attrLabelledby =
        typeof attrsRecord['aria-labelledby'] === 'string'
          ? (attrsRecord['aria-labelledby'] as string)
          : undefined
      const labelledby = attrLabelledby?.trim()
        ? attrLabelledby
        : formItemName.value
          ? formItemControl?.labelId.value
          : undefined
      const describedBy = mergeAriaDescribedBy(
        typeof attrsRecord['aria-describedby'] === 'string'
          ? (attrsRecord['aria-describedby'] as string)
          : undefined,
        formItemName.value ? formItemControl?.describedBy.value : undefined
      )

      return h(
        'div',
        {
          ...attrsRecord,
          class: classNames(rateBaseClasses, props.className, coerceClassValue(attrsRecord.class)),
          role: 'slider',
          'aria-label': labelledby ? undefined : ariaLabel,
          'aria-valuemin': 0,
          'aria-valuemax': starCount.value,
          'aria-valuenow': normalized.value,
          'aria-valuetext': valueText,
          'aria-disabled': effectiveDisabled.value || undefined,
          'aria-readonly': isReadOnly.value || undefined,
          'aria-orientation': 'horizontal',
          tabindex: effectiveDisabled.value ? -1 : 0,
          id: attrsRecord.id ?? (formItemName.value ? formItemControl?.id.value : undefined),
          'aria-labelledby': labelledby,
          'aria-describedby': describedBy,
          'aria-required':
            attrsRecord['aria-required'] ??
            (formItemName.value && formItemControl?.required.value ? true : undefined),
          onBlur: (event: FocusEvent) => {
            callUnknownEventHandler(attrs.onBlur, event)
            if (formItemName.value) formItemControl?.onBlur()
          },
          onKeydown: handleKeydown,
          onMouseleave: handleMouseLeave
        },
        stars
      )
    }
  }
})

export default Rate
