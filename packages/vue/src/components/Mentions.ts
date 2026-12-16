import {
  computed,
  defineComponent,
  h,
  inject,
  nextTick,
  onBeforeUnmount,
  ref,
  useId,
  watch,
  type CSSProperties,
  type PropType,
  type VNodeRef
} from 'vue'
import type {
  ComponentSize,
  FloatingPlacement,
  InputStatus,
  MentionOption,
  MentionsFilterOption,
  TigerLocale
} from '@expcat/tigercat-core'
import {
  SHAKE_CLASS,
  TIGER_CHROME_ATTR,
  callUnknownEventHandler,
  classNames,
  coerceClassValue,
  extractMentionQuery,
  filterMentionOptions,
  autoResizeTextarea,
  clearTextareaAutoResize,
  formatInputCountText,
  getEmptyLabels,
  getInputCountClasses,
  FIELD_EXTRA_ATTR,
  fieldExtraKind,
  getFieldExtrasHostClasses,
  getGroupedFieldExtraStackClasses,
  getInitialMentionsActiveIndex,
  getInputErrorClasses,
  getMentionOptionKey,
  getMentionsKeyIntent,
  getMentionsOptionClasses,
  getAutoCompleteVirtualItemHeight,
  getMentionsPanelStyle,
  shouldVirtualizeAutoCompleteList,
  getMentionsTextareaClasses,
  getPickerListboxAria,
  getPickerNavigationIndex,
  getPickerOptionAria,
  getPickerOptionId,
  insertMention,
  isImeCompositionEvent,
  readMentionSnapshot,
  mentionsDropdownClasses,
  mentionsEmptyStateClasses,
  mentionsListboxClasses,
  mergeAriaDescribedBy,
  mergeStyleValues,
  mergeTigerLocale,
  resolveLocaleText,
  runShakeAnimation,
  shouldOpenMentions
} from '@expcat/tigercat-core'
import {
  createMentionPointerActivity,
  getRefreshedMentionIndex,
  isSameMentionQuery
} from '../../../core/src/internal/mentions-activity'
import { renderVueOverlayTeleport, useVueAnchoredOverlay } from '../utils/overlay'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { useFixedListWindow } from './internal/useFixedListWindow'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'
import { INPUT_GROUP_INJECTION_KEY, type InputGroupContext } from './InputGroup'

export interface VueMentionsProps {
  modelValue?: string
  defaultValue?: string
  open?: boolean
  defaultOpen?: boolean
  prefix?: string | string[]
  options?: MentionOption[]
  placeholder?: string
  disabled?: boolean
  size?: ComponentSize
  rows?: number
  autoResize?: boolean
  maxRows?: number
  minRows?: number
  maxLength?: number
  showCount?: boolean
  readOnly?: boolean
  clearable?: boolean
  status?: InputStatus
  errorMessage?: string
  name?: string
  loading?: boolean
  filterOption?: MentionsFilterOption
  placement?: FloatingPlacement
  offset?: number
  dropdownClassName?: string
  getPopupContainer?: () => HTMLElement | null
  listHeight?: number
  locale?: Partial<TigerLocale>
  className?: string
}

export type MentionsProps = VueMentionsProps
export type { MentionOption }

export const Mentions = defineComponent({
  name: 'TigerMentions',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    open: { type: Boolean, default: undefined },
    defaultOpen: { type: Boolean, default: false },
    prefix: { type: [String, Array] as PropType<string | string[]>, default: '@' },
    options: { type: Array as PropType<MentionOption[]>, default: () => [] },
    placeholder: { type: String, default: undefined },
    disabled: Boolean,
    size: { type: String as PropType<ComponentSize>, default: undefined },
    rows: { type: Number, default: 3 },
    autoResize: { type: Boolean, default: false },
    maxRows: { type: Number, default: undefined },
    minRows: { type: Number, default: undefined },
    maxLength: { type: Number, default: undefined },
    showCount: { type: Boolean, default: false },
    readOnly: { type: Boolean, default: false },
    clearable: { type: Boolean, default: false },
    status: { type: String as PropType<InputStatus>, default: undefined },
    errorMessage: String,
    name: String,
    loading: Boolean,
    filterOption: {
      type: [Boolean, Function] as PropType<MentionsFilterOption>,
      default: true
    },
    placement: { type: String as PropType<FloatingPlacement>, default: 'bottom-start' },
    offset: { type: Number, default: 4 },
    dropdownClassName: String,
    getPopupContainer: { type: Function as PropType<() => HTMLElement | null> },
    listHeight: { type: Number, default: 256 },
    locale: { type: Object as PropType<Partial<TigerLocale>> },
    className: String
  },
  emits: ['update:modelValue', 'update:open', 'select', 'search', 'focus', 'blur'],
  setup(props, { emit, attrs, expose }) {
    const config = useTigerConfig()
    const inputGroup = inject<InputGroupContext | null>(INPUT_GROUP_INJECTION_KEY, null)
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const emptyLabels = computed(() => getEmptyLabels(mergedLocale.value))
    const loadingText = computed(() => mergedLocale.value?.common?.loadingText ?? 'Loading...')
    const resolvedEmptyText = computed(() => resolveLocaleText(emptyLabels.value.noResults))
    const instanceId = useId()
    const listboxId = `tiger-mentions-listbox-${instanceId}`
    const errorMsgId = `tiger-mentions-error-${instanceId}`

    const formValue = computed(() => formItemControl?.value.value)
    const initialValue =
      props.modelValue ??
      (typeof formValue.value === 'string' ? formValue.value : undefined) ??
      props.defaultValue
    const localValue = ref(initialValue ?? '')
    const localOpen = ref(props.defaultOpen)
    const query = ref('')
    const activeIndex = ref(-1)
    const mentionStartPos = ref(-1)
    const mentionSnapshot = ref<ReturnType<typeof readMentionSnapshot>>(null)
    const mentionEndPos = ref(-1)
    const mentionPrefix = ref('@')
    const dismissed = ref(false)
    const liveText = ref(initialValue ?? '')
    const textareaRef = ref<HTMLTextAreaElement | null>(null)
    const dropdownRef = ref<HTMLDivElement | null>(null)
    const pointerActivity = createMentionPointerActivity()
    onBeforeUnmount(pointerActivity.reset)
    let previousQueryWasLive = false

    const currentValue = computed(() =>
      props.modelValue !== undefined
        ? props.modelValue
        : typeof formValue.value === 'string'
          ? formValue.value
          : localValue.value
    )
    const isOpen = computed(() => (props.open !== undefined ? props.open : localOpen.value))
    const inGroup = computed(() => inputGroup != null)
    const effectiveSize = computed(() => props.size ?? inputGroup?.size ?? 'md')
    const status = computed<InputStatus>(
      () => props.status ?? formItemControl?.status.value ?? 'default'
    )
    const effectiveDisabled = computed(
      () => props.disabled || (formItemControl?.disabled.value ?? false)
    )
    const filteredOptions = computed(() =>
      filterMentionOptions(props.options, query.value, props.filterOption)
    )
    const mentionWindow = useFixedListWindow({
      enabled: () =>
        shouldVirtualizeAutoCompleteList(
          filteredOptions.value.length,
          props.listHeight,
          effectiveSize.value
        ),
      activeIndex: () => activeIndex.value,
      itemHeight: () => getAutoCompleteVirtualItemHeight(effectiveSize.value),
      viewport: () => props.listHeight,
      count: () => filteredOptions.value.length
    })
    const expanded = computed(
      () =>
        isOpen.value &&
        shouldOpenMentions({
          query:
            mentionStartPos.value >= 0
              ? {
                  query: query.value,
                  startPos: mentionStartPos.value,
                  prefix: mentionPrefix.value
                }
              : null,
          filteredCount: filteredOptions.value.length,
          loading: props.loading
        })
    )
    const activeError = computed(() => status.value === 'error' && !!props.errorMessage)
    const isReadOnly = computed(() => Boolean(props.readOnly))
    const composing = ref(false)
    const hasExtras = computed(
      () =>
        activeError.value ||
        props.showCount ||
        (props.clearable && currentValue.value.length > 0 && !effectiveDisabled.value)
    )

    watch(
      () => [props.modelValue, formValue.value] as const,
      ([model, controlValue]) => {
        const source =
          model !== undefined ? model : typeof controlValue === 'string' ? controlValue : undefined
        if (source === undefined) return
        if (source !== localValue.value) localValue.value = source
      }
    )

    watch(
      () =>
        [currentValue.value, props.autoResize, props.minRows, props.maxRows, props.rows] as const,
      () => {
        nextTick(() => {
          if (!textareaRef.value) return
          if (!props.autoResize) {
            clearTextareaAutoResize(textareaRef.value)
            return
          }
          autoResizeTextarea(textareaRef.value, {
            minRows: props.minRows ?? props.rows,
            maxRows: props.maxRows
          })
        })
      },
      { immediate: true }
    )

    watch(
      () => [status.value, formItemControl?.shakeTrigger.value] as const,
      (current, previous) => {
        if (!previous) return
        if (current[0] === 'error') runShakeAnimation(textareaRef.value)
      },
      { flush: 'post' }
    )

    function setOpen(next: boolean) {
      if (next === isOpen.value) return
      if (props.open === undefined) localOpen.value = next
      emit('update:open', next)
    }

    function commitValue(next: string, caret?: number) {
      const controlled = props.modelValue !== undefined || typeof formValue.value === 'string'
      const changed = next !== currentValue.value
      if (!controlled) {
        liveText.value = next
        localValue.value = next
        if (textareaRef.value) textareaRef.value.value = next
      }
      if (changed) {
        emit('update:modelValue', next)
        formItemControl?.onChange(next)
      }
      if (controlled) {
        nextTick(() => {
          const shown = currentValue.value
          const textarea = textareaRef.value
          liveText.value = shown
          if (textarea && textarea.value !== shown) {
            textarea.value = shown
          }
          if (shown !== next && !dismissed.value) syncFromField(textarea)
        })
      }
      if (caret !== undefined) {
        nextTick(() => {
          if (textareaRef.value?.value === next) {
            textareaRef.value.setSelectionRange(caret, caret)
          }
        })
      }
    }

    function applyQuery(text: string, cursor: number) {
      const result = extractMentionQuery(text, cursor, props.prefix)
      if (result) {
        mentionEndPos.value = cursor
        mentionSnapshot.value = { ...result, text, cursor }
        if (
          mentionStartPos.value === result.startPos &&
          mentionPrefix.value === result.prefix &&
          query.value === result.query
        ) {
          return
        }
        mentionStartPos.value = result.startPos
        mentionPrefix.value = result.prefix
        query.value = result.query
        emit('search', result.query, result.prefix)
        const nextFiltered = filterMentionOptions(props.options, result.query, props.filterOption)
        setOpen(
          shouldOpenMentions({
            query: result,
            filteredCount: nextFiltered.length,
            loading: props.loading
          })
        )
        activeIndex.value = getInitialMentionsActiveIndex(nextFiltered)
        return
      }
      mentionStartPos.value = -1
      mentionEndPos.value = -1
      mentionSnapshot.value = null
      query.value = ''
      setOpen(false)
      activeIndex.value = -1
    }

    watch(
      () => [props.options, props.loading] as const,
      () => {
        if (dismissed.value) return
        const textarea = textareaRef.value
        const text = textarea?.value ?? currentValue.value
        const result = extractMentionQuery(
          text,
          textarea?.selectionStart ?? text.length,
          props.prefix
        )
        if (!result) return
        const nextFiltered = filterMentionOptions(props.options, result.query, props.filterOption)
        setOpen(
          shouldOpenMentions({
            query: result,
            filteredCount: nextFiltered.length,
            loading: props.loading
          })
        )
      }
    )

    watch(
      [
        filteredOptions,
        isOpen,
        mentionStartPos,
        mentionPrefix,
        query,
        currentValue,
        () => props.prefix
      ],
      (
        [options, open, startPos, prefix, query],
        [previousOptions, wasOpen, oldStart, oldPrefix, oldQuery]
      ) => {
        const field = textareaRef.value
        const session = { startPos, prefix, query }
        const live =
          open &&
          !!field &&
          isSameMentionQuery(
            extractMentionQuery(field.value, field.selectionStart, props.prefix),
            session
          )
        const sameSession =
          live &&
          previousQueryWasLive &&
          isSameMentionQuery(session, { startPos: oldStart, prefix: oldPrefix, query: oldQuery })
        previousQueryWasLive = live
        if (!sameSession) pointerActivity.reset()
        if (!open || (wasOpen && previousOptions === options)) return
        if (sameSession) {
          pointerActivity.preserveOnRefresh(() => dropdownRef.value, previousOptions, options)
        }
        activeIndex.value = getRefreshedMentionIndex(
          options,
          activeIndex.value,
          sameSession ? previousOptions : undefined
        )
      },
      { flush: 'post' }
    )

    function closeDropdown() {
      dismissed.value = true
      pointerActivity.reset()
      setOpen(false)
      activeIndex.value = -1
    }

    const overlay = useVueAnchoredOverlay({
      enabled: expanded,
      referenceRef: textareaRef,
      floatingRef: dropdownRef,
      containerRef: textareaRef,
      placement: () => props.placement ?? 'bottom-start',
      offset: () => props.offset ?? 4,
      layout: 'fullscreen-sm',
      matchReferenceWidth: true,
      dismissOnOutside: true,
      dismissOnEscape: true,
      restoreFocusOnDismiss: true,
      getContainer: () => props.getPopupContainer?.() ?? null,
      onDismiss: closeDropdown
    })

    function selectOption(option: MentionOption) {
      if (option.disabled || effectiveDisabled.value || isReadOnly.value || composing.value) return
      const textarea = textareaRef.value
      const text = textarea?.value ?? liveText.value ?? currentValue.value
      const cursor = textarea?.selectionStart ?? text.length
      const snapshot = readMentionSnapshot(text, cursor, props.prefix) ?? mentionSnapshot.value
      if (!snapshot) return
      const result = insertMention({
        text: snapshot.text,
        mentionStart: snapshot.startPos,
        cursor: snapshot.cursor,
        prefix: snapshot.prefix,
        value: option.value
      })
      if (props.maxLength !== undefined && result.value.length > props.maxLength) return
      commitValue(result.value, result.caret)
      emit('select', option)
      mentionStartPos.value = -1
      mentionEndPos.value = -1
      query.value = ''
      closeDropdown()
      textarea?.focus()
    }

    function syncFromField(field?: HTMLTextAreaElement | null) {
      const textarea = field ?? textareaRef.value
      const text = textarea?.value ?? currentValue.value
      const cursor = textarea?.selectionStart ?? text.length
      liveText.value = text
      applyQuery(text, cursor)
    }

    function handleInput(event: Event) {
      if (effectiveDisabled.value || isReadOnly.value) return
      dismissed.value = false
      const target = event.target as HTMLTextAreaElement
      liveText.value = target.value
      commitValue(target.value)
      applyQuery(target.value, target.selectionStart ?? target.value.length)
    }

    function handleKeydown(event: KeyboardEvent) {
      if (composing.value || isImeCompositionEvent(event) || isReadOnly.value) return
      const intent = getMentionsKeyIntent(event.key, expanded.value)
      switch (intent.type) {
        case 'navigate':
          event.preventDefault()
          activeIndex.value = getPickerNavigationIndex(
            filteredOptions.value,
            activeIndex.value,
            intent.key
          )
          return
        case 'select-active': {
          const option = filteredOptions.value[activeIndex.value]
          if (!option || option.disabled) return
          event.preventDefault()
          selectOption(option)
          return
        }
        case 'close':
          event.preventDefault()
          closeDropdown()
          return
        default:
          return
      }
    }

    function handleFocusOut(event: FocusEvent) {
      const next = event.relatedTarget as Node | null
      if (
        (textareaRef.value && next && textareaRef.value.contains(next)) ||
        (dropdownRef.value && next && dropdownRef.value.contains(next))
      ) {
        return
      }
      closeDropdown()
      formItemControl?.onBlur()
      emit('blur', event)
    }

    expose({
      focus: () => textareaRef.value?.focus(),
      textarea: textareaRef,
      open: () => setOpen(true),
      close: closeDropdown
    })

    return () => {
      const renderMentionRows = () => {
        const options = filteredOptions.value
        const virtualize = shouldVirtualizeAutoCompleteList(
          options.length,
          props.listHeight,
          effectiveSize.value
        )
        const range = mentionWindow.range.value
        const source =
          virtualize && range.endIndex >= range.startIndex
            ? options.slice(range.startIndex, range.endIndex + 1)
            : options
        const nodes = source.map((option, offset) => {
          const index = virtualize ? range.startIndex + offset : offset
          const isActive = index === activeIndex.value
          return h(
            'div',
            {
              key: getMentionOptionKey(option, index),
              id: getPickerOptionId(listboxId, index),
              'data-active': isActive || undefined,
              ...getPickerOptionAria({
                selected: false,
                disabled: !!option.disabled
              }),
              class: getMentionsOptionClasses({
                isActive,
                isDisabled: !!option.disabled,
                size: effectiveSize.value
              }),
              ...styleProp(
                virtualize
                  ? { height: `${getAutoCompleteVirtualItemHeight(effectiveSize.value)}px` }
                  : undefined
              ),
              onMousedown: (event: Event) => event.preventDefault(),
              onClick: () => selectOption(option),
              onMouseenter: (event: MouseEvent) => {
                if (
                  pointerActivity.enter(event, event.currentTarget as HTMLElement) &&
                  !option.disabled
                ) {
                  activeIndex.value = index
                }
              },
              onMousemove: (event: MouseEvent) => {
                if (pointerActivity.move(event) && !option.disabled) activeIndex.value = index
              }
            },
            option.label
          )
        })
        if (!virtualize) return nodes
        return [
          h('div', { style: { height: `${range.totalHeight}px`, position: 'relative' } }, [
            h('div', { style: { transform: `translateY(${range.offsetTop}px)` } }, nodes)
          ])
        ]
      }
      const { class: attrClass, style: attrStyle, ...restAttrs } = attrs
      const ariaLabel =
        typeof restAttrs['aria-label'] === 'string' ? restAttrs['aria-label'] : undefined
      const attrLabelledby =
        typeof restAttrs['aria-labelledby'] === 'string' ? restAttrs['aria-labelledby'] : undefined
      const labelledby = attrLabelledby?.trim() ? attrLabelledby : formItemControl?.labelId.value
      const describedBy = mergeAriaDescribedBy(
        mergeAriaDescribedBy(
          typeof restAttrs['aria-describedby'] === 'string'
            ? restAttrs['aria-describedby']
            : undefined,
          activeError.value ? errorMsgId : undefined
        ),
        formItemControl?.describedBy.value
      )
      const attrId = typeof restAttrs.id === 'string' ? restAttrs.id : undefined
      const effectiveId = attrId ?? formItemControl?.id.value
      const effectiveName = props.name ?? formItemControl?.name.value
      const textareaAria = {
        'aria-haspopup': 'listbox' as const,
        'aria-controls': expanded.value
          ? filteredOptions.value.length > 0
            ? listboxId
            : `${listboxId}-popup`
          : undefined,
        'aria-activedescendant':
          expanded.value &&
          filteredOptions.value[activeIndex.value] &&
          mentionWindow.activeInWindow.value
            ? getPickerOptionId(listboxId, activeIndex.value)
            : undefined,
        'aria-autocomplete': 'list' as const,
        'data-state': expanded.value ? 'open' : 'closed'
      }

      const textarea = h('textarea', {
        ...restAttrs,
        ...textareaAria,
        ref: textareaRef,
        class: classNames(
          getMentionsTextareaClasses({
            size: effectiveSize.value,
            status: status.value,
            inGroup: inGroup.value && !hasExtras.value
          }),
          props.autoResize ? 'resize-none' : undefined,
          !hasExtras.value ? props.className : undefined,
          !hasExtras.value ? coerceClassValue(attrClass) : undefined
        ),
        ...(!hasExtras.value ? styleProp(mergeStyleValues(undefined, attrStyle)) : undefined),
        value: currentValue.value,
        placeholder: props.placeholder,
        disabled: effectiveDisabled.value,
        readonly: isReadOnly.value || undefined,
        onKeyup: (event: KeyboardEvent) => {
          if (!isReadOnly.value && !effectiveDisabled.value) {
            syncFromField(event.target as HTMLTextAreaElement)
          }
          callUnknownEventHandler(restAttrs.onKeyup, event)
        },
        onClick: (event: MouseEvent) => {
          if (!isReadOnly.value && !effectiveDisabled.value) {
            syncFromField(event.target as HTMLTextAreaElement)
          }
          callUnknownEventHandler(restAttrs.onClick, event)
        },
        onCompositionstart: (event: CompositionEvent) => {
          composing.value = true
          callUnknownEventHandler(restAttrs.onCompositionstart, event)
        },
        onCompositionend: (event: CompositionEvent) => {
          composing.value = false
          callUnknownEventHandler(restAttrs.onCompositionend, event)
        },
        maxlength: props.maxLength,
        rows: props.rows,
        name: effectiveName,
        id: effectiveId,
        'aria-label': ariaLabel,
        'aria-labelledby': labelledby,
        'aria-invalid': status.value === 'error' ? true : restAttrs['aria-invalid'],
        'aria-required': formItemControl?.required.value ? true : restAttrs['aria-required'],
        'aria-describedby': describedBy,
        [TIGER_CHROME_ATTR]: '',
        onInput: (event: Event) => {
          handleInput(event)
          callUnknownEventHandler(restAttrs.onInput, event)
        },
        onKeydown: (event: KeyboardEvent) => {
          handleKeydown(event)
          callUnknownEventHandler(restAttrs.onKeydown, event)
        },
        onFocus: (event: FocusEvent) => emit('focus', event),
        onFocusout: (event: FocusEvent) => {
          handleFocusOut(event)
          callUnknownEventHandler(restAttrs.onFocusout, event)
        },
        onAnimationend: () => textareaRef.value?.classList.remove(SHAKE_CLASS)
      })

      const dropdown = expanded.value
        ? renderVueOverlayTeleport(
            h(
              'div',
              {
                id: filteredOptions.value.length > 0 ? undefined : `${listboxId}-popup`,
                ref: dropdownRef,
                class: classNames(
                  mentionsDropdownClasses,
                  overlay.floatingClasses.value,
                  props.dropdownClassName
                ),
                style: overlay.floatingStyles.value as CSSProperties,
                'data-positioned': overlay.positioned.value,
                onMousedown: (event: Event) => event.preventDefault()
              },
              [
                props.loading && filteredOptions.value.length === 0
                  ? h(
                      'div',
                      { class: mentionsEmptyStateClasses, role: 'status', 'aria-live': 'polite' },
                      loadingText.value
                    )
                  : filteredOptions.value.length === 0
                    ? h(
                        'div',
                        { class: mentionsEmptyStateClasses, role: 'status', 'aria-live': 'polite' },
                        resolvedEmptyText.value
                      )
                    : h(
                        'div',
                        {
                          class: mentionsListboxClasses,
                          style: shouldVirtualizeAutoCompleteList(
                            filteredOptions.value.length,
                            props.listHeight,
                            effectiveSize.value
                          )
                            ? { height: `${props.listHeight}px`, overflow: 'auto' }
                            : getMentionsPanelStyle(props.listHeight),
                          ref: (shouldVirtualizeAutoCompleteList(
                            filteredOptions.value.length,
                            props.listHeight,
                            effectiveSize.value
                          )
                            ? mentionWindow.bindRef
                            : undefined) as VNodeRef | undefined,
                          onScroll: shouldVirtualizeAutoCompleteList(
                            filteredOptions.value.length,
                            props.listHeight,
                            effectiveSize.value
                          )
                            ? mentionWindow.onScroll
                            : undefined,
                          onMousemove: pointerActivity.move,
                          onMouseleave: pointerActivity.leave,
                          ...getPickerListboxAria({ id: listboxId })
                        },
                        renderMentionRows()
                      )
              ]
            ),
            overlay.target.value
          )
        : null

      if (!hasExtras.value) {
        return [textarea, dropdown]
      }

      const messages = [
        props.clearable && currentValue.value && !effectiveDisabled.value && !isReadOnly.value
          ? h(
              'button',
              {
                type: 'button',
                class: 'self-end text-sm text-[var(--tiger-text-secondary)]',
                'aria-label': mergedLocale.value?.common?.clearText ?? 'Clear',
                onClick: () => commitValue('')
              },
              '×'
            )
          : null,
        activeError.value
          ? h(
              'div',
              {
                id: errorMsgId,
                class: getInputErrorClasses(effectiveSize.value),
                'aria-live': 'polite'
              },
              props.errorMessage
            )
          : null,
        props.showCount
          ? h(
              'div',
              {
                class: getInputCountClasses(
                  props.maxLength !== undefined && currentValue.value.length > props.maxLength
                )
              },
              formatInputCountText(currentValue.value.length, props.maxLength)
            )
          : null
      ].filter((node) => node != null)

      const hostProps = {
        class: classNames(
          getFieldExtrasHostClasses(inGroup.value),
          props.className,
          coerceClassValue(attrClass)
        ),
        ...styleProp(mergeStyleValues(undefined, attrStyle))
      }
      if (!inGroup.value) return h('div', hostProps, [textarea, ...messages, dropdown])

      return h('div', hostProps, [
        textarea,
        h(
          'div',
          {
            class: getGroupedFieldExtraStackClasses(),
            [FIELD_EXTRA_ATTR]: fieldExtraKind(messages.length)
          },
          messages
        ),
        dropdown
      ])
    }
  }
})

export default Mentions
