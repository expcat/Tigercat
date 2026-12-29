import {
  defineComponent,
  computed,
  ref,
  watch,
  h,
  PropType,
  useId,
  type Component,
  type VNodeChild
} from 'vue'
import {
  canClickWizardStep,
  classNames,
  clampStepIndex,
  coerceClassValue,
  createAsyncLock,
  findNextUnskippedStep,
  getFormWizardActionsClasses,
  getFormWizardBodyClasses,
  getFormWizardHeaderClasses,
  getFormWizardLabels,
  getFormWizardWrapperClasses,
  isFormValidationSuperseded,
  isLastAvailableStep,
  isStepSkipped,
  mergeStyleValues,
  mergeTigerLocale,
  resolveLocaleText,
  runWizardAdvanceGate,
  stableModelSnapshot,
  wizardStepIsDirty,
  type WizardStep,
  type StepsDirection,
  type StepSize,
  type FormWizardValidator,
  type FormWizardProps as CoreFormWizardProps,
  type TigerLocale,
  type TigerLocaleFormWizard
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { confirmModal } from './Modal'
import { Steps } from './Steps'
import { Button } from './Button'
import { Icon } from './Icon'
import { useTigerConfig } from './tiger-config'
import { useFormContext } from './Form'

function wizardFormErrorText(
  errors: readonly { message?: string }[] | undefined
): string | undefined {
  if (!errors?.length) return undefined
  const seen = new Set<string>()
  const messages: string[] = []
  for (const error of errors) {
    const message = error.message?.trim()
    if (!message || seen.has(message)) continue
    seen.add(message)
    messages.push(message)
  }
  return messages.length ? messages.join(' ') : undefined
}

export type { WizardStep }

export interface VueFormWizardProps extends Omit<CoreFormWizardProps, 'style'> {
  style?: Record<string, string | number>
}

export const FormWizard = defineComponent({
  name: 'TigerFormWizard',
  inheritAttrs: false,
  props: {
    steps: {
      type: Array as PropType<WizardStep[]>,
      default: () => []
    },
    current: {
      type: Number,
      default: undefined
    },
    defaultCurrent: {
      type: Number,
      default: 0
    },
    clickable: {
      type: Boolean,
      default: false
    },
    orientation: {
      type: String as PropType<StepsDirection>,
      default: 'horizontal' as StepsDirection
    },
    size: {
      type: String as PropType<StepSize>,
      default: 'md' as StepSize
    },
    simple: {
      type: Boolean,
      default: false
    },
    showSteps: {
      type: Boolean,
      default: true
    },
    showActions: {
      type: Boolean,
      default: true
    },
    prevText: {
      type: String,
      default: undefined
    },
    nextText: {
      type: String,
      default: undefined
    },
    finishText: {
      type: String,
      default: undefined
    },
    beforeNext: {
      type: Function as PropType<FormWizardValidator>,
      default: undefined
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocaleFormWizard>>,
      default: undefined
    },
    bordered: {
      type: Boolean,
      default: true
    },
    model: { type: Object as PropType<unknown>, default: undefined },
    autoSave: {
      type: Function as PropType<(current: number, step: WizardStep) => void | Promise<void>>,
      default: undefined
    },
    className: {
      type: String,
      default: undefined
    },
    style: {
      type: Object as PropType<Record<string, string | number>>,
      default: undefined
    }
  },
  emits: ['step-change', 'update:current', 'finish', 'close'],
  setup(props, { slots, attrs, emit, expose }) {
    const config = useTigerConfig()
    const formContext = useFormContext()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getFormWizardLabels(mergedLocale.value, props.labels))
    const innerCurrent = ref(clampStepIndex(props.defaultCurrent ?? 0, props.steps.length))
    const errorMessage = ref<string | undefined>()
    const pending = ref(false)
    const lock = createAsyncLock()
    const titleId = useId()

    const totalCount = computed(() => props.steps.length)
    const currentIndex = computed(() =>
      clampStepIndex(
        props.current !== undefined ? props.current : innerCurrent.value,
        totalCount.value
      )
    )
    const currentStep = computed(() => props.steps[currentIndex.value])
    const isLast = computed(() => isLastAvailableStep(currentIndex.value, props.steps))
    const isFirst = computed(() => {
      if (currentIndex.value <= 0) return true
      return (
        findNextUnskippedStep(currentIndex.value - 1, -1, props.steps, currentIndex.value) ===
        currentIndex.value
      )
    })

    const wrapperClasses = computed(() =>
      getFormWizardWrapperClasses({
        bordered: props.bordered,
        className: classNames(props.className, coerceClassValue(attrs.class))
      })
    )
    const wrapperStyle = computed(() => mergeStyleValues(attrs.style, props.style))

    let selfStep = false
    const snapshot = ref(stableModelSnapshot(props.model))
    const confirmLeave = async (): Promise<boolean> => {
      if (!wizardStepIsDirty(snapshot.value, props.model)) return true
      const copy = labels.value
      try {
        await confirmModal({
          title: copy.leaveStepTitle,
          content: copy.leaveStepMessage,
          okText: copy.leaveText,
          cancelText: copy.stayText
        })
        return true
      } catch {
        return false
      }
    }
    const setCurrent = async (next: number) => {
      const clamped = clampStepIndex(next, totalCount.value)
      const prev = currentIndex.value
      if (clamped === prev) return
      if (props.autoSave && props.steps[clamped]) {
        try {
          await props.autoSave(clamped, props.steps[clamped])
        } catch {
          return
        }
      }
      selfStep = true
      if (props.current === undefined) innerCurrent.value = clamped
      emit('update:current', clamped)
      emit('step-change', clamped, prev, { skippedValidation: false })
      snapshot.value = stableModelSnapshot(props.model)
    }

    watch(
      () => props.current,
      (next, prev) => {
        if (next === undefined) return
        if (selfStep) {
          selfStep = false
          return
        }
        if (prev !== undefined) {
          emit(
            'step-change',
            clampStepIndex(next, totalCount.value),
            clampStepIndex(prev, totalCount.value),
            { skippedValidation: true }
          )
        }
        snapshot.value = stableModelSnapshot(props.model)
      }
    )

    const formApi = () => formContext?.value

    const validateAdvance = () => {
      const form = formApi()
      return runWizardAdvanceGate({
        currentIndex: currentIndex.value,
        currentStep: currentStep.value,
        steps: props.steps,
        beforeNext: props.beforeNext,
        validateFields: form ? (fields) => form.validateFields(fields) : undefined,
        mountedFields: form?.getMountedFieldNames()
      })
    }

    const showFormErrors = () => {
      const message = wizardFormErrorText(formApi()?.errors)
      if (message) errorMessage.value = message
    }

    const finishAt = async (index: number) => {
      const form = formApi()
      if (form) {
        const fields = props.steps[index]?.fields
        const names = fields?.length ? fields : form.getMountedFieldNames()
        if (names.length === 0) {
          try {
            if (!(await form.validate())) {
              showFormErrors()
              return
            }
          } catch (error) {
            if (isFormValidationSuperseded(error)) return
            throw error
          }
        }
        const submitted = await form.submit()
        if (!submitted) {
          showFormErrors()
          return
        }
      }
      if (props.autoSave && props.steps[index]) {
        try {
          await props.autoSave(index, props.steps[index])
        } catch {
          return
        }
      }
      emit('finish', index, props.steps, form?.getValues())
    }

    const handlePrev = async () => {
      if (!(await confirmLeave())) return
      if (currentIndex.value <= 0) return
      const target = findNextUnskippedStep(
        currentIndex.value - 1,
        -1,
        props.steps,
        currentIndex.value
      )
      if (target === currentIndex.value) return
      errorMessage.value = undefined
      void setCurrent(target)
    }

    const handleNext = async () => {
      if (totalCount.value === 0) return
      await lock.run(async () => {
        pending.value = true
        try {
          const outcome = await validateAdvance()
          if (!outcome.ok) {
            errorMessage.value = outcome.message
            return
          }
          errorMessage.value = undefined
          if (isLast.value) {
            await finishAt(currentIndex.value)
            return
          }
          const target = findNextUnskippedStep(
            currentIndex.value + 1,
            1,
            props.steps,
            currentIndex.value
          )
          if (target === currentIndex.value) return
          await setCurrent(target)
        } finally {
          pending.value = false
        }
      })
    }

    const handleStepChange = (nextIndex: number) => {
      void (async () => {
        if (!canClickWizardStep(nextIndex, currentIndex.value, props.steps)) return
        if (nextIndex < currentIndex.value && !(await confirmLeave())) return
        errorMessage.value = undefined
        void setCurrent(nextIndex)
      })()
    }

    expose({
      next: handleNext,
      prev: handlePrev,
      requestClose: async () => {
        if (!(await confirmLeave())) return false
        emit('close')
        return true
      },
      finish: async () => {
        if (!isLast.value) return
        await handleNext()
      }
    })

    const renderContent = (): VNodeChild => {
      if (!currentStep.value) return undefined
      if (slots.step) return slots.step({ step: currentStep.value, index: currentIndex.value })
      if (slots.default) {
        return slots.default({ step: currentStep.value, index: currentIndex.value })
      }
      if (currentStep.value.content != null) return currentStep.value.content as VNodeChild
      return undefined
    }

    return () => {
      const stepItems = props.steps.map((step, index) => ({
        key: step.key ?? index,
        title: step.title,
        description: isStepSkipped(step) ? labels.value.skippedText : step.description,
        status: step.status,
        icon: step.icon,
        disabled:
          step.disabled || isStepSkipped(step) || (props.clickable && index > currentIndex.value)
      }))

      const { class: _class, style: _style, ...hostAttrs } = attrs as Record<string, unknown>
      const callerLabel = hostAttrs['aria-label']
      const ariaLabel =
        typeof callerLabel === 'string' && callerLabel.length > 0
          ? callerLabel
          : labels.value.ariaLabel

      if (totalCount.value === 0) {
        return h('div', {
          ...hostAttrs,
          class: wrapperClasses.value,
          ...styleProp(wrapperStyle.value),
          'data-tiger-form-wizard': '',
          role: 'group',
          'aria-label': ariaLabel
        })
      }

      return h(
        'div',
        {
          ...hostAttrs,
          class: wrapperClasses.value,
          ...styleProp(wrapperStyle.value),
          'data-tiger-form-wizard': '',
          role: 'group',
          'aria-label': ariaLabel
        },
        [
          props.showSteps
            ? h('div', { class: getFormWizardHeaderClasses(props.bordered) }, [
                h(Steps as unknown as Component, {
                  current: currentIndex.value,
                  orientation: props.orientation,
                  size: props.size,
                  simple: props.simple,
                  clickable: props.clickable,
                  items: stepItems,
                  'onUpdate:current': handleStepChange
                })
              ])
            : undefined,
          h('div', { class: getFormWizardBodyClasses(), 'aria-labelledby': titleId }, [
            h('div', { id: titleId, class: 'sr-only' }, currentStep.value?.title),
            h('div', { class: 'sr-only', 'aria-live': 'polite' }, currentStep.value?.title),
            errorMessage.value
              ? h(
                  'div',
                  {
                    role: 'alert',
                    class: 'mb-3 w-full text-sm text-[var(--tiger-error)]'
                  },
                  errorMessage.value
                )
              : undefined,
            renderContent()
          ]),
          props.showActions
            ? h('div', { class: getFormWizardActionsClasses(props.bordered), role: 'group' }, [
                !isFirst.value
                  ? h(
                      Button,
                      {
                        type: 'button',
                        variant: 'secondary',
                        class: 'group',
                        onClick: handlePrev,
                        disabled: pending.value,
                        size: props.size
                      },
                      {
                        icon: () => h(Icon, { name: 'arrow-left', size: 'sm' }),
                        default: () => resolveLocaleText(labels.value.prevText, props.prevText)
                      }
                    )
                  : h('div'),
                h(
                  Button,
                  {
                    type: 'button',
                    variant: 'primary',
                    class: 'group',
                    onClick: handleNext,
                    loading: pending.value,
                    disabled: pending.value,
                    size: props.size,
                    iconPosition: isLast.value ? 'start' : 'end'
                  },
                  {
                    icon: () =>
                      h(Icon, {
                        name: isLast.value ? 'check' : 'arrow-right',
                        size: 'sm'
                      }),
                    default: () =>
                      isLast.value
                        ? resolveLocaleText(labels.value.finishText, props.finishText)
                        : resolveLocaleText(labels.value.nextText, props.nextText)
                  }
                )
              ])
            : undefined
        ]
      )
    }
  }
})

export default FormWizard
