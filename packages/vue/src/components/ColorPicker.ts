import {
  computed,
  defineComponent,
  h,
  inject,
  nextTick,
  onBeforeUnmount,
  provide,
  ref,
  useId,
  watch,
  type PropType,
  type CSSProperties
} from 'vue'
import type {
  ColorFormat,
  ComponentSize,
  FloatingPlacement,
  HsvaColor,
  InputStatus,
  TigerLocale,
  TigerLocaleColorPicker
} from '@expcat/tigercat-core'
import {
  applyColorPickerAlpha,
  applyColorPickerHue,
  classNames,
  coerceClassValue,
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
  colorPickerValueClasses,
  colorPickerSvPlaneClasses,
  colorPickerSvThumbClasses,
  colorPickerTriggerSwatchClasses,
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
  renderVueOverlayTeleport,
  useVueAnchoredOverlay,
  useVueBodyScrollLock,
  useVueFocusTrap
} from '../utils/overlay'
import { useTigerConfig } from './tiger-config'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { ColorSwatch } from './ColorSwatch'

export type VueColorPickerProps = InstanceType<typeof ColorPicker>['$props']
export type ColorPickerProps = VueColorPickerProps
export type { ColorFormat }

export const ColorPicker = defineComponent({
  name: 'TigerColorPicker',
  inheritAttrs: false,
  props: {
    modelValue: { type: String as PropType<string | null>, default: undefined },
    defaultValue: { type: String as PropType<string | null>, default: undefined },
    disabled: Boolean,
    readOnly: Boolean,
    size: { type: String as PropType<ComponentSize>, default: 'md' },
    showAlpha: Boolean,
    format: { type: String as PropType<ColorFormat>, default: 'hex' },
    presets: { type: Array as PropType<string[]>, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleColorPicker>>, default: undefined },
    open: { type: Boolean, default: undefined },
    defaultOpen: { type: Boolean, default: false },
    clearable: { type: Boolean, default: true },
    closeOnSelect: { type: Boolean, default: true },
    name: String,
    id: String,
    status: { type: String as PropType<InputStatus>, default: undefined },
    placement: { type: String as PropType<FloatingPlacement>, default: 'bottom-start' },
    offset: { type: Number, default: 4 },
    dropdownClassName: String,
    getPopupContainer: { type: Function as PropType<() => HTMLElement | null> },
    className: String
  },
  emits: ['update:modelValue', 'update:open', 'blur'],
  setup(props, { emit, attrs, expose }) {
    const config = useTigerConfig()
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    provide(FORM_ITEM_CONTROL_INJECTION_KEY, null)

    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getColorPickerLabels(mergedLocale.value, props.labels))
    const effectiveDisabled = computed(
      () => props.disabled || (formItemControl?.disabled.value ?? false)
    )
    const status = computed<InputStatus>(
      () => props.status ?? formItemControl?.status.value ?? 'default'
    )
    const effectiveId = computed(() => props.id ?? formItemControl?.id.value)
    const effectiveName = computed(() => props.name ?? formItemControl?.name.value)

    const innerValue = ref<string | null | undefined>(props.defaultValue)
    const innerOpen = ref(props.defaultOpen)
    const textDirty = ref(false)
    const inputInvalid = ref(false)

    watch(
      () => props.modelValue,
      (value) => {
        if (value !== undefined) innerValue.value = value
      }
    )

    const externalValue = computed(() => {
      if (props.modelValue !== undefined) return props.modelValue
      return formItemControl?.value.value as string | null | undefined
    })
    const committed = computed(() =>
      externalValue.value === undefined ? innerValue.value : externalValue.value
    )
    const isOpen = computed(() => (props.open !== undefined ? props.open : innerOpen.value))
    const locked = computed(() => props.readOnly)

    const described = describeColorPickerValue(committed.value, props.format, props.showAlpha)
    const baseHsva = ref<HsvaColor | null>(described.hsva)
    const previewHsva = ref<HsvaColor | null>(null)
    const inputValue = ref(described.text)
    inputInvalid.value = described.invalid

    const editingHsva = computed(
      () => previewHsva.value ?? baseHsva.value ?? { ...DEFAULT_COLOR_PICKER_HSVA }
    )
    const submittedValue = computed(() => submittedColorPickerValue(committed.value))
    const paintableHsva = computed(() => (submittedValue.value ? baseHsva.value : null))

    watch(
      () => [committed.value, props.format, props.showAlpha] as const,
      () => {
        if (textDirty.value && isColorPickerEmpty(committed.value)) return
        const { hsva, text, invalid } = describeColorPickerValue(
          committed.value,
          props.format,
          props.showAlpha
        )
        baseHsva.value = hsva ? mergeHsvaHue(baseHsva.value, hsva) : null
        inputValue.value = text
        inputInvalid.value = invalid
        textDirty.value = false
      }
    )

    const rootRef = ref<HTMLElement | null>(null)
    const triggerRef = ref<HTMLButtonElement | null>(null)
    const panelRef = ref<HTMLElement | null>(null)
    const svRef = ref<HTMLElement | null>(null)
    const panelId = `tiger-colorpicker-${useId()}`
    const inputErrorId = `${panelId}-error`
    let dragDispose: (() => void) | undefined
    let sliderDrag: { input: HTMLInputElement; pointerId: number; cancelled: boolean } | undefined

    const overlay = useVueAnchoredOverlay({
      enabled: isOpen,
      referenceRef: triggerRef,
      floatingRef: panelRef,
      containerRef: rootRef,
      placement: () => props.placement ?? 'bottom-start',
      offset: () => props.offset ?? 4,
      layout: 'fullscreen-sm',
      dismissOnOutside: true,
      dismissOnEscape: true,
      restoreFocusOnDismiss: true,
      getContainer: () => props.getPopupContainer?.() ?? null,
      onDismiss: () => {
        cancelDrag()
        setOpenSafe(false)
        window.setTimeout(() => triggerRef.value?.focus({ preventScroll: true }), 0)
      }
    })
    useVueFocusTrap({
      enabled: isOpen,
      containerRef: panelRef,
      inert: true,
      sharedScrollLock: true
    })
    useVueBodyScrollLock(isOpen)

    watch(
      () => [status.value, formItemControl?.shakeTrigger.value] as const,
      () => {
        if (status.value === 'error') runShakeAnimation(rootRef.value)
      }
    )

    watch(isOpen, (open) => {
      if (!open) return
      nextTick(() => svRef.value?.focus())
    })

    watch(
      [isOpen, effectiveDisabled, locked],
      ([open, disabled, readOnly]) => {
        if (!open || disabled || readOnly) cancelDrag()
      },
      { flush: 'sync' }
    )

    onBeforeUnmount(() => dragDispose?.())

    function cancelDrag() {
      dragDispose?.()
      dragDispose = undefined
      if (sliderDrag) sliderDrag.cancelled = true
      previewHsva.value = null
    }

    function writeCommitted(next: string | null) {
      if (effectiveDisabled.value || locked.value) return
      const current = committed.value ?? null
      if (current === next) return
      if (isColorPickerEmpty(current) && (next == null || next === '')) return
      if (props.modelValue === undefined) innerValue.value = next
      emit('update:modelValue', next)
      formItemControl?.onChange(next)
    }

    function setOpenSafe(next: boolean) {
      if (effectiveDisabled.value || next === isOpen.value) return
      if (props.open === undefined) innerOpen.value = next
      emit('update:open', next)
    }

    function previewHsvaValue(next: HsvaColor) {
      if (!effectiveDisabled.value && !locked.value) previewHsva.value = next
    }

    function commitHsva(next: HsvaColor) {
      if (effectiveDisabled.value || locked.value) return
      const color = formatHsva(next, props.format, props.showAlpha)
      previewHsva.value = null
      inputInvalid.value = false
      textDirty.value = false
      if (externalValue.value === undefined) {
        baseHsva.value = next
        inputValue.value = color
      }
      writeCommitted(color)
    }

    function commitTextDraft() {
      if (effectiveDisabled.value || locked.value) return
      const parsed = parseColorToHsva(inputValue.value)
      if (parsed) {
        commitHsva(mergeHsvaHue(baseHsva.value, parsed))
        return
      }
      const invalid = inputValue.value.trim() !== ''
      textDirty.value = invalid
      inputInvalid.value = invalid
      previewHsva.value = null
      baseHsva.value = null
      writeCommitted(null)
    }

    const hasValue = computed(() => paintableHsva.value != null)
    const showClear = computed(
      () => props.clearable && hasValue.value && !effectiveDisabled.value && !locked.value
    )
    const displayColor = computed(() =>
      paintableHsva.value ? cssColorFromHsva(paintableHsva.value, props.showAlpha) : ''
    )
    const previewColor = computed(() => {
      if (previewHsva.value) return cssColorFromHsva(previewHsva.value, props.showAlpha)
      return displayColor.value
    })

    function handleTriggerKeydown(event: KeyboardEvent) {
      if (effectiveDisabled.value) return
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'ArrowDown') {
        event.preventDefault()
        setOpenSafe(!isOpen.value)
      } else if (event.key === 'Escape' && isOpen.value) {
        event.preventDefault()
        setOpenSafe(false)
      } else if ((event.key === 'Delete' || event.key === 'Backspace') && showClear.value) {
        event.preventDefault()
        handleClear()
      }
    }

    function handleFocusout(event: FocusEvent) {
      const next = event.relatedTarget as Node | null
      if (
        (rootRef.value && next && rootRef.value.contains(next)) ||
        (panelRef.value && next && panelRef.value.contains(next))
      ) {
        return
      }
      formItemControl?.onBlur()
      emit('blur', event)
    }

    function startSvDrag(event: PointerEvent) {
      if (effectiveDisabled.value || locked.value) return
      event.preventDefault()
      const { clientX, clientY, pointerId } = event
      const plane = event.currentTarget as HTMLElement
      const apply = (clientX: number, clientY: number) => {
        previewHsvaValue(
          hsvaFromSvPointer(
            clientX,
            clientY,
            plane.getBoundingClientRect(),
            editingHsva.value.h,
            editingHsva.value.a
          )
        )
      }
      apply(clientX, clientY)
      dragDispose?.()
      const session = createDocumentDragSession({
        startX: clientX,
        startY: clientY,
        pointerId,
        pointerTarget: plane,
        dragThreshold: 0,
        onMove: (payload) => apply(payload.currentX, payload.currentY),
        onEnd: ({ cancelled }) => {
          dragDispose = undefined
          if (cancelled) previewHsva.value = null
          else if (previewHsva.value) commitHsva(previewHsva.value)
        }
      })
      dragDispose = session.dispose
    }

    function handleSvKeydown(event: KeyboardEvent) {
      if (locked.value) return
      const step = event.shiftKey ? 10 : 2
      const current = editingHsva.value
      let next: HsvaColor | null = null
      if (event.key === 'ArrowRight') next = nudgeColorPickerSv(current, step, 0)
      else if (event.key === 'ArrowLeft') next = nudgeColorPickerSv(current, -step, 0)
      else if (event.key === 'ArrowUp') next = nudgeColorPickerSv(current, 0, step)
      else if (event.key === 'ArrowDown') next = nudgeColorPickerSv(current, 0, -step)
      if (!next) return
      event.preventDefault()
      commitHsva(next)
    }

    function renderSlider(kind: 'hue' | 'alpha') {
      const hue = kind === 'hue'
      const label = labels.value[kind]
      const position = (color: HsvaColor) => Math.round(hue ? color.h : color.a * 100)

      function edit(event: Event, commit: boolean) {
        const input = event.currentTarget as HTMLInputElement
        // A native range can still send input or change after cancellation.
        if (sliderDrag?.input === input && sliderDrag.cancelled) {
          input.value = String(position(baseHsva.value ?? DEFAULT_COLOR_PICKER_HSVA))
          return
        }
        const current = editingHsva.value
        const raw = Number(input.value)
        const next = hue
          ? applyColorPickerHue(current, raw)
          : applyColorPickerAlpha(current, raw / 100)
        if (commit) {
          sliderDrag = undefined
          commitHsva(next)
        } else {
          previewHsvaValue(next)
        }
      }

      return h('div', { class: colorPickerFieldClasses }, [
        h('label', { class: colorPickerChromeLabelClasses }, label),
        h('input', {
          type: 'range',
          min: 0,
          max: hue ? 360 : 100,
          value: position(editingHsva.value),
          class: colorPickerSliderTrackClasses,
          style: hue ? colorPickerHueTrackStyle : getColorPickerAlphaTrackStyle(editingHsva.value),
          'aria-label': label,
          'aria-readonly': locked.value || undefined,
          disabled: effectiveDisabled.value,
          onPointerdown: (event: PointerEvent) => {
            if (effectiveDisabled.value || locked.value) return
            sliderDrag = {
              input: event.currentTarget as HTMLInputElement,
              pointerId: event.pointerId,
              cancelled: false
            }
          },
          onPointercancel: (event: PointerEvent) => {
            if (sliderDrag?.pointerId === event.pointerId) cancelDrag()
          },
          onKeydown: (event: KeyboardEvent) => {
            const { key } = event
            if (key === 'Escape') cancelDrag()
            else if (
              key.startsWith('Arrow') ||
              ['Home', 'End', 'PageUp', 'PageDown'].includes(key)
            ) {
              sliderDrag = undefined
            }
          },
          onInput: (event: Event) => edit(event, false),
          onChange: (event: Event) => edit(event, true)
        })
      ])
    }

    function handlePreset(color: string) {
      if (locked.value) return
      const formatted = commitPresetColor(color, editingHsva.value, props.format, props.showAlpha)
      if (!formatted) return
      const next = parseColorToHsva(formatted)
      if (!next) return
      commitHsva(next)
      if (props.closeOnSelect) setOpenSafe(false)
    }

    function handleClear() {
      textDirty.value = false
      inputInvalid.value = false
      inputValue.value = ''
      baseHsva.value = null
      previewHsva.value = null
      writeCommitted(null)
    }

    expose({
      focus: () => triggerRef.value?.focus(),
      open: () => setOpenSafe(true),
      close: () => setOpenSafe(false)
    })

    return () => {
      const attrRecord = attrs as Record<string, unknown>
      const displayedHsva = previewHsva.value ?? paintableHsva.value
      const describedBy = mergeAriaDescribedBy(
        typeof attrRecord['aria-describedby'] === 'string'
          ? (attrRecord['aria-describedby'] as string)
          : undefined,
        formItemControl?.describedBy.value
      )
      const labelledby =
        typeof attrRecord['aria-labelledby'] === 'string' &&
        (attrRecord['aria-labelledby'] as string).trim()
          ? (attrRecord['aria-labelledby'] as string)
          : formItemControl?.labelId.value

      const triggerSwatchStyle: CSSProperties = {
        ...colorPickerCheckerboardStyle
      }
      if (hasValue.value) {
        triggerSwatchStyle.boxShadow = `inset 0 0 0 999px ${displayColor.value}`
      }

      const panel = isOpen.value
        ? renderVueOverlayTeleport(
            h(
              'div',
              {
                ref: panelRef,
                id: panelId,
                role: 'dialog',
                'aria-modal': 'true',
                'aria-label': labels.value.panelTitle,
                class: classNames(
                  colorPickerPanelClasses,
                  overlay.floatingClasses.value,
                  props.dropdownClassName
                ),
                style: overlay.floatingStyles.value,
                'data-positioned': overlay.positioned.value,
                'data-tiger-colorpicker-panel': '',
                onFocusout: handleFocusout
              },
              [
                h('div', { class: 'flex min-w-0 items-center justify-between gap-2' }, [
                  h(
                    'span',
                    { class: 'text-xs font-medium text-[var(--tiger-text)]' },
                    labels.value.panelTitle
                  ),
                  showClear.value
                    ? h(
                        'button',
                        {
                          type: 'button',
                          class: colorPickerClearButtonClasses,
                          'data-tiger-colorpicker-clear': '',
                          onClick: handleClear
                        },
                        labels.value.clear
                      )
                    : null
                ]),
                h(
                  'div',
                  {
                    ref: svRef,
                    class: colorPickerSvPlaneClasses,
                    style: getColorPickerSvPlaneStyle(editingHsva.value.h),
                    role: 'slider',
                    tabindex: effectiveDisabled.value ? -1 : 0,
                    'aria-label': `${labels.value.saturation}, ${labels.value.brightness}`,
                    'aria-valuemin': 0,
                    'aria-valuemax': 100,
                    'aria-valuenow': Math.round(editingHsva.value.s),
                    'aria-valuetext': `${labels.value.saturation} ${Math.round(editingHsva.value.s)}, ${labels.value.brightness} ${Math.round(editingHsva.value.v)}`,
                    'aria-readonly': locked.value || undefined,
                    'data-tiger-colorpicker-sv': '',
                    onPointerdown: startSvDrag,
                    onKeydown: handleSvKeydown
                  },
                  [
                    h('span', {
                      class: colorPickerSvThumbClasses,
                      style: {
                        left: `${editingHsva.value.s}%`,
                        top: `${100 - editingHsva.value.v}%`
                      },
                      'aria-hidden': 'true'
                    })
                  ]
                ),
                renderSlider('hue'),
                props.showAlpha ? renderSlider('alpha') : null,
                h('div', { class: colorPickerFieldClasses }, [
                  h(
                    'label',
                    { class: classNames(colorPickerChromeLabelClasses, 'uppercase') },
                    getColorPickerFormatLabel(props.format, labels.value)
                  ),
                  h('input', {
                    type: 'text',
                    class: classNames(
                      colorPickerInputClasses,
                      inputInvalid.value && 'border-[var(--tiger-error)]'
                    ),
                    value: inputValue.value,
                    'aria-label': labels.value.value,
                    'aria-invalid': inputInvalid.value || undefined,
                    'aria-describedby': inputInvalid.value ? inputErrorId : undefined,
                    disabled: effectiveDisabled.value,
                    readonly: locked.value,
                    onInput: (event: Event) => {
                      if (locked.value) return
                      const raw = (event.target as HTMLInputElement).value
                      textDirty.value = true
                      inputValue.value = raw
                      inputInvalid.value = raw.trim() !== '' && parseColorToHsva(raw) == null
                    },
                    onBlur: () => commitTextDraft(),
                    onKeydown: (event: KeyboardEvent) => {
                      if (event.key !== 'Enter') return
                      event.preventDefault()
                      commitTextDraft()
                    }
                  }),
                  inputInvalid.value
                    ? h(
                        'p',
                        {
                          id: inputErrorId,
                          class: 'text-xs text-[var(--tiger-error)]',
                          'aria-live': 'polite'
                        },
                        labels.value.invalidValueText
                      )
                    : null
                ]),
                h('div', { class: 'flex min-w-0 items-center gap-2' }, [
                  h('div', {
                    class: colorPickerPreviewClasses,
                    style: {
                      ...colorPickerCheckerboardStyle,
                      boxShadow: previewColor.value
                        ? `inset 0 0 0 999px ${previewColor.value}`
                        : undefined
                    },
                    role: 'img',
                    'aria-hidden': 'true'
                  }),
                  h(
                    'span',
                    { class: colorPickerValueClasses },
                    displayedHsva ? formatHsva(displayedHsva, props.format, props.showAlpha) : ''
                  )
                ]),
                props.presets && props.presets.length > 0
                  ? h(ColorSwatch, {
                      colors: props.presets,
                      modelValue: hasValue.value
                        ? formatHsva(paintableHsva.value!, props.format, props.showAlpha)
                        : undefined,
                      columns: Math.min(COLOR_PICKER_PRESET_COLUMNS, props.presets.length),
                      size: 'sm',
                      readOnly: locked.value,
                      ariaLabel: labels.value.swatches,
                      'onUpdate:modelValue': (color: string) => handlePreset(color)
                    })
                  : null,
                h('div', { class: selectDoneActionClasses }, [
                  h(
                    'button',
                    {
                      type: 'button',
                      class: selectDoneButtonClasses,
                      onClick: () => setOpenSafe(false)
                    },
                    labels.value.done
                  )
                ])
              ]
            ),
            overlay.target.value
          )
        : null

      return h(
        'div',
        {
          ...attrs,
          ref: rootRef,
          class: classNames(
            colorPickerBaseClasses,
            props.className,
            coerceClassValue(attrs.class),
            status.value === 'error' ? SHAKE_CLASS : undefined
          ),
          onFocusout: handleFocusout
        },
        [
          effectiveName.value
            ? h('input', {
                type: 'hidden',
                name: effectiveName.value,
                value: submittedValue.value,
                disabled: effectiveDisabled.value || undefined
              })
            : null,
          h(
            'button',
            {
              ref: triggerRef,
              type: 'button',
              id: effectiveId.value,
              class: getColorPickerTriggerClasses(
                props.size,
                effectiveDisabled.value,
                status.value
              ),
              'data-tiger-colorpicker-trigger': '',
              'aria-label': labelledby ? undefined : labels.value.trigger,
              'aria-labelledby': labelledby,
              'aria-describedby': describedBy,
              title: labels.value.trigger,
              'aria-haspopup': 'dialog',
              'aria-expanded': isOpen.value,
              'aria-controls': panelId,
              'aria-invalid': status.value === 'error' ? true : undefined,
              'aria-required': formItemControl?.required.value || undefined,
              disabled: effectiveDisabled.value,
              onClick: () => setOpenSafe(!isOpen.value),
              onKeydown: handleTriggerKeydown
            },
            [h('span', { class: colorPickerTriggerSwatchClasses, style: triggerSwatchStyle })]
          ),
          panel
        ]
      )
    }
  }
})

export default ColorPicker
