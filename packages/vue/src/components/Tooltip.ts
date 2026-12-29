import { defineComponent, computed, h, PropType, ref, useId, watch } from 'vue'
import { usePopup } from '../utils/use-popup'
import { TooltipDelayProvider, useTooltipDelayGroup } from '../utils/tooltip-delay'
export { TooltipDelayProvider }
import { renderVueOverlayTeleport } from '../utils/overlay'
import { assignOverlayTriggerRef, renderOverlayTrigger } from '../utils/overlay-trigger'
import {
  classNames,
  coerceClassValue,
  devWarn,
  getFocusableElements,
  getOverlayTriggerAria,
  getTooltipContainerClasses,
  getTooltipTriggerClasses,
  getFloatingArrowStyle,
  getTooltipArrowClasses,
  getTooltipContentClasses,
  type TooltipTrigger,
  type FloatingPlacement,
  type StyleValue
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'

export interface VueTooltipProps {
  open?: boolean
  defaultOpen?: boolean
  content?: string
  trigger?: TooltipTrigger
  placement?: FloatingPlacement
  disabled?: boolean
  offset?: number
  showDelay?: number
  hideDelay?: number
  asChild?: boolean
  className?: string
  style?: StyleValue
}

export type TooltipProps = VueTooltipProps

export const Tooltip = defineComponent({
  name: 'TigerTooltip',
  inheritAttrs: false,
  props: {
    open: { type: Boolean, default: undefined },
    defaultOpen: { type: Boolean, default: false },
    content: { type: String, default: undefined },
    trigger: { type: String as PropType<TooltipTrigger>, default: 'hover' as TooltipTrigger },
    placement: { type: String as PropType<FloatingPlacement>, default: 'top' as FloatingPlacement },
    disabled: { type: Boolean, default: false },
    offset: { type: Number, default: 8 },
    showDelay: { type: Number, default: undefined },
    hideDelay: { type: Number, default: undefined },
    asChild: { type: Boolean, default: false },
    className: { type: String, default: undefined },
    style: { type: [String, Object, Array] as PropType<StyleValue>, default: undefined }
  },
  emits: ['update:open', 'open-change'],
  setup(props, { slots, emit, attrs }) {
    const attrsRecord = attrs as Record<string, unknown>
    const delayGroup = useTooltipDelayGroup()
    const arrowRef = ref<HTMLElement | null>(null)

    const {
      currentVisible,
      containerRef,
      triggerRef,
      floatingRef,
      floatingStyles,
      floatingClasses,
      actualPlacement,
      positioned,
      overlayTarget,
      triggerHandlers,
      arrowX,
      arrowY
    } = usePopup({
      props,
      emit,
      arrowRef,
      getSkipShowDelay: () => delayGroup?.shouldSkip() ?? false,
      onShown: () => delayGroup?.noteOpen()
    })

    watch(currentVisible, (visible) => {
      if (!visible) return
      const root = floatingRef.value
      if (root && getFocusableElements(root).length > 0) {
        devWarn(
          'tooltip.content',
          '[Tigercat] Tooltip content is plain text. Use Popover for interactive content.'
        )
      }
    })

    const tooltipId = `tiger-tooltip-${useId()}`

    const containerClasses = computed(() =>
      classNames(getTooltipContainerClasses(), props.className, coerceClassValue(attrsRecord.class))
    )
    const triggerClasses = computed(() => getTooltipTriggerClasses(props.disabled))
    const contentClasses = computed(() => getTooltipContentClasses())
    const arrowStyle = computed(() =>
      getFloatingArrowStyle(actualPlacement.value, { x: arrowX.value, y: arrowY.value })
    )

    return () => {
      const defaultSlot = slots.default?.()
      if (!defaultSlot || defaultSlot.length === 0) return null

      const {
        class: _class,
        style: _style,
        title: _title,
        ...restAttrs
      } = attrsRecord as { class?: unknown; style?: unknown; title?: unknown } & Record<
        string,
        unknown
      >

      const triggerAria = getOverlayTriggerAria({
        kind: 'tooltip',
        open: currentVisible.value,
        describedBy: tooltipId,
        disabled: props.disabled
      })

      return h(
        'div',
        {
          ...restAttrs,
          ref: containerRef,
          class: containerClasses.value,
          ...styleProp(props.style)
        },
        [
          renderOverlayTrigger({
            asChild: props.asChild,
            child: defaultSlot.length === 1 ? defaultSlot[0] : defaultSlot,
            setTriggerRef: (el) => assignOverlayTriggerRef(triggerRef, el),
            className: props.asChild ? undefined : triggerClasses.value,
            disabled: props.disabled,
            aria: triggerAria,
            handlers: triggerHandlers.value
          }),
          currentVisible.value
            ? renderVueOverlayTeleport(
                h(
                  'div',
                  {
                    ref: floatingRef,
                    class: floatingClasses.value,
                    style: floatingStyles.value,
                    'data-positioned': positioned.value,
                    'aria-hidden': false
                  },
                  [
                    h(
                      'div',
                      { id: tooltipId, role: 'tooltip', class: contentClasses.value },
                      props.content
                    ),
                    h('span', {
                      ref: arrowRef,
                      'data-tiger-floating-arrow': '',
                      class: getTooltipArrowClasses(),
                      style: arrowStyle.value,
                      'aria-hidden': 'true'
                    })
                  ]
                ),
                overlayTarget.value
              )
            : null
        ]
      )
    }
  }
})

export default Tooltip
