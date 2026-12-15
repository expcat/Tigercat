import {
  defineComponent,
  h,
  computed,
  getCurrentInstance,
  ref,
  watch,
  onMounted,
  onBeforeUnmount,
  useId
} from 'vue'
import {
  classNames,
  mergeStyleValues,
  coerceClassValue,
  chartTooltipBaseClasses,
  chartTooltipLines,
  chartTooltipViewport,
  getChartTooltipTransform,
  isBrowser,
  mapChartTooltipPointToDocument,
  observeElementSize,
  registerEscapeDismiss,
  resolveChartTooltipPosition
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { renderVueOverlayTeleport, useVueOverlayPortalTarget } from '../utils/overlay'
import { hasEmitHandler } from '../utils/emit-with-return'

export interface VueChartTooltipProps {
  content?: string
  open?: boolean
  x?: number
  y?: number
  className?: string
  id?: string
}

export const ChartTooltip = defineComponent({
  name: 'TigerChartTooltip',
  inheritAttrs: false,
  props: {
    content: {
      type: String,
      default: ''
    },
    open: {
      type: Boolean,
      default: false
    },
    x: {
      type: Number,
      default: 0
    },
    y: {
      type: Number,
      default: 0
    },
    className: {
      type: String
    },
    id: {
      type: String
    }
  },
  emits: ['dismiss'],
  setup(props, { slots, attrs, emit }) {
    const instance = getCurrentInstance()
    const tooltipRef = ref<HTMLDivElement | null>(null)
    const generatedId = useId()
    const { anchorRef, target } = useVueOverlayPortalTarget()
    const adjustedPosition = ref({ x: props.x, y: props.y })
    const mounted = ref(false)
    let releaseEscape: (() => void) | undefined
    let stopTooltipSize: (() => void) | undefined

    onMounted(() => {
      mounted.value = true
    })

    const writePosition = (next: { x: number; y: number }) => {
      if (adjustedPosition.value.x !== next.x || adjustedPosition.value.y !== next.y) {
        adjustedPosition.value = next
      }
    }

    const placeTooltip = () => {
      const node = tooltipRef.value
      const host = node?.ownerDocument ?? target.value?.ownerDocument ?? document
      const point = mapChartTooltipPointToDocument({ x: props.x, y: props.y }, document, host)
      const rect = node ? node.getBoundingClientRect() : { width: 0, height: 0 }
      return resolveChartTooltipPosition({
        x: point.x,
        y: point.y,
        rect,
        viewport: chartTooltipViewport(host)
      })
    }

    watch(
      () => [props.x, props.y, props.open, props.content, mounted.value, target.value] as const,
      (_value, _oldValue, onCleanup) => {
        if (!props.open || !mounted.value || !isBrowser()) return

        writePosition(placeTooltip())

        const frameHandle = requestAnimationFrame(() => {
          if (!tooltipRef.value) return
          writePosition(placeTooltip())
        })
        onCleanup(() => cancelAnimationFrame(frameHandle))
      },
      { immediate: true }
    )

    // Re-place when the tooltip's real border box changes, including slot
    // content that resizes itself without prop or children identity changes.
    // The observer follows the tooltip node itself: it may appear, be
    // replaced, or disappear while open stays true.
    watch(
      () => [tooltipRef.value, props.open] as const,
      () => {
        stopTooltipSize?.()
        stopTooltipSize = undefined
        if (!props.open || !isBrowser()) return
        stopTooltipSize = observeElementSize(tooltipRef.value, () => {
          if (!props.open) return
          writePosition(placeTooltip())
        })
      },
      { immediate: true, flush: 'post' }
    )

    watch(
      () => props.open,
      (open) => {
        releaseEscape?.()
        releaseEscape = undefined
        if (!open || !isBrowser() || !hasEmitHandler(instance, 'dismiss')) return
        releaseEscape = registerEscapeDismiss(
          document,
          () => emit('dismiss'),
          () => tooltipRef.value
        )
      },
      { immediate: true }
    )
    onBeforeUnmount(() => {
      releaseEscape?.()
      stopTooltipSize?.()
    })

    const tooltipClasses = computed(() =>
      classNames(chartTooltipBaseClasses, coerceClassValue(attrs.class), props.className)
    )

    return () => {
      const slotContent = slots.default?.()
      const lines = chartTooltipLines(props.content)
      const body =
        slotContent && slotContent.length > 0
          ? slotContent
          : lines.length > 1
            ? h(
                'ul',
                { class: 'm-0 list-none whitespace-pre-line p-0' },
                lines.map((line, index) => h('li', { key: index }, line))
              )
            : lines.length === 1
              ? props.content
              : null
      const tooltip =
        props.open && body
          ? h(
              'div',
              {
                ...attrs,
                ref: tooltipRef,
                id: props.id ?? generatedId,
                class: tooltipClasses.value,
                ...styleProp(
                  mergeStyleValues(
                    { transform: getChartTooltipTransform(adjustedPosition.value) },
                    attrs.style
                  )
                ),
                role: 'tooltip',
                'data-chart-tooltip': 'true'
              },
              body
            )
          : null

      return [
        h('span', { ref: anchorRef, hidden: true }),
        tooltip ? renderVueOverlayTeleport(tooltip, mounted.value ? target.value : null) : null
      ]
    }
  }
})

export default ChartTooltip
