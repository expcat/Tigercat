import { computed, defineComponent, h, reactive, ref, type PropType } from 'vue'
import {
  classNames,
  coerceClassValue,
  downloadChartSvg,
  getCartesianChartShellClasses,
  getChartLabels,
  mergeTigerLocale,
  resolveButtonClasses,
  layoutSankey,
  readPageWritingDirection,
  type ChartPadding,
  type SankeyChartProps as CoreSankeyChartProps,
  type SankeyLink,
  type SankeyNode,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { ChartCanvas } from './ChartCanvas'

export type SankeyChartProps = CoreSankeyChartProps
export type VueSankeyChartProps = InstanceType<typeof SankeyChart>['$props']

export const SankeyChart = defineComponent({
  name: 'TigerSankeyChart',
  inheritAttrs: false,
  props: {
    nodes: { type: Array as PropType<SankeyNode[]>, required: true },
    links: { type: Array as PropType<SankeyLink[]>, required: true },
    width: { type: Number, default: 480 },
    height: { type: Number, default: 280 },
    padding: { type: [Number, Object] as PropType<ChartPadding>, default: 16 },
    title: { type: String, default: undefined },
    desc: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleChart>>, default: undefined },
    className: { type: String, default: undefined },
    responsive: { type: Boolean, default: true }
  },
  setup(props, { attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getChartLabels(mergedLocale.value, props.labels))
    const hostRef = ref<HTMLElement | null>(null)
    let lastInnerWidth: number | null = null
    let lastInnerHeight: number | null = null
    let lastDirection: 'ltr' | 'rtl' | null = null
    const layoutInputs = reactive({
      innerWidth: 0,
      innerHeight: 0,
      direction: 'ltr' as 'ltr' | 'rtl'
    })
    const geometry = computed(() => {
      // Read reactive fields so in-place updates inside nodes/links invalidate the cache.
      for (const node of props.nodes) {
        void node.id
        void node.label
      }
      for (const link of props.links) {
        void link.source
        void link.target
        void link.value
      }
      return layoutSankey(
        props.nodes,
        props.links,
        layoutInputs.innerWidth,
        layoutInputs.innerHeight,
        layoutInputs.direction
      )
    })
    const exportChart = () => {
      const svg = hostRef.value?.querySelector('svg')
      if (svg instanceof SVGSVGElement) downloadChartSvg(svg, 'sankey')
    }
    return () => {
      const direction = readPageWritingDirection() === 'rtl' ? 'rtl' : 'ltr'
      const ariaLabel = attrs['aria-label']
      return h(
        'div',
        {
          ...attrs,
          ref: hostRef,
          class: getCartesianChartShellClasses({
            showLegend: false,
            responsive: props.responsive,
            className: classNames(coerceClassValue(attrs.class), props.className)
          })
        },
        [
          h(
            'button',
            {
              type: 'button',
              class: resolveButtonClasses({ variant: 'outline', size: 'sm' }),
              onClick: exportChart
            },
            labels.value.exportText
          ),
          h(
            ChartCanvas,
            {
              width: props.width,
              height: props.height,
              title: props.title,
              desc: props.desc,
              'aria-label':
                (typeof ariaLabel === 'string' && ariaLabel) ||
                (props.title ? undefined : labels.value.chartAriaLabel),
              responsive: props.responsive,
              padding: props.padding
            },
            {
              default: (ctx: { innerRect: { width: number; height: number } }) => {
                if (
                  ctx.innerRect.width !== lastInnerWidth ||
                  ctx.innerRect.height !== lastInnerHeight ||
                  direction !== lastDirection
                ) {
                  lastInnerWidth = ctx.innerRect.width
                  lastInnerHeight = ctx.innerRect.height
                  lastDirection = direction
                  layoutInputs.innerWidth = ctx.innerRect.width
                  layoutInputs.innerHeight = ctx.innerRect.height
                  layoutInputs.direction = direction
                }
                const laid = geometry.value
                return [
                  ...laid.links.map((link, index) =>
                    h('path', {
                      key: `link-${index}`,
                      'data-sankey-link': '',
                      d: link.path,
                      fill: 'none',
                      stroke: 'var(--tiger-primary, #2563eb)',
                      'stroke-width': link.width,
                      opacity: 0.35
                    })
                  ),
                  ...laid.nodes.map((node) =>
                    h('rect', {
                      key: node.id,
                      'data-sankey-node': node.id,
                      role: 'img',
                      'aria-label': node.label,
                      x: node.x,
                      y: node.y,
                      width: node.width,
                      height: node.height,
                      fill: 'var(--tiger-primary, #2563eb)'
                    })
                  )
                ]
              }
            }
          )
        ]
      )
    }
  }
})
