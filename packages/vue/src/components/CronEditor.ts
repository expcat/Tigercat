import {
  computed,
  defineComponent,
  h,
  inject,
  onMounted,
  reactive,
  ref,
  useId,
  watch,
  type PropType
} from 'vue'
import type {
  CronEditorSize,
  CronFieldDraft,
  CronFieldKey,
  CronFieldMeta,
  CronFieldMode,
  CronPreset,
  InputStatus,
  TigerLocale,
  TigerLocaleCronEditor
} from '@expcat/tigercat-core'
import {
  applyCronFieldMode,
  buildCronFieldValueFromDraft,
  classNames,
  coerceClassValue,
  cronDraftErrorMessage,
  cronFormValue,
  cronEditorBaseClasses,
  cronEditorErrorClasses,
  cronEditorFieldClasses,
  cronEditorFieldsClasses,
  cronEditorLabelClasses,
  cronFieldMetas,
  cronFieldModes,
  formatCronControlLabel,
  getCronEditorControlClasses,
  getCronEditorLabels,
  getCronExpressionIssue,
  getCronFieldIssue,
  getCronModeLabels,
  getDefaultCronPresets,
  isCronExpressionEmpty,
  isCronFieldCountValid,
  markFormItemGroupControl,
  mergeAriaDescribedBy,
  mergeTigerLocale,
  parseOptionalInt,
  seedCronFieldDrafts,
  updateCronExpressionField,
  validateCronDraft,
  validateCronExpressionWithLabels,
  describeCronExpression,
  describeNextCronRun
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { FORM_ITEM_CONTROL_INJECTION_KEY, type VueFormItemControlContext } from './FormItemContext'

// Keep the editor's live inputs outside the summary's mount update.
const CronScheduleSummary = defineComponent({
  props: {
    expression: { type: String as PropType<string | null>, default: null },
    locale: Object as PropType<Partial<TigerLocale>>,
    labels: { type: Object as PropType<TigerLocaleCronEditor>, required: true }
  },
  setup(props) {
    const mounted = ref(false)
    onMounted(() => {
      mounted.value = true
    })

    return () => {
      const { expression, locale, labels } = props
      if (expression === null) return null

      const summary = describeCronExpression(expression, locale, labels) ?? ''
      const nextRun = mounted.value ? describeNextCronRun(expression, locale, labels) : ''
      return h(
        'p',
        {
          class: 'min-w-0 break-words text-sm text-[var(--tiger-text-secondary)]',
          'data-tiger-cron-summary': ''
        },
        nextRun ? `${summary} ${nextRun}` : summary
      )
    }
  }
})

export type VueCronEditorProps = InstanceType<typeof CronEditor>['$props']
export type CronEditorProps = VueCronEditorProps

export const CronEditor = markFormItemGroupControl(
  defineComponent({
    name: 'TigerCronEditor',
    inheritAttrs: false,
    props: {
      modelValue: { type: String as PropType<string | null>, default: undefined },
      defaultValue: { type: String as PropType<string | null>, default: undefined },
      disabled: { type: Boolean, default: false },
      readOnly: { type: Boolean, default: false },
      size: { type: String as PropType<CronEditorSize>, default: 'md' },
      presets: { type: Array as PropType<CronPreset[]>, default: undefined },
      ariaLabel: { type: String, default: undefined },
      locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
      labels: { type: Object as PropType<Partial<TigerLocaleCronEditor>>, default: undefined },
      name: String,
      id: String,
      status: { type: String as PropType<InputStatus>, default: undefined },
      className: String
    },
    emits: ['update:modelValue', 'validate', 'blur'],
    setup(props, { attrs, emit, expose }) {
      const config = useTigerConfig()
      const formItemControl = inject<VueFormItemControlContext | null>(
        FORM_ITEM_CONTROL_INJECTION_KEY,
        null
      )
      const initialRaw = props.modelValue ?? props.defaultValue ?? ''
      const innerValue = ref<string | null>(cronFormValue(initialRaw))
      const expressionDraft = ref(initialRaw ?? '')
      const expressionInput = ref<HTMLInputElement | null>(null)
      const stickyModes = reactive<Partial<Record<CronFieldKey, CronFieldMode>>>({})
      const drafts = reactive<Record<CronFieldKey, CronFieldDraft>>(
        seedCronFieldDrafts(expressionDraft.value, stickyModes)
      )
      const instanceId = useId()
      let echoed: string | null | undefined

      function applyDrafts(expression: string) {
        const seeded = seedCronFieldDrafts(expression, stickyModes)
        for (const meta of cronFieldMetas) drafts[meta.key] = seeded[meta.key]
      }

      const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
      const labels = computed(() => getCronEditorLabels(mergedLocale.value, props.labels))
      const fieldLabels = computed<Record<CronFieldKey, string>>(() => ({
        minute: labels.value.minuteLabel,
        hour: labels.value.hourLabel,
        dayOfMonth: labels.value.dayOfMonthLabel,
        month: labels.value.monthLabel,
        dayOfWeek: labels.value.dayOfWeekLabel
      }))
      const localizedMetas = computed<CronFieldMeta[]>(() =>
        cronFieldMetas.map((meta) => ({ ...meta, label: fieldLabels.value[meta.key] }))
      )
      const resolvedPresets = computed<CronPreset[]>(() =>
        props.presets === undefined ? getDefaultCronPresets(labels.value) : props.presets
      )
      const modeLabels = computed(() => getCronModeLabels(labels.value))
      const effectiveDisabled = computed(
        () => props.disabled || (formItemControl?.disabled.value ?? false)
      )
      const status = computed(() => props.status ?? formItemControl?.status.value ?? 'default')
      const effectiveId = computed(() => props.id ?? formItemControl?.id.value)
      const effectiveName = computed(() => props.name ?? formItemControl?.name.value)

      const modelRaw = computed(() => {
        if (props.modelValue !== undefined) return props.modelValue ?? ''
        if (formItemControl?.value.value !== undefined) {
          return formItemControl.value.value == null ? '' : String(formItemControl.value.value)
        }
        return innerValue.value ?? ''
      })
      const valueControlled = computed(
        () => props.modelValue !== undefined || formItemControl?.value.value !== undefined
      )

      watch(modelRaw, (next) => {
        if (echoed !== undefined && (echoed ?? '') === next) {
          echoed = undefined
          return
        }
        if (next === expressionDraft.value) return
        if (next === (cronFormValue(expressionDraft.value) ?? '') && next === '') return
        expressionDraft.value = next
        applyDrafts(next)
      })

      const validation = computed(() =>
        validateCronDraft(expressionDraft.value, drafts, labels.value, fieldLabels.value)
      )
      const fieldsReady = computed(
        () =>
          !isCronExpressionEmpty(expressionDraft.value) &&
          isCronFieldCountValid(expressionDraft.value)
      )
      const submittedValue = computed(() =>
        validation.value.valid ? (cronFormValue(expressionDraft.value) ?? '') : ''
      )

      watch(
        () => cronDraftErrorMessage(expressionDraft.value, validation.value),
        (message, previous) => {
          if (message) formItemControl?.setError(message)
          else if (previous) formItemControl?.setError(null)
        },
        { immediate: true }
      )

      function writeValue(nextValue: string, nextDrafts?: Record<CronFieldKey, CronFieldDraft>) {
        if (effectiveDisabled.value || props.readOnly) return
        const nextValidation = nextDrafts
          ? validateCronDraft(nextValue, nextDrafts, labels.value, fieldLabels.value)
          : validateCronExpressionWithLabels(nextValue, labels.value, fieldLabels.value)
        const stored = nextValidation.valid ? cronFormValue(nextValue) : null
        const currentStored = cronFormValue(modelRaw.value)
        if (!valueControlled.value) expressionDraft.value = nextValue
        if (currentStored !== stored) {
          if (!valueControlled.value) {
            echoed = stored
            innerValue.value = stored
          }
          emit('update:modelValue', stored)
          formItemControl?.onChange(stored)
        }
        emit('validate', nextValidation)
      }

      function handleRawExpressionChange(nextValue: string) {
        if (props.readOnly) return
        for (const key of Object.keys(stickyModes) as CronFieldKey[]) {
          delete stickyModes[key]
        }
        if (!valueControlled.value) {
          expressionDraft.value = nextValue
          applyDrafts(nextValue)
        }
        writeValue(nextValue)
      }

      function writeField(meta: CronFieldMeta, draft: CronFieldDraft) {
        const nextDrafts = { ...drafts, [meta.key]: draft }
        if (!fieldsReady.value && isCronExpressionEmpty(expressionDraft.value)) {
          const parts = ['*', '*', '*', '*', '*']
          const index = cronFieldMetas.findIndex((item) => item.key === meta.key)
          parts[index] = buildCronFieldValueFromDraft(draft, meta)
          writeValue(parts.join(' '), nextDrafts)
          return
        }
        if (!fieldsReady.value) return
        const raw = buildCronFieldValueFromDraft(draft, meta)
        const updated = updateCronExpressionField(expressionDraft.value, meta.key, raw)
        if (updated == null) return
        writeValue(updated, nextDrafts)
      }

      function handleModeChange(meta: CronFieldMeta, mode: CronFieldMode) {
        if (effectiveDisabled.value || props.readOnly || !fieldsReady.value) return
        stickyModes[meta.key] = mode
        const next = applyCronFieldMode(drafts[meta.key], mode, meta)
        if (!valueControlled.value) drafts[meta.key] = next
        writeField(meta, next)
      }

      function handleFocusout(event: FocusEvent) {
        const next = event.relatedTarget as Node | null
        const root = (event.currentTarget as HTMLElement | null)?.closest('[data-tiger-croneditor]')
        if (root && next && root.contains(next)) return
        formItemControl?.onBlur()
        emit('blur', event)
      }

      expose({
        focus: () => expressionInput.value?.focus()
      })

      function renderFieldControl(meta: CronFieldMeta, draft: CronFieldDraft, invalid: boolean) {
        if (draft.mode === 'any') return undefined

        if (draft.mode === 'every') {
          return h('input', {
            type: 'text',
            inputmode: 'numeric',
            class: getCronEditorControlClasses(props.size, invalid),
            value: draft.stepText,
            disabled: effectiveDisabled.value || !fieldsReady.value,
            readonly: props.readOnly,
            'aria-label': formatCronControlLabel(labels.value.stepAriaLabel, meta.label),
            onBlur: () => writeField(meta, draft),
            onInput: (event: Event) => {
              if (props.readOnly) return
              const input = event.target as HTMLInputElement
              const text = input.value
              const next = { ...draft, stepText: text, mode: 'every' as const }
              const commitNow = parseOptionalInt(text) != null
              if (!valueControlled.value || !commitNow) drafts[meta.key] = next
              if (commitNow) writeField(meta, next)
              if (valueControlled.value && commitNow) input.value = draft.stepText
            }
          })
        }

        if (draft.mode === 'specific') {
          return h('input', {
            type: 'text',
            inputmode: 'numeric',
            class: getCronEditorControlClasses(props.size, invalid),
            value: draft.valueText,
            disabled: effectiveDisabled.value || !fieldsReady.value,
            readonly: props.readOnly,
            'aria-label': formatCronControlLabel(labels.value.valueAriaLabel, meta.label),
            onBlur: () => writeField(meta, draft),
            onInput: (event: Event) => {
              if (props.readOnly) return
              const input = event.target as HTMLInputElement
              const text = input.value
              const next = { ...draft, valueText: text, mode: 'specific' as const }
              const commitNow = parseOptionalInt(text) != null
              if (!valueControlled.value || !commitNow) drafts[meta.key] = next
              if (commitNow) writeField(meta, next)
              if (valueControlled.value && commitNow) input.value = draft.valueText
            }
          })
        }

        if (draft.mode === 'range') {
          return h('div', { class: 'grid grid-cols-2 gap-1' }, [
            h('input', {
              type: 'text',
              inputmode: 'numeric',
              class: getCronEditorControlClasses(props.size, invalid),
              value: draft.startText,
              disabled: effectiveDisabled.value || !fieldsReady.value,
              readonly: props.readOnly,
              'aria-label': formatCronControlLabel(labels.value.rangeStartAriaLabel, meta.label),
              onBlur: () => writeField(meta, draft),
              onInput: (event: Event) => {
                if (props.readOnly) return
                const input = event.target as HTMLInputElement
                const text = input.value
                const next = { ...draft, startText: text, mode: 'range' as const }
                const commitNow =
                  parseOptionalInt(text) != null && parseOptionalInt(draft.endText) != null
                if (!valueControlled.value || !commitNow) drafts[meta.key] = next
                if (commitNow) writeField(meta, next)
                if (valueControlled.value && commitNow) input.value = draft.startText
              }
            }),
            h('input', {
              type: 'text',
              inputmode: 'numeric',
              class: getCronEditorControlClasses(props.size, invalid),
              value: draft.endText,
              disabled: effectiveDisabled.value || !fieldsReady.value,
              readonly: props.readOnly,
              'aria-label': formatCronControlLabel(labels.value.rangeEndAriaLabel, meta.label),
              onBlur: () => writeField(meta, draft),
              onInput: (event: Event) => {
                if (props.readOnly) return
                const input = event.target as HTMLInputElement
                const text = input.value
                const next = { ...draft, endText: text, mode: 'range' as const }
                const commitNow =
                  parseOptionalInt(draft.startText) != null && parseOptionalInt(text) != null
                if (!valueControlled.value || !commitNow) drafts[meta.key] = next
                if (commitNow) writeField(meta, next)
                if (valueControlled.value && commitNow) input.value = draft.endText
              }
            })
          ])
        }

        return h('input', {
          type: 'text',
          class: getCronEditorControlClasses(props.size, invalid),
          value: draft.raw,
          disabled: effectiveDisabled.value || !fieldsReady.value,
          readonly: props.readOnly,
          'aria-label': formatCronControlLabel(labels.value.customValueAriaLabel, meta.label),
          onInput: (event: Event) => {
            if (props.readOnly) return
            const input = event.target as HTMLInputElement
            const text = input.value
            const next = { ...draft, raw: text, mode: 'custom' as const }
            if (!valueControlled.value) drafts[meta.key] = next
            writeField(meta, next)
            if (valueControlled.value) input.value = draft.raw
          }
        })
      }

      return () => {
        const attrRecord = attrs as Record<string, unknown>
        const labelledby =
          typeof attrRecord['aria-labelledby'] === 'string' &&
          (attrRecord['aria-labelledby'] as string).trim()
            ? (attrRecord['aria-labelledby'] as string)
            : formItemControl?.labelId.value
        const describedBy = mergeAriaDescribedBy(
          typeof attrRecord['aria-describedby'] === 'string'
            ? (attrRecord['aria-describedby'] as string)
            : undefined,
          formItemControl?.describedBy.value
        )
        const expressionIssue = getCronExpressionIssue(validation.value)
        const expressionInvalid =
          Boolean(expressionIssue) && !isCronExpressionEmpty(expressionDraft.value)
        const errorId = `${instanceId}-error`
        const groupName = props.ariaLabel ?? labels.value.ariaLabel

        return h(
          'div',
          {
            ...attrs,
            class: classNames(
              cronEditorBaseClasses,
              props.className,
              coerceClassValue(attrs.class)
            ),
            role: 'group',
            'data-tiger-croneditor': '',
            'aria-label': labelledby ? undefined : groupName,
            'aria-labelledby': labelledby,
            'aria-describedby': describedBy,
            'aria-invalid': status.value === 'error' || expressionInvalid ? true : undefined,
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
            h('div', { class: 'flex flex-col gap-2 sm:flex-row' }, [
              h('input', {
                ref: expressionInput,
                type: 'text',
                id: effectiveId.value,
                class: classNames(
                  getCronEditorControlClasses(props.size, expressionInvalid),
                  'flex-1'
                ),
                value: expressionDraft.value,
                disabled: effectiveDisabled.value,
                readonly: props.readOnly,
                'aria-label': labels.value.expressionAriaLabel,
                'aria-invalid': expressionInvalid || undefined,
                'aria-describedby': expressionIssue ? errorId : describedBy,
                onInput: (event: Event) => {
                  const input = event.target as HTMLInputElement
                  const shown = expressionDraft.value
                  handleRawExpressionChange(input.value)
                  if (valueControlled.value) input.value = shown
                }
              }),
              resolvedPresets.value.length > 0
                ? h(
                    'select',
                    {
                      class: getCronEditorControlClasses(props.size),
                      value: resolvedPresets.value.some(
                        (preset) => preset.value === expressionDraft.value
                      )
                        ? expressionDraft.value
                        : '',
                      disabled: effectiveDisabled.value,
                      'aria-label': labels.value.presetAriaLabel,
                      onChange: (event: Event) => {
                        const select = event.target as HTMLSelectElement
                        const shown = resolvedPresets.value.some(
                          (preset) => preset.value === expressionDraft.value
                        )
                          ? expressionDraft.value
                          : ''
                        if (props.readOnly) {
                          select.value = shown
                          return
                        }
                        const nextValue = select.value
                        if (nextValue) {
                          for (const key of Object.keys(stickyModes) as CronFieldKey[]) {
                            delete stickyModes[key]
                          }
                          if (!valueControlled.value) {
                            expressionDraft.value = nextValue
                            applyDrafts(nextValue)
                          }
                          writeValue(nextValue)
                          if (valueControlled.value) select.value = shown
                        }
                      }
                    },
                    [
                      h('option', { value: '' }, labels.value.presetPlaceholder),
                      ...resolvedPresets.value.map((preset) =>
                        h('option', { key: preset.value, value: preset.value }, preset.label)
                      )
                    ]
                  )
                : undefined
            ]),
            expressionIssue
              ? h(
                  'div',
                  { id: errorId, class: cronEditorErrorClasses, 'aria-live': 'polite' },
                  expressionIssue.message
                )
              : undefined,
            h(
              'div',
              { class: cronEditorFieldsClasses },
              localizedMetas.value.map((meta) => {
                const draft = drafts[meta.key]
                const issue = getCronFieldIssue(validation.value, meta.key)
                const modeId = `${instanceId}-${meta.key}-mode`
                const fieldErrorId = `${instanceId}-${meta.key}-error`

                return h('div', { key: meta.key, class: cronEditorFieldClasses }, [
                  h('label', { class: cronEditorLabelClasses, for: modeId }, meta.label),
                  h(
                    'select',
                    {
                      id: modeId,
                      class: getCronEditorControlClasses(props.size, !!issue),
                      value: fieldsReady.value ? draft.mode : '',
                      disabled: effectiveDisabled.value || !fieldsReady.value,
                      'aria-invalid': issue ? true : undefined,
                      'aria-describedby': issue ? fieldErrorId : undefined,
                      'aria-label': formatCronControlLabel(labels.value.modeAriaLabel, meta.label),
                      onChange: (event: Event) => {
                        const select = event.target as HTMLSelectElement
                        const shown = fieldsReady.value ? draft.mode : ''
                        handleModeChange(meta, select.value as CronFieldMode)
                        if (props.readOnly || valueControlled.value) select.value = shown
                      }
                    },
                    [
                      fieldsReady.value ? null : h('option', { value: '' }, '\u00a0'),
                      ...cronFieldModes.map((mode) =>
                        h('option', { key: mode, value: mode }, modeLabels.value[mode])
                      )
                    ]
                  ),
                  renderFieldControl(meta, draft, !!issue),
                  issue
                    ? h('div', { id: fieldErrorId, class: cronEditorErrorClasses }, issue.message)
                    : undefined
                ])
              })
            ),
            h(CronScheduleSummary, {
              expression:
                validation.value.valid && !isCronExpressionEmpty(expressionDraft.value)
                  ? expressionDraft.value
                  : null,
              locale: mergedLocale.value,
              labels: labels.value
            })
          ]
        )
      }
    }
  })
)

export default CronEditor
