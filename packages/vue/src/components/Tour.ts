import {
  defineComponent,
  computed,
  h,
  ref,
  watch,
  nextTick,
  onMounted,
  onBeforeUnmount,
  onUnmounted,
  useId,
  type PropType
} from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  tourPopoverClasses,
  tourTitleClasses,
  tourDescriptionClasses,
  tourFooterClasses,
  tourIndicatorClasses,
  tourCloseButtonClasses,
  tourMaskClasses,
  tourPrevButtonGapClass,
  resolveTourTarget,
  scrollTourTargetIntoView,
  isTourTargetInViewport,
  getTourRectFromElement,
  getTourSizeFromElement,
  getFirstTourStepIndex,
  TOUR_SSR_VIEWPORT,
  getTourPopoverStyle,
  getTourShadeStyle,
  getTourMaskHoleStyle,
  syncModalInert,
  resolveTourNav,
  getTourStepContext,
  shouldLockTourOverlay,
  tourNextEvents,
  tourPrevEvents,
  tourCloseEvents,
  tourArrowKey,
  tourStepAdvancesOnTarget,
  tourTargetExempt,
  getTourArrowStyle,
  getPopconfirmArrowClasses,
  shouldCloseOnMaskClick,
  getTourLabels,
  getLocaleDirection,
  mergeTigerLocale,
  captureActiveElement,
  restoreFocus,
  isHTMLElement,
  getBodyScrollLockCount,
  type TourStep,
  type TourStepLoader,
  type TourStepContext,
  type TourTargetInput,
  type TourPlacement,
  type TourRect,
  type TourSize,
  type TourNavEvent,
  type TigerLocale
} from '@expcat/tigercat-core'
import { closeIconPathD } from '@expcat/tigercat-core/icons/common'
import { createStatusIcon } from '../utils/icon-helpers'
import {
  useVueBodyScrollLock,
  useVueEscapeKey,
  useVueFocusTrap,
  useVueOverlayPortalTarget
} from '../utils/overlay'
import { renderVueOverlayOutlet } from '../utils/overlay-outlet'
import { styleProp } from '../utils/style-prop'
import { Button } from './Button'
import { useTigerConfig } from './tiger-config'

export interface VueTourProps {
  steps: TourStep[]
  loadSteps?: TourStepLoader
  open?: boolean
  current?: number
  nextText?: string
  prevText?: string
  finishText?: string
  closable?: boolean
  maskClosable?: boolean
  keyboard?: boolean
  showIndicators?: boolean
  /**
   * CSS selector for the node inside the bubble to focus when the step opens.
   * Defaults to the bubble itself.
   */
  initialFocus?: string
  locale?: Partial<TigerLocale>
  className?: string
  style?: Record<string, unknown>
}

export type TourProps = VueTourProps

// The selector resolveTourTarget would look up, or undefined for an element, a
// blank or an unusable target. Mirrors the unwrap inside resolveTourTarget,
// which is not exported: a string, or a { value } holding one.
function tourTargetSelector(target: TourTargetInput): string | undefined {
  let value = target
  if (value != null && typeof value === 'object' && !isHTMLElement(value)) value = value.value
  return typeof value === 'string' && value.trim() !== '' ? value : undefined
}

// resolveTourTarget without its development warning for a selector that is not
// in the document. For the attempts that run before the render holding the
// target: the pre flush of an opening, and the resize observer's first run
// during setup. The opening is resolved again once the render is committed,
// and a selector that stays missing warns once from that attempt.
function resolveTourTargetQuietly(target: TourTargetInput): HTMLElement | undefined {
  const selector = tourTargetSelector(target)
  if (selector === undefined) return resolveTourTarget(target)
  let found = false
  try {
    found = isHTMLElement(document.querySelector(selector))
  } catch {
    // An invalid selector is not found; resolveTourTarget reports it later.
  }
  return found ? resolveTourTarget(target) : undefined
}

export const Tour = defineComponent({
  name: 'TigerTour',
  inheritAttrs: false,
  props: {
    steps: {
      type: Array as PropType<TourStep[]>,
      required: true
    },
    loadSteps: {
      type: Function as PropType<TourStepLoader>,
      default: undefined
    },
    open: {
      type: Boolean,
      default: false
    },
    current: {
      type: Number,
      default: undefined
    },
    nextText: { type: String, default: undefined },
    prevText: { type: String, default: undefined },
    finishText: { type: String, default: undefined },
    closable: { type: Boolean, default: true },
    maskClosable: { type: Boolean, default: true },
    keyboard: { type: Boolean, default: true },
    showIndicators: { type: Boolean, default: true },
    initialFocus: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    className: { type: String, default: undefined },
    style: { type: Object as PropType<Record<string, unknown>>, default: undefined }
  },
  emits: ['update:open', 'update:current', 'close', 'finish', 'change'],
  setup(props, { emit, attrs, slots, expose }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() =>
      getTourLabels(mergedLocale.value, {
        nextText: props.nextText,
        prevText: props.prevText,
        finishText: props.finishText
      })
    )
    const direction = computed(() => getLocaleDirection(mergedLocale.value))
    const internalStep = ref(0)
    const resolvedSteps = ref<TourStep[]>([])
    const loadPhase = ref<'idle' | 'loading' | 'ready' | 'error'>('idle')
    const displayedSteps = computed(() => (props.loadSteps ? resolvedSteps.value : props.steps))
    const currentStep = computed(() => props.current ?? internalStep.value)
    const nav = computed(() => resolveTourNav(displayedSteps.value, currentStep.value))
    const ctx = computed((): TourStepContext | undefined => getTourStepContext(nav.value))
    const step = computed(() => ctx.value?.step)
    const visible = computed(() => shouldLockTourOverlay(props.open, Boolean(step.value)))
    const showError = computed(() => props.open && loadPhase.value === 'error')
    const overlayActive = computed(() => visible.value || showError.value)
    const targetRect = ref<TourRect | undefined>()
    const popoverSize = ref<TourSize | undefined>()
    const rootRef = ref<HTMLElement | null>(null)
    const popoverRef = ref<HTMLElement | null>(null)
    const closeButtonRef = ref<HTMLButtonElement | null>(null)
    const targetExemptRef = ref<HTMLElement | null>(null)
    const { anchorRef, target: portalTarget } = useVueOverlayPortalTarget('viewport')
    const instanceId = `tiger-tour-${useId()}`
    // The server centers the unmeasured popover in TOUR_SSR_VIEWPORT and, without
    // an outlet, renders the layer in place. Keep both until mounted so
    // hydration matches the server markup; the live viewport, the measured
    // target and the portal target apply from the next render on.
    const mounted = ref(false)
    onMounted(() => {
      mounted.value = true
    })
    const titleId = `${instanceId}-title`
    const descriptionId = `${instanceId}-description`
    let previousActiveElement: HTMLElement | null = null
    let loadToken = 0
    let openedOnce = false
    let resizeObserver: ResizeObserver | undefined
    const scrolledKey = ref('')

    // The page position from before the overlay opened. The opening target is
    // scrolled into view while the document can still scroll (pre flush, before
    // the lock is taken; a target this render inserts, once the render is
    // committed), so the lock records that scrolled-to position and its release
    // scrolls there. Closing puts the page back to this position after the
    // lock's release. Another layer already holding the lock has fixed the page
    // at the top, and its own release returns the page to where it was before
    // that layer opened: the tour then records nothing and restores nothing.
    let pagePosition: { x: number; y: number } | null = null
    const openingScrollDone = ref(false)
    // Advanced on every opening and closing, so a deferred opening scroll only
    // runs for the opening that scheduled it.
    let openingScrollPass = 0
    const recordPagePosition = () => {
      pagePosition = getBodyScrollLockCount() > 0 ? null : { x: window.scrollX, y: window.scrollY }
    }
    const finishOpeningScroll = (targetEl: HTMLElement | undefined) => {
      recordPagePosition()
      if (step.value) scrolledKey.value = String(currentStep.value)
      if (targetEl) scrollTourTargetIntoView(targetEl)
      openingScrollDone.value = true
    }
    const scrollOpeningTarget = () => {
      const current = step.value
      const targetEl = current ? resolveTourTargetQuietly(current.target) : undefined
      if (current && !targetEl && current.target != null) {
        // A target that this render inserts (a v-if toggled with open, a
        // Teleport) is not in the document in the pre flush: the parent patches
        // this component before it mounts the siblings that hold the target.
        // Resolve again once the render is committed; the lock is taken after
        // that attempt, as it is after the pre flush attempt.
        const pass = openingScrollPass
        nextTick(() => {
          if (pass !== openingScrollPass || !overlayActive.value) return
          finishOpeningScroll(resolveTourTarget(step.value?.target))
        })
        return
      }
      finishOpeningScroll(targetEl)
    }
    watch(
      overlayActive,
      (isActive) => {
        openingScrollPass += 1
        if (!isActive) {
          openingScrollDone.value = false
          return
        }
        if (typeof window !== 'undefined') scrollOpeningTarget()
      },
      { immediate: true }
    )

    let advanceCleanup: (() => void) | undefined
    const bindAdvance = (el: HTMLElement | null, current: TourStep) => {
      advanceCleanup?.()
      advanceCleanup = undefined
      if (!el || !tourStepAdvancesOnTarget(current)) return
      const onClick = () => next()
      el.addEventListener('click', onClick)
      advanceCleanup = () => el.removeEventListener('click', onClick)
    }
    onBeforeUnmount(() => advanceCleanup?.())

    // Filled in by the scroll lock declared below.
    let scrollUnlocked: ((scroll: () => void) => void) | null = null
    const measure = (shouldScroll: boolean) => {
      const current = step.value
      if (!props.open || !current) {
        targetRect.value = undefined
        targetExemptRef.value = null
        syncModalInert()
        return
      }
      const targetEl = resolveTourTarget(current.target)
      targetExemptRef.value = tourTargetExempt(current) ? (targetEl ?? null) : null
      bindAdvance(targetEl ?? null, current)
      if (targetEl) {
        if (shouldScroll) {
          // The lock holds the page while the tour is open. A step target outside
          // the viewport needs the lock released for the scroll; the retaken lock
          // then records the scrolled-to position, and closing still returns to
          // the position from before the tour opened. A target already inside the
          // viewport, or one that only scrolls a nested container, leaves the
          // lock alone.
          if (isTourTargetInViewport(targetEl) || !scrollUnlocked) {
            scrollTourTargetIntoView(targetEl)
          } else {
            scrollUnlocked(() => scrollTourTargetIntoView(targetEl))
          }
        }
        targetRect.value = getTourRectFromElement(targetEl)
      } else {
        targetRect.value = undefined
      }
      const size = getTourSizeFromElement(popoverRef.value)
      if (size) popoverSize.value = size
      syncModalInert()
    }

    watch(
      [() => props.open, () => typeof props.loadSteps === 'function'],
      ([open]) => {
        const token = ++loadToken
        if (!open) {
          if (openedOnce) {
            restoreFocus(previousActiveElement)
            previousActiveElement = null
            const source = props.loadSteps ? resolvedSteps.value : props.steps
            const first = getFirstTourStepIndex(source)
            internalStep.value = first
            if (props.current !== undefined) emit('update:current', first)
          }
          openedOnce = false
          loadPhase.value = 'idle'
          scrolledKey.value = ''
          return
        }
        openedOnce = true
        previousActiveElement = captureActiveElement()
        const loader = props.loadSteps
        if (!loader) {
          loadPhase.value = 'ready'
          return
        }
        loadPhase.value = 'loading'
        resolvedSteps.value = []
        void Promise.resolve(loader())
          .then((next) => {
            if (token !== loadToken) return
            resolvedSteps.value = next
            loadPhase.value = 'ready'
          })
          .catch(() => {
            if (token !== loadToken) return
            loadPhase.value = 'error'
          })
      },
      { immediate: true }
    )

    watch(
      [visible, currentStep, () => step.value?.target, popoverRef],
      () => {
        if (!visible.value) return
        nextTick(() => {
          if (!visible.value) return
          const key = String(currentStep.value)
          const shouldScroll = scrolledKey.value !== key
          scrolledKey.value = key
          measure(shouldScroll)
        })
      },
      { immediate: true, flush: 'post' }
    )

    const onViewportChange = () => {
      if (props.open) measure(false)
    }

    watch(
      [visible, popoverRef, () => step.value?.target],
      ([isVisible]) => {
        resizeObserver?.disconnect()
        resizeObserver = undefined
        if (typeof window === 'undefined') return
        window.removeEventListener('resize', onViewportChange)
        window.removeEventListener('scroll', onViewportChange, true)
        if (!isVisible) return
        window.addEventListener('resize', onViewportChange)
        window.addEventListener('scroll', onViewportChange, true)
        if (typeof ResizeObserver !== 'function') return
        resizeObserver = new ResizeObserver(() => measure(false))
        if (popoverRef.value) resizeObserver.observe(popoverRef.value)
        const targetEl = resolveTourTargetQuietly(step.value?.target)
        if (targetEl) resizeObserver.observe(targetEl)
      },
      { immediate: true, flush: 'post' }
    )

    const focusKey = ref('')
    watch(
      [visible, currentStep, () => props.initialFocus, popoverRef],
      () => {
        if (!visible.value) {
          focusKey.value = ''
          return
        }
        nextTick(() => {
          const root = popoverRef.value
          if (!root) return
          const opened = focusKey.value === ''
          focusKey.value = String(currentStep.value)
          if (opened && props.initialFocus) {
            const specified = root.querySelector(props.initialFocus)
            if (isHTMLElement(specified)) {
              specified.focus()
              return
            }
          }
          root.focus()
        })
      },
      { immediate: true, flush: 'post' }
    )

    onBeforeUnmount(() => {
      loadToken += 1
      resizeObserver?.disconnect()
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', onViewportChange)
        window.removeEventListener('scroll', onViewportChange, true)
      }
    })
    onUnmounted(() => {
      restoreFocus(previousActiveElement)
      previousActiveElement = null
    })

    const applyNavEvents = (events: TourNavEvent[]) => {
      for (const event of events) {
        if (event.type === 'change') {
          internalStep.value = event.index
          emit('update:current', event.index)
          emit('change', event.index)
        } else if (event.type === 'finish') {
          emit('finish')
        } else if (event.type === 'close') {
          emit('close')
        } else {
          emit('update:open', event.open)
        }
      }
    }

    const next = () => applyNavEvents(tourNextEvents(nav.value))
    const prev = () => applyNavEvents(tourPrevEvents(nav.value))
    const close = () => applyNavEvents(tourCloseEvents())

    const detachEscape = useVueEscapeKey({
      enabled: overlayActive,
      onEscape: () => {
        if (props.keyboard) close()
      },
      layerRef: rootRef
    })
    onBeforeUnmount(detachEscape)
    const bodyScrollLock = useVueBodyScrollLock(
      computed(() => overlayActive.value && openingScrollDone.value)
    )
    scrollUnlocked = bodyScrollLock.scrollUnlocked
    // Declared after the lock, so it runs after the release has scrolled back to
    // the position the lock was taken at. Both scrolls happen in one flush,
    // before the browser paints.
    watch(
      overlayActive,
      (isActive) => {
        if (isActive || !pagePosition) return
        const position = pagePosition
        pagePosition = null
        window.scrollTo(position.x, position.y)
      },
      { flush: 'post' }
    )
    useVueFocusTrap({
      // The scope activates once the lock is taken, after the opening scroll
      // whether it ran in the pre flush or after the render was committed.
      enabled: computed(() => overlayActive.value && openingScrollDone.value),
      containerRef: rootRef,
      inert: true,
      autoFocus: true,
      initialFocusRef: popoverRef,
      sharedScrollLock: true,
      exemptRef: targetExemptRef
    })

    expose({ close })

    const renderLayer = (children: unknown[]) =>
      h(
        'div',
        {
          ref: rootRef,
          class: 'contents',
          'data-tiger-overlay-layer': '',
          'data-tiger-tour-root': ''
        },
        children as never
      )

    return () => {
      const anchor = h('span', { ref: anchorRef, hidden: true })
      if (showError.value) {
        const errorDialog = renderLayer([
          h(
            'div',
            {
              ref: popoverRef,
              class: tourPopoverClasses,
              role: 'dialog',
              'aria-modal': 'true',
              'aria-label': labels.value.loadErrorText,
              tabindex: -1,
              'data-tiger-tour': ''
            },
            [
              h('p', labels.value.loadErrorText),
              h(
                Button,
                { type: 'button', size: 'sm', onClick: close },
                { default: () => labels.value.closeAriaLabel }
              )
            ]
          ),
          h('div', { class: 'contents', 'data-tiger-overlay-host': '' })
        ])
        return [
          anchor,
          renderVueOverlayOutlet(instanceId, errorDialog, portalTarget.value, false, mounted)
        ]
      }

      if (!visible.value || !step.value || !ctx.value) {
        return [anchor, renderVueOverlayOutlet(instanceId, null)]
      }

      const current = ctx.value
      const placement: TourPlacement = current.step.placement ?? 'bottom'
      const showMask = current.step.mask !== false
      const popoverStyle = mergeStyleValues(
        getTourPopoverStyle(
          targetRect.value,
          popoverSize.value,
          placement,
          direction.value,
          mounted.value ? undefined : TOUR_SSR_VIEWPORT
        ),
        attrs.style,
        props.style
      )
      const hasTitle = Boolean(slots.title || current.step.title)
      const hasDescription = Boolean(slots.description || current.step.description)
      const ariaLabelledbyFromAttrs =
        typeof attrs['aria-labelledby'] === 'string'
          ? (attrs['aria-labelledby'] as string)
          : undefined
      const ariaLabelFromAttrs =
        typeof attrs['aria-label'] === 'string' ? (attrs['aria-label'] as string) : undefined
      const ariaDescribedbyFromAttrs =
        typeof attrs['aria-describedby'] === 'string'
          ? (attrs['aria-describedby'] as string)
          : undefined

      const children = []

      if (showMask) {
        children.push(
          h('div', {
            class: classNames(tourMaskClasses, 'bg-transparent'),
            'data-tiger-tour-mask': '',
            'aria-hidden': 'true',
            ...styleProp({
              ...(tourTargetExempt(current.step) && targetRect.value
                ? getTourMaskHoleStyle(targetRect.value)
                : null),
              ...(targetRect.value && !tourTargetExempt(current.step)
                ? { backgroundColor: 'transparent' }
                : null)
            }),
            onClick: (event: MouseEvent) => {
              if (shouldCloseOnMaskClick(event, props.maskClosable)) close()
            }
          })
        )
        children.push(
          h('div', {
            class: 'pointer-events-none',
            'data-tiger-tour-shade': '',
            style: targetRect.value
              ? getTourShadeStyle(targetRect.value)
              : { pointerEvents: 'none' }
          })
        )
      }

      const popoverChildren = []

      if (props.closable) {
        popoverChildren.push(
          h(
            'button',
            {
              ref: closeButtonRef,
              class: tourCloseButtonClasses,
              type: 'button',
              'aria-label': labels.value.closeAriaLabel,
              onClick: close
            },
            createStatusIcon(closeIconPathD, 'h-4 w-4', {
              'aria-hidden': 'true',
              focusable: 'false'
            })
          )
        )
      }

      if (current.step.cover) {
        popoverChildren.push(
          h('img', {
            src: current.step.cover,
            alt: current.step.coverAlt ?? '',
            'data-tiger-tour-cover': ''
          })
        )
      }
      if (current.step.arrow !== false) {
        popoverChildren.push(
          h('span', {
            'data-tiger-tour-arrow': '',
            class: getPopconfirmArrowClasses(),
            style: getTourArrowStyle(
              targetRect.value,
              popoverSize.value,
              placement,
              direction.value
            )
          })
        )
      }

      if (hasTitle) {
        const titleNode = slots.title?.(current) ?? current.step.title
        popoverChildren.push(h('div', { id: titleId, class: tourTitleClasses }, titleNode))
      }
      if (hasDescription) {
        const descriptionNode = slots.description?.(current) ?? current.step.description
        popoverChildren.push(
          h('div', { id: descriptionId, class: tourDescriptionClasses }, descriptionNode)
        )
      }
      if (slots.content) popoverChildren.push(slots.content(current))
      if (slots.default) popoverChildren.push(slots.default(current))

      if (slots.footer) {
        popoverChildren.push(slots.footer(current))
      } else {
        const footerChildren = []
        if (props.showIndicators) {
          footerChildren.push(
            h('span', { class: tourIndicatorClasses }, `${current.position + 1} / ${current.total}`)
          )
        }
        const buttons = []
        if (!nav.value.isFirst) {
          buttons.push(
            h(
              Button,
              {
                type: 'button',
                size: 'sm',
                variant: 'secondary',
                className: tourPrevButtonGapClass,
                onClick: prev
              },
              { default: () => labels.value.prevText }
            )
          )
        }
        buttons.push(
          h(
            Button,
            { type: 'button', size: 'sm', onClick: next },
            { default: () => (nav.value.isLast ? labels.value.finishText : labels.value.nextText) }
          )
        )
        footerChildren.push(h('div', { class: 'flex items-center' }, buttons))
        popoverChildren.push(h('div', { class: tourFooterClasses }, footerChildren))
      }

      const {
        class: _className,
        style: _style,
        role: _role,
        tabindex: _tabIndex,
        ...restAttrs
      } = attrs as Record<string, unknown>

      children.push(
        h(
          'div',
          {
            ...restAttrs,
            ref: popoverRef,
            onKeydown: (event: KeyboardEvent) => {
              const dir = tourArrowKey(event.key, event.target)
              if (dir === 'next') {
                event.preventDefault()
                next()
              } else if (dir === 'prev') {
                event.preventDefault()
                prev()
              }
            },
            class: classNames(tourPopoverClasses, props.className, coerceClassValue(attrs.class)),
            ...styleProp(popoverStyle),
            role: 'dialog',
            'aria-modal': 'true',
            'aria-labelledby': ariaLabelledbyFromAttrs ?? (hasTitle ? titleId : undefined),
            'aria-label':
              ariaLabelFromAttrs ?? (hasTitle ? undefined : labels.value.dialogAriaLabel),
            'aria-describedby':
              ariaDescribedbyFromAttrs ?? (hasDescription ? descriptionId : undefined),
            tabindex: -1,
            'data-tiger-tour': ''
          },
          popoverChildren
        )
      )
      children.push(h('div', { class: 'contents', 'data-tiger-overlay-host': '' }))

      return [
        anchor,
        renderVueOverlayOutlet(
          instanceId,
          renderLayer(children),
          portalTarget.value,
          false,
          mounted
        )
      ]
    }
  }
})

export default Tour
