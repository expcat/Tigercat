import {
  defineComponent,
  h,
  ref,
  computed,
  watch,
  inject,
  onMounted,
  onBeforeUnmount,
  PropType
} from 'vue'
import {
  callUnknownEventHandler,
  applyMarkdownToolbarAction,
  classNames,
  coerceClassValue,
  createDefaultMarkdownToolbar,
  findMarkdownHotkeyMatch,
  getMarkdownBodyClasses,
  resolveMarkdownPanes,
  isMarkdownNarrowViewport,
  subscribeMarkdownNarrow,
  shouldCommitEditorValue,
  syncEditorTextareaValue,
  getMarkdownContainerClasses,
  htmlToMarkdown,
  lockedPaneScroll,
  markdownHeadings,
  sanitizeHtml,
  getMarkdownToolbarButtonClasses,
  isMarkdownToolbarSeparator,
  markdownEditorEmptyPreviewClasses,
  markdownEditorPreviewClasses,
  markdownEditorSplitDividerClasses,
  markdownEditorTextareaClasses,
  markdownEditorToolbarClasses,
  markdownEditorToolbarGroupClasses,
  markdownEditorToolbarSeparatorClasses,
  parseMarkdownHeight,
  renderMarkdownToHtml,
  mergeTigerLocale,
  getMarkdownEditorLabels,
  handleTabKey,
  resolveEditorTabAction,
  nextToolbarRovingIndex,
  getMarkdownToolbarButtons,
  type MarkdownEditorMode,
  type MarkdownRenderer,
  type MarkdownToolbarButton,
  type MarkdownToolbarItem,
  type TigerLocale,
  type TigerLocaleMarkdownEditor
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'

const modes: MarkdownEditorMode[] = ['edit', 'split', 'preview']

export interface VueMarkdownEditorProps {
  modelValue?: string
  defaultValue?: string
  placeholder?: string
  mode?: MarkdownEditorMode
  defaultMode?: MarkdownEditorMode
  toolbar?: MarkdownToolbarItem[] | false
  showModeSwitch?: boolean
  height?: number | string
  readOnly?: boolean
  disabled?: boolean
  renderer?: MarkdownRenderer
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleMarkdownEditor>
  className?: string
  bind?: { html?: string; lockScroll?: boolean }
  style?: Record<string, string | number>
  tabSize?: number
  ariaLabel?: string
  name?: string
  id?: string
}

export const MarkdownEditor = defineComponent({
  name: 'TigerMarkdownEditor',
  inheritAttrs: false,
  props: {
    modelValue: { type: String, default: undefined },
    defaultValue: { type: String, default: '' },
    placeholder: { type: String, default: undefined },
    mode: {
      type: String as PropType<MarkdownEditorMode>,
      default: undefined
    },
    defaultMode: {
      type: String as PropType<MarkdownEditorMode>,
      default: 'split' as MarkdownEditorMode
    },
    toolbar: {
      type: [Array, Boolean] as PropType<MarkdownToolbarItem[] | false>,
      default: undefined
    },
    showModeSwitch: { type: Boolean, default: true },
    height: {
      type: [Number, String] as PropType<number | string>,
      default: 360
    },
    readOnly: { type: Boolean, default: false },
    disabled: { type: Boolean, default: false },
    renderer: {
      type: Object as PropType<MarkdownRenderer>,
      default: undefined
    },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleMarkdownEditor>>, default: undefined },
    className: { type: String, default: undefined },
    bind: {
      type: Object as PropType<{ html?: string; lockScroll?: boolean }>,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    },
    tabSize: { type: Number, default: 2 },
    ariaLabel: { type: String, default: undefined },
    name: { type: String, default: undefined },
    id: { type: String, default: undefined }
  },
  emits: ['update:modelValue', 'change', 'update:mode', 'mode-change'],
  setup(props, { emit, attrs, expose }) {
    const config = useTigerConfig()
    const formItemControl = inject<VueFormItemControlContext | null>(
      FORM_ITEM_CONTROL_INJECTION_KEY,
      null
    )
    const internalValue = ref(props.defaultValue || '')
    const internalMode = ref<MarkdownEditorMode>(props.defaultMode)
    const textareaRef = ref<HTMLTextAreaElement | null>(null)
    const previewRef = ref<HTMLElement | null>(null)
    let lockingScroll = false
    const allowTabExit = ref(false)
    const pendingSelection = ref<{ start: number; end: number } | null>(null)
    const formatToolbarIndex = ref(0)
    const composing = ref(false)
    const narrow = ref(false)
    const narrowPane = ref<'edit' | 'preview'>('edit')
    const previewHtml = ref('')

    function syncLockedPane(source: HTMLElement, target: HTMLElement | null) {
      if (!props.bind?.lockScroll || !target || lockingScroll) return
      lockingScroll = true
      target.scrollTop = lockedPaneScroll(
        source.scrollTop,
        Math.max(0, source.scrollHeight - source.clientHeight),
        Math.max(0, target.scrollHeight - target.clientHeight)
      )
      lockingScroll = false
    }

    const formValue = computed(() => formItemControl?.value.value)
    const currentValue = computed(() => {
      if (props.modelValue !== undefined) return props.modelValue
      if (typeof formValue.value === 'string') return formValue.value
      return internalValue.value
    })
    const currentMode = computed(() => props.mode ?? internalMode.value)
    const panes = computed(() =>
      resolveMarkdownPanes(currentMode.value, narrow.value, narrowPane.value)
    )
    const canEdit = computed(() => panes.value.edit)
    const showFormattingToolbar = computed(
      () => props.toolbar !== false && canEdit.value && !props.readOnly
    )
    const showTopbar = computed(
      () =>
        showFormattingToolbar.value ||
        props.showModeSwitch ||
        (narrow.value && currentMode.value === 'split')
    )
    const showEditor = computed(() => panes.value.edit)
    const showPreview = computed(() => panes.value.preview)
    if (showPreview.value) {
      previewHtml.value = renderMarkdownToHtml(currentValue.value, props.renderer)
    }
    let previewTimer = 0
    watch([currentValue, () => props.renderer, showPreview], (_, prev) => {
      if (previewTimer) {
        window.clearTimeout(previewTimer)
        previewTimer = 0
      }
      if (!showPreview.value) return
      if (!prev[2]) {
        previewHtml.value = renderMarkdownToHtml(currentValue.value, props.renderer)
        return
      }
      previewTimer = window.setTimeout(() => {
        previewTimer = 0
        if (!showPreview.value) return
        previewHtml.value = renderMarkdownToHtml(currentValue.value, props.renderer)
      }, 200)
    })
    onMounted(() => {
      narrow.value = isMarkdownNarrowViewport()
      const stop = subscribeMarkdownNarrow(() => {
        narrow.value = isMarkdownNarrowViewport()
      })
      onBeforeUnmount(() => {
        stop()
        if (previewTimer) window.clearTimeout(previewTimer)
      })
      syncEditorTextareaValue(textareaRef.value, currentValue.value, false)
    })
    watch(
      [currentValue, textareaRef],
      ([value]) => {
        syncEditorTextareaValue(textareaRef.value, value, composing.value)
      },
      { flush: 'post' }
    )
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getMarkdownEditorLabels(mergedLocale.value, props.labels))
    const toolbarItems = computed(() =>
      props.toolbar === false ? [] : (props.toolbar ?? createDefaultMarkdownToolbar(labels.value))
    )
    const toolbarButtons = computed(() => getMarkdownToolbarButtons(toolbarItems.value))
    const modeLabels = computed<Record<MarkdownEditorMode, string>>(() => ({
      edit: labels.value.editModeLabel,
      split: labels.value.splitModeLabel,
      preview: labels.value.previewModeLabel
    }))
    const effectiveId = computed(() => props.id ?? formItemControl?.id.value)
    const effectiveName = computed(() => props.name ?? formItemControl?.name.value)
    const effectiveDisabled = computed(
      () => props.disabled || (formItemControl?.disabled.value ?? false)
    )

    expose({
      focus: () => textareaRef.value?.focus(),
      textarea: textareaRef
    })

    const containerClasses = computed(() =>
      classNames(
        getMarkdownContainerClasses(effectiveDisabled.value, props.className),
        coerceClassValue(attrs.class)
      )
    )

    const containerStyle = computed(() => {
      const parsedHeight = parseMarkdownHeight(props.height)
      return {
        ...(parsedHeight ? { height: parsedHeight } : {}),
        ...(props.style as Record<string, string | number> | undefined),
        ...(attrs.style as Record<string, string> | undefined)
      }
    })

    function commitValue(nextValue: string) {
      if (props.modelValue === undefined) internalValue.value = nextValue
      emit('update:modelValue', nextValue)
      emit('change', nextValue)
      formItemControl?.onChange(nextValue)
    }

    function commitMode(nextMode: MarkdownEditorMode) {
      if (props.mode === undefined) internalMode.value = nextMode
      emit('update:mode', nextMode)
      emit('mode-change', nextMode)
    }

    watch(
      currentValue,
      () => {
        const pending = pendingSelection.value
        if (!pending) return
        pendingSelection.value = null
        const textarea = textareaRef.value
        if (!textarea) return
        textarea.selectionStart = pending.start
        textarea.selectionEnd = pending.end
        textarea.focus()
      },
      { flush: 'post' }
    )

    function applyToolbarButton(button: MarkdownToolbarButton) {
      if (props.readOnly || effectiveDisabled.value || !canEdit.value) return
      const textarea = textareaRef.value
      if (!textarea) return
      const selection = {
        value: currentValue.value,
        selectionStart: textarea.selectionStart,
        selectionEnd: textarea.selectionEnd
      }
      const result = applyMarkdownToolbarAction(button, selection, labels.value)
      pendingSelection.value = { start: result.selectionStart, end: result.selectionEnd }
      commitValue(result.value)
    }

    function handleKeydown(event: KeyboardEvent) {
      const action = resolveEditorTabAction(event, {
        readOnly: props.readOnly,
        disabled: effectiveDisabled.value,
        allowTabExit: allowTabExit.value
      })
      if (action === 'arm-exit') {
        allowTabExit.value = true
        return
      }
      if (action === 'indent' || action === 'outdent') {
        event.preventDefault()
        allowTabExit.value = false
        const textarea = event.currentTarget as HTMLTextAreaElement
        const result = handleTabKey(
          textarea.value,
          textarea.selectionStart,
          textarea.selectionEnd,
          props.tabSize,
          { shift: action === 'outdent' }
        )
        pendingSelection.value = { start: result.selectionStart, end: result.selectionEnd }
        commitValue(result.value)
        return
      }
      if (event.key !== 'Tab') allowTabExit.value = false

      if (props.readOnly || effectiveDisabled.value || composing.value) return
      const match = findMarkdownHotkeyMatch(toolbarItems.value, event)
      if (match) {
        event.preventDefault()
        applyToolbarButton(match)
      }
    }

    function handleFormatToolbarKeydown(event: KeyboardEvent) {
      const next = nextToolbarRovingIndex(
        formatToolbarIndex.value,
        toolbarButtons.value.length,
        event.key
      )
      if (next === null) return
      event.preventDefault()
      formatToolbarIndex.value = next
      const buttons = (event.currentTarget as HTMLElement).querySelectorAll('button')
      buttons[next]?.focus()
    }

    return () => {
      const { class: _attrClass, style: _attrStyle, ...restAttrs } = attrs
      const toolbarNode = showTopbar.value
        ? h('div', { class: markdownEditorToolbarClasses }, [
            showFormattingToolbar.value
              ? h(
                  'div',
                  {
                    class: markdownEditorToolbarGroupClasses,
                    role: 'toolbar',
                    'aria-label': labels.value.formattingToolbarAriaLabel,
                    onKeydown: handleFormatToolbarKeydown
                  },
                  toolbarItems.value.map((item, index) => {
                    if (isMarkdownToolbarSeparator(item)) {
                      return h('div', {
                        key: `separator-${index}`,
                        class: markdownEditorToolbarSeparatorClasses,
                        role: 'separator',
                        'aria-orientation': 'vertical'
                      })
                    }
                    const buttonIndex = toolbarButtons.value.findIndex(
                      (entry) => entry.name === item.name
                    )
                    return h(
                      'button',
                      {
                        key: item.name,
                        type: 'button',
                        class: getMarkdownToolbarButtonClasses(false),
                        title: item.tooltip ?? item.label,
                        'aria-label': item.tooltip ?? item.label,
                        tabindex: buttonIndex === formatToolbarIndex.value ? 0 : -1,
                        disabled: effectiveDisabled.value || props.readOnly,
                        onMousedown: (event: Event) => event.preventDefault(),
                        onClick: () => applyToolbarButton(item)
                      },
                      item.icon
                        ? h(
                            'svg',
                            {
                              viewBox: item.icon.viewBox ?? '0 0 24 24',
                              width: '16',
                              height: '16',
                              'aria-hidden': 'true'
                            },
                            [h('path', { d: item.icon.path, fill: 'currentColor' })]
                          )
                        : item.label
                    )
                  })
                )
              : h('span'),
            props.showModeSwitch
              ? h(
                  'div',
                  {
                    class: markdownEditorToolbarGroupClasses,
                    role: 'toolbar',
                    'aria-label': labels.value.modeToolbarAriaLabel
                  },
                  modes.map((item) =>
                    h(
                      'button',
                      {
                        key: item,
                        type: 'button',
                        class: getMarkdownToolbarButtonClasses(currentMode.value === item),
                        'aria-label': modeLabels.value[item],
                        'aria-pressed': currentMode.value === item,
                        disabled: effectiveDisabled.value,
                        onClick: () => commitMode(item)
                      },
                      modeLabels.value[item]
                    )
                  )
                )
              : null
          ])
        : null

      const textareaNode = showEditor.value
        ? h('textarea', {
            ...restAttrs,
            ref: textareaRef,
            class: markdownEditorTextareaClasses,
            onCompositionstart: () => {
              composing.value = true
            },
            onCompositionend: (event: CompositionEvent) => {
              composing.value = false
              commitValue((event.target as HTMLTextAreaElement).value)
            },
            onInput: (event: Event) => {
              const native = event as InputEvent
              if (!shouldCommitEditorValue(composing.value || native.isComposing)) return
              commitValue((event.target as HTMLTextAreaElement).value)
            },
            onKeydown: (event: KeyboardEvent) => {
              handleKeydown(event)
              callUnknownEventHandler(restAttrs.onKeydown, event)
            },
            onBlur: (event: FocusEvent) => {
              formItemControl?.onBlur()
              callUnknownEventHandler(restAttrs.onBlur, event)
            },
            onScroll: (event: Event) => {
              syncLockedPane(event.currentTarget as HTMLElement, previewRef.value)
            },
            placeholder: props.placeholder,
            readonly: props.readOnly || effectiveDisabled.value,
            disabled: effectiveDisabled.value,
            spellcheck: true,
            id: effectiveId.value,
            name: effectiveName.value,
            'aria-label':
              props.ariaLabel ??
              (restAttrs['aria-label'] as string | undefined) ??
              labels.value.editorAriaLabel,
            'aria-labelledby':
              (restAttrs['aria-labelledby'] as string | undefined) ??
              formItemControl?.labelId.value,
            'aria-multiline': true
          })
        : null

      const previewNode = showPreview.value
        ? h(
            'div',
            {
              ref: previewRef,
              onScroll: (event: Event) => {
                syncLockedPane(event.currentTarget as HTMLElement, textareaRef.value)
              },
              class: classNames(
                markdownEditorPreviewClasses,
                currentMode.value === 'split' ? markdownEditorSplitDividerClasses : undefined,
                !currentValue.value ? markdownEditorEmptyPreviewClasses : undefined
              ),
              tabindex: 0,
              role: labels.value.previewAriaLabel?.trim() ? 'region' : undefined,
              'aria-label': labels.value.previewAriaLabel?.trim() || undefined,
              ...(currentValue.value ? { innerHTML: previewHtml.value } : {})
            },
            currentValue.value ? undefined : props.placeholder
          )
        : null

      const narrowSwitch =
        narrow.value && currentMode.value === 'split'
          ? h('div', { class: markdownEditorToolbarGroupClasses }, [
              h(
                'button',
                {
                  type: 'button',
                  class: getMarkdownToolbarButtonClasses(narrowPane.value === 'edit'),
                  onClick: () => {
                    narrowPane.value = 'edit'
                  }
                },
                labels.value.showEditorText
              ),
              h(
                'button',
                {
                  type: 'button',
                  class: getMarkdownToolbarButtonClasses(narrowPane.value === 'preview'),
                  onClick: () => {
                    narrowPane.value = 'preview'
                  }
                },
                labels.value.showPreviewText
              )
            ])
          : null

      return h(
        'div',
        {
          class: containerClasses.value,
          ...styleProp(containerStyle.value),
          'data-mode': currentMode.value
        },
        [
          props.bind
            ? h(
                'div',
                {
                  'data-tiger-markdown-bind': '',
                  'data-lock-scroll': props.bind.lockScroll ? '' : undefined
                },
                [
                  ...markdownHeadings(currentValue.value).map((heading) =>
                    h(
                      'button',
                      {
                        type: 'button',
                        'data-toc': heading.text,
                        onClick: () => {
                          const area = textareaRef.value
                          if (!area) return
                          area.focus()
                          area.setSelectionRange(heading.index, heading.index)
                        }
                      },
                      heading.text
                    )
                  ),
                  ...currentValue.value
                    .split('\n')
                    .filter((line) => /^- \[[ xX]\] /.test(line))
                    .map((line, index) =>
                      h(
                        'span',
                        {
                          key: index,
                          'data-markdown-task':
                            line.includes('[x]') || line.includes('[X]') ? 'done' : 'open'
                        },
                        line
                      )
                    ),
                  h(
                    'button',
                    {
                      type: 'button',
                      'data-tiger-md-paste': '',
                      onClick: () => {
                        const next = htmlToMarkdown(sanitizeHtml(props.bind?.html ?? ''))
                        commitValue(`${currentValue.value}${next}`)
                      }
                    },
                    labels.value.previewModeLabel
                  )
                ]
              )
            : null,
          toolbarNode,
          narrowSwitch,
          h('div', { class: getMarkdownBodyClasses(showEditor.value && showPreview.value) }, [
            textareaNode,
            previewNode
          ])
        ]
      )
    }
  }
})

export default MarkdownEditor
