import {
  defineComponent,
  computed,
  ref,
  h,
  inject,
  onBeforeUnmount,
  watch,
  useId,
  type PropType
} from 'vue'
import {
  classNames,
  coerceClassValue,
  coerceSliderFormValue,
  callUnknownEventHandler,
  type ComponentSize,
  type InputStatus,
  sliderRangeClasses,
  sliderHitAreaClasses,
  getSliderRootClasses,
  getSliderTrackClasses,
  getSliderThumbClasses,
  getSliderTooltipClasses,
  sliderGetPercentage,
  sliderGetValueFromClientX,
  sliderGetKeyboardValue,
  sliderPushApartRange,
  formatSliderTooltip,
  sliderResolveMarks,
  sliderValuesEqual,
  sliderApplyThumbValue,
  sliderPickRangeThumb,
  sliderSortRange,
  sliderDisplayValue,
  sliderNormalizeValue,
  sliderBounds,
  shouldSubmitNativeField,
  resolveSliderThumbName,
  getSliderLabels,
  mergeAriaDescribedBy,
  resolveFormItemSeed,
  runShakeAnimation,
  mergeStyleValues,
  createDocumentDragSession,
  getElementTextDirection,
  type DocumentDragSession
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { useTigerConfig } from './tiger-config'

export interface VueSliderProps {
  modelValue?: number | string | [number, number] | null
  /** The initial value. Vue accepts finite numeric strings in single-value mode. */
  defaultValue?: number | string | [number, number]
  min?: number
  max?: number
  step?: number
  disabled?: boolean
  readOnly?: boolean
  pushApart?: boolean
  showRange?: boolean
  formatTooltip?: (value: number) => string
  marks?: boolean | Record<number, string>
  tooltip?: boolean
  size?: ComponentSize
  range?: boolean
  status?: InputStatus
  name?: string
  className?: string
  style?: Record<string, string | number>
}

function sliderInlineInsets(start: number, end: number): string {
  return `${start}% ${100 - end}%`
}

function sliderCenteredInsets(percentage: number): string {
  // Auto margins center the item in a box that extends equally on both sides of its value.
  const half = 'max(50%, 1rem)'
  return `calc(${percentage}% - ${half}) calc(${100 - percentage}% - ${half})`
}

function displaySliderValue(
  value: number | [number, number] | null,
  range: boolean,
  min: number,
  max: number
): number | [number, number] {
  const { lower, upper } = sliderBounds(min, max)
  if (range) {
    const tuple = Array.isArray(value) ? value : [lower, upper]
    return sliderSortRange([
      sliderDisplayValue(tuple[0], min, max),
      sliderDisplayValue(tuple[1], min, max)
    ])
  }
  const numeric = typeof value === 'number' ? value : lower
  return sliderDisplayValue(numeric, min, max)
}

export const Slider = defineComponent({
  name: 'TigerSlider',
  inheritAttrs: false,
  props: {
    modelValue: {
      type: [Number, String, Array] as PropType<number | string | [number, number] | null>
    },
    defaultValue: {
      type: [Number, String, Array] as PropType<VueSliderProps['defaultValue']>
    },
    min: { type: Number, default: 0 },
    max: { type: Number, default: 100 },
    step: { type: Number, default: 1 },
    disabled: { type: Boolean, default: false },
    readOnly: { type: Boolean, default: false },
    pushApart: { type: Boolean, default: false },
    showRange: { type: Boolean, default: true },
    formatTooltip: { type: Function as PropType<(value: number) => string>, default: undefined },
    marks: {
      type: [Boolean, Object] as PropType<boolean | Record<number, string>>,
      default: false
    },
    tooltip: { type: Boolean, default: true },
    size: {
      type: String as PropType<ComponentSize>,
      default: 'md' as ComponentSize
    },
    range: { type: Boolean, default: false },
    status: { type: String as PropType<InputStatus> },
    name: { type: String },
    className: { type: String },
    style: { type: Object as PropType<Record<string, string | number>> }
  },
  emits: {
    'update:modelValue': (value: number | [number, number]) =>
      typeof value === 'number' || Array.isArray(value)
  },
  setup(props, { emit, attrs, expose }) {
    const generatedId = `tiger-slider-${useId()}`
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    const config = useTigerConfig()
    const labels = computed(() => getSliderLabels(config.value.locale))

    const boundValue = computed((): number | [number, number] | null | undefined => {
      if (props.modelValue !== undefined)
        return coerceSliderFormValue(props.modelValue, props.range)
      if (!formItemControl?.name.value) return undefined
      return (
        resolveFormItemSeed(
          undefined,
          formItemControl.name.value,
          formItemControl.value.value,
          (raw) => coerceSliderFormValue(raw, props.range)
        ) ?? null
      )
    })

    const defaultValue = props.defaultValue
    const initialValue =
      typeof defaultValue === 'string'
        ? coerceSliderFormValue(defaultValue, props.range)
        : defaultValue
    const internalValue = ref<number | [number, number]>(
      (Array.isArray(initialValue) ? [initialValue[0], initialValue[1]] : initialValue) ??
        (props.range ? [props.min, props.max] : props.min)
    )
    watch(
      () => {
        const bound = boundValue.value
        return bound === undefined
          ? undefined
          : displaySliderValue(bound, props.range, props.min, props.max)
      },
      (controlled, previous) => {
        if (controlled === undefined && previous !== undefined) internalValue.value = previous
      }
    )
    const currentValue = computed<number | [number, number]>(() => {
      const bound = boundValue.value
      if (bound === undefined) return internalValue.value
      return bound ?? (props.range ? [props.min, props.max] : props.min)
    })
    const preview = ref<number | [number, number] | null>(null)
    const displayed = computed(() =>
      displaySliderValue(preview.value ?? currentValue.value, props.range, props.min, props.max)
    )

    const effectiveDisabled = computed(
      () => props.disabled || (formItemControl?.disabled.value ?? false)
    )
    const status = computed<InputStatus>(
      () => props.status ?? formItemControl?.status.value ?? 'default'
    )

    const isDragging = ref(false)
    const activeThumb = ref<'min' | 'max' | null>(null)
    const showTooltip = ref(false)
    const focusedThumb = ref<'min' | 'max' | 'single' | null>(null)
    const trackElement = ref<HTMLElement | null>(null)
    const rootElement = ref<HTMLElement | null>(null)
    const thumbElement = ref<HTMLElement | null>(null)

    watch(
      () => [status.value, formItemControl?.shakeTrigger.value] as const,
      ([nextStatus], oldValue) => {
        if (oldValue === undefined) return
        if (nextStatus === 'error') runShakeAnimation(rootElement.value)
      },
      { flush: 'post' }
    )
    let dragSession: DocumentDragSession | null = null
    let activeThumbLive: 'min' | 'max' | null = null

    expose({
      focus: () => thumbElement.value?.focus(),
      el: rootElement
    })

    const commit = (next: number | [number, number]) => {
      preview.value = null
      if (sliderValuesEqual(currentValue.value, next)) return
      if (props.modelValue === undefined && !formItemControl?.name.value) internalValue.value = next
      emit('update:modelValue', next)
      formItemControl?.onChange(next)
    }

    const stopDrag = () => {
      dragSession?.dispose()
      dragSession = null
      isDragging.value = false
      activeThumb.value = null
      activeThumbLive = null
      showTooltip.value = false
    }

    watch([effectiveDisabled, () => props.readOnly], () => {
      if (!isDragging.value) return
      if (!effectiveDisabled.value && !props.readOnly) return
      stopDrag()
      preview.value = null
    })

    const applyThumbProposal = (
      current: number | [number, number],
      next: number,
      thumb: 'min' | 'max' | null
    ): number | [number, number] =>
      props.pushApart && props.range && thumb && Array.isArray(current)
        ? sliderPushApartRange(current, next, thumb, props.min, props.max, props.step)
        : sliderApplyThumbValue(current, next, thumb, props.range)

    onBeforeUnmount(stopDrag)

    const handlePointerDown = (event: PointerEvent, thumb: 'min' | 'max' | null) => {
      callUnknownEventHandler(attrs.onPointerdown, event)
      if (event.defaultPrevented || effectiveDisabled.value || props.readOnly) return
      if (event.button !== 0) return
      event.preventDefault()
      const track = trackElement.value
      if (!track) return
      const rect = track.getBoundingClientRect()
      const isRtl = getElementTextDirection(track) === 'rtl'
      const pointerValue = sliderGetValueFromClientX(
        event.clientX,
        rect,
        props.min,
        props.max,
        props.step,
        isRtl
      )
      const current = displayed.value
      const which =
        props.range && Array.isArray(current)
          ? (thumb ?? sliderPickRangeThumb(current, pointerValue))
          : null
      activeThumbLive = which
      activeThumb.value = which
      isDragging.value = true
      if (props.tooltip) showTooltip.value = true
      preview.value = applyThumbProposal(current, pointerValue, which)
      ;(event.currentTarget as HTMLElement).focus()

      dragSession?.dispose()
      dragSession = createDocumentDragSession({
        startX: event.clientX,
        startY: event.clientY,
        ownerDocument: (event.currentTarget as HTMLElement).ownerDocument,
        pointerId: event.pointerId,
        pointerTarget: event.currentTarget as Element,
        onMove: ({ event: moveEvent, currentX }) => {
          if (moveEvent.cancelable) moveEvent.preventDefault()
          const box = trackElement.value?.getBoundingClientRect()
          if (!box) return
          const dir = getElementTextDirection(trackElement.value) === 'rtl'
          const moved = sliderGetValueFromClientX(
            currentX,
            box,
            props.min,
            props.max,
            props.step,
            dir
          )
          preview.value = applyThumbProposal(
            preview.value ?? displayed.value,
            moved,
            activeThumbLive
          )
        },
        onEnd: ({ cancelled }) => {
          if (cancelled) preview.value = null
          else if (preview.value !== null) commit(preview.value)
          stopDrag()
        }
      })
    }

    return () => {
      const { class: _class, style: _style, onPointerdown: _onPointerdown, ...restAttrs } = attrs
      const ariaLabel =
        typeof restAttrs['aria-label'] === 'string'
          ? (restAttrs['aria-label'] as string)
          : undefined
      const attrLabelledby =
        typeof restAttrs['aria-labelledby'] === 'string'
          ? (restAttrs['aria-labelledby'] as string)
          : undefined
      const labelledby = attrLabelledby?.trim() ? attrLabelledby : formItemControl?.labelId.value
      const describedBy = mergeAriaDescribedBy(
        typeof restAttrs['aria-describedby'] === 'string'
          ? (restAttrs['aria-describedby'] as string)
          : undefined,
        formItemControl?.describedBy.value
      )
      const attrId = typeof restAttrs.id === 'string' ? restAttrs.id : undefined
      const effectiveId = attrId ?? formItemControl?.id.value ?? generatedId
      const bounds = sliderBounds(props.min, props.max)
      const getPercentage = (val: number) => sliderGetPercentage(val, props.min, props.max)
      const current = displayed.value
      const rangeStyles = (() => {
        if (props.range && Array.isArray(current)) {
          return {
            insetInline: sliderInlineInsets(getPercentage(current[0]), getPercentage(current[1]))
          }
        }
        const val = typeof current === 'number' ? current : current[0]
        return { insetInline: sliderInlineInsets(0, getPercentage(val)) }
      })()
      const thumbClasses = getSliderThumbClasses(
        props.size,
        effectiveDisabled.value,
        isDragging.value,
        status.value
      )
      const tooltipClasses = getSliderTooltipClasses(props.size)
      const marksObj = sliderResolveMarks(props.marks, props.min, props.max, props.step)

      const createThumb = (
        value: number,
        thumbType: 'min' | 'max' | null,
        name: { ariaLabel?: string; ariaLabelledby?: string; suffix?: string },
        thumbId: string
      ) => {
        const suffixId = name.suffix ? `${thumbId}-suffix` : undefined
        const focused =
          (thumbType === 'min' && focusedThumb.value === 'min') ||
          (thumbType === 'max' && focusedThumb.value === 'max') ||
          (thumbType === null && focusedThumb.value === 'single')
        const showThumbTooltip =
          props.tooltip &&
          (thumbType === null
            ? showTooltip.value || focused || isDragging.value
            : focused || (isDragging.value && activeThumb.value === thumbType))
        const zIndex =
          activeThumb.value && thumbType ? (activeThumb.value === thumbType ? 2 : 1) : undefined

        return h(
          'div',
          {
            ref: thumbType === null ? thumbElement : undefined,
            id: thumbId,
            class: `${thumbClasses} mx-auto`,
            style: {
              insetInline: sliderCenteredInsets(getPercentage(value)),
              translate: '0 -50%',
              zIndex
            },
            tabindex: effectiveDisabled.value ? -1 : 0,
            role: 'slider',
            'aria-valuenow': value,
            'aria-valuemin': bounds.lower,
            'aria-valuemax': bounds.upper,
            'aria-orientation': 'horizontal',
            'aria-disabled': effectiveDisabled.value || undefined,
            'aria-invalid': status.value === 'error' || undefined,
            'aria-label': name.suffix ? undefined : name.ariaLabel,
            'aria-labelledby': suffixId
              ? [name.ariaLabelledby, suffixId].filter(Boolean).join(' ')
              : name.ariaLabelledby,
            'aria-describedby': describedBy,
            'aria-valuetext': formatSliderTooltip(value, props.formatTooltip),
            'aria-readonly': props.readOnly || undefined,
            onPointerdown: (e: PointerEvent) => handlePointerDown(e, thumbType),
            onMouseenter: () => {
              if (props.tooltip) showTooltip.value = true
            },
            onMouseleave: () => {
              if (!isDragging.value) showTooltip.value = false
            },
            onFocus: () => {
              focusedThumb.value = thumbType ?? 'single'
            },
            onBlur: (event: FocusEvent) => {
              focusedThumb.value = null
              const next = event.relatedTarget as Node | null
              if (next && rootElement.value?.contains(next)) return
              formItemControl?.onBlur()
            },
            onKeydown: (e: KeyboardEvent) => {
              if (effectiveDisabled.value || props.readOnly) return
              const isRtl = getElementTextDirection(trackElement.value) === 'rtl'
              const newValue = sliderGetKeyboardValue(
                e.key,
                value,
                props.min,
                props.max,
                props.step,
                undefined,
                isRtl
              )
              if (newValue === null) return
              e.preventDefault()
              commit(applyThumbProposal(displayed.value, newValue, thumbType))
            }
          },
          [
            ...(showThumbTooltip
              ? [
                  h(
                    'div',
                    { class: tooltipClasses },
                    formatSliderTooltip(value, props.formatTooltip)
                  )
                ]
              : []),
            ...(name.suffix ? [h('span', { id: suffixId, class: 'sr-only' }, name.suffix)] : [])
          ]
        )
      }

      const singleName = resolveSliderThumbName({
        thumb: null,
        range: false,
        ariaLabel,
        ariaLabelledby: labelledby,
        labels: labels.value
      })
      const minName = resolveSliderThumbName({
        thumb: 'min',
        range: true,
        ariaLabel,
        ariaLabelledby: labelledby,
        labels: labels.value
      })
      const maxName = resolveSliderThumbName({
        thumb: 'max',
        range: true,
        ariaLabel,
        ariaLabelledby: labelledby,
        labels: labels.value
      })

      const thumbs =
        props.range && Array.isArray(current)
          ? [
              createThumb(current[0], 'min', minName, effectiveId),
              createThumb(current[1], 'max', maxName, `${effectiveId}-max`)
            ]
          : createThumb(
              typeof current === 'number' ? current : current[0],
              null,
              singleName,
              effectiveId
            )

      const markNodes =
        Object.keys(marksObj).length === 0
          ? null
          : h(
              'div',
              { class: 'relative w-full mt-2 h-4' },
              Object.entries(marksObj).map(([key, label]) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class:
                      'absolute mx-auto w-max max-w-full text-xs text-[var(--tiger-text-secondary)]',
                    style: { insetInline: sliderCenteredInsets(getPercentage(Number(key))) },
                    disabled: effectiveDisabled.value || props.readOnly || undefined,
                    onClick: () => {
                      if (effectiveDisabled.value || props.readOnly) return
                      const next = sliderNormalizeValue(
                        Number(key),
                        props.min,
                        props.max,
                        props.step
                      )
                      commit(
                        applyThumbProposal(
                          displayed.value,
                          next,
                          props.range && Array.isArray(displayed.value)
                            ? sliderPickRangeThumb(displayed.value, next)
                            : null
                        )
                      )
                    }
                  },
                  label
                )
              )
            )

      return h(
        'div',
        {
          ...restAttrs,
          ref: rootElement,
          'data-readonly': props.readOnly || undefined,
          'data-show-range': props.showRange || undefined,
          'data-push-apart': props.pushApart || undefined,
          class: getSliderRootClasses(
            effectiveDisabled.value,
            classNames(
              '[writing-mode:horizontal-tb]',
              props.className,
              coerceClassValue(attrs.class)
            ),
            status.value
          ),
          ...styleProp(mergeStyleValues(attrs.style, props.style)),
          'data-status': status.value === 'default' ? undefined : status.value,
          'data-tiger-slider-provider-dir': config.value.direction
        },
        [
          h(
            'div',
            {
              class: sliderHitAreaClasses,
              onPointerdown: (e: PointerEvent) => {
                if (e.target !== e.currentTarget) return
                const target = e.target as HTMLElement
                if (target.closest('[role="slider"]')) return
                handlePointerDown(e, null)
              }
            },
            [
              h(
                'div',
                {
                  ref: trackElement,
                  class: getSliderTrackClasses(props.size, effectiveDisabled.value),
                  onPointerdown: (e: PointerEvent) => {
                    const target = e.target as HTMLElement
                    if (target.closest('[role="slider"]')) return
                    handlePointerDown(e, null)
                  }
                },
                [
                  props.showRange
                    ? h('div', { class: sliderRangeClasses, style: rangeStyles })
                    : null,
                  thumbs
                ]
              )
            ]
          ),
          markNodes,
          shouldSubmitNativeField({
            name: props.name ?? formItemControl?.name.value,
            disabled: effectiveDisabled.value
          })
            ? h('input', {
                type: 'hidden',
                name: props.name ?? formItemControl?.name.value,
                value:
                  boundValue.value === null
                    ? ''
                    : Array.isArray(current)
                      ? `${current[0]},${current[1]}`
                      : String(current)
              })
            : null
        ]
      )
    }
  }
})

export default Slider
