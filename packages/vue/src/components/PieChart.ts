import { defineComponent, computed, getCurrentInstance, h, PropType, useId, ref } from 'vue'
import {
  classNames,
  coerceClassValue,
  getStableChartGradientPrefix,
  pieOuterRadius,
  resolveChartPalette,
  separatePieLabels,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  resolveChartTooltipContent,
  getCartesianChartShellClasses,
  chartMarkTabIndex,
  nextChartRovingIndex,
  isChartNavigationKey,
  getChartLabels,
  mergeTigerLocale,
  formatChartTemplate,
  layoutPieSlices,
  pieSliceDisplayLabel,
  pieSliceTransitionClasses,
  pieSliceLabelInsideClasses,
  resolvePieRadii,
  getPieArcs,
  DEFAULT_PIE_START_ANGLE,
  DONUT_ENTRANCE_CLASS,
  PIE_BASE_SHADOW,
  PIE_EMPHASIS_SHADOW,
  getChartElementOpacity,
  type ChartLegendItem,
  type ChartLegendPosition,
  type ChartPadding,
  type PieChartDatum,
  type PieChartProps as CorePieChartProps,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { ChartCanvas } from './ChartCanvas'
import { ChartLegend } from './ChartLegend'
import { ChartTooltip } from './ChartTooltip'
import { renderPieBind } from './w9-chart-bind'
import { useChartInteraction } from '../composables/useChartInteraction'
import { useResponsiveChartSize } from '../composables/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'

export interface VuePieChartProps extends CorePieChartProps {
  data: PieChartDatum[]
  padding?: ChartPadding
}

export type PieChartProps = VuePieChartProps

export const PieChart = defineComponent({
  name: 'TigerPieChart',
  inheritAttrs: false,
  props: {
    width: { type: Number, default: 320 },
    height: { type: Number, default: 200 },
    padding: { type: [Number, Object] as PropType<ChartPadding>, default: 24 },
    responsive: { type: Boolean, default: true },
    data: { type: Array as PropType<PieChartDatum[]>, required: true },
    innerRadius: { type: Number },
    innerRadiusRatio: { type: Number },
    outerRadius: { type: Number },
    startAngle: { type: Number, default: DEFAULT_PIE_START_ANGLE },
    endAngle: { type: Number, default: undefined },
    padAngle: { type: Number, default: 0 },
    colors: { type: Array as PropType<string[]> },
    showLabels: { type: Boolean, default: false },
    labelFormatter: {
      type: Function as PropType<(value: number, datum: PieChartDatum, index: number) => string>
    },
    hoverable: { type: Boolean, default: false },
    hoveredIndex: { type: Number as PropType<number | null>, default: undefined },
    activeOpacity: { type: Number, default: 1 },
    inactiveOpacity: { type: Number, default: 0.25 },
    selectable: { type: Boolean, default: false },
    selectedIndex: { type: Number as PropType<number | null>, default: undefined },
    showLegend: { type: Boolean, default: false },
    legendPosition: { type: String as PropType<ChartLegendPosition>, default: 'bottom' },
    legendMarkerSize: { type: Number, default: 10 },
    legendGap: { type: Number, default: 8 },
    legendFormatter: {
      type: Function as PropType<(datum: PieChartDatum, index: number) => string>
    },
    showTooltip: { type: Boolean, default: true },
    tooltipFormatter: {
      type: Function as PropType<(datum: PieChartDatum, index: number) => string>
    },
    title: { type: String },
    desc: { type: String },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleChart>>, default: undefined },
    className: { type: String },
    bind: {
      type: Object as PropType<{
        labels?: { index: number; x: number; y: number; width: number; height: number }[]
        values?: number[]
        base?: number
        max?: number
        rose?: boolean
      }>,
      default: undefined
    },
    borderWidth: { type: Number, default: 2 },
    borderColor: { type: String, default: 'var(--tiger-surface)' },
    hoverOffset: { type: Number, default: 8 },
    labelPosition: { type: String as PropType<'inside' | 'outside'>, default: 'inside' },
    shadow: { type: Boolean, default: false },
    gradient: { type: Boolean, default: false },
    centerValue: { type: [String, Number] as PropType<string | number> },
    centerLabel: { type: String },
    animated: { type: Boolean, default: false }
  },
  emits: ['update:hoveredIndex', 'update:selectedIndex', 'slice-click', 'slice-hover'],
  setup(props, { emit, attrs }) {
    const focusedIndex = ref<number | null>(null)
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getChartLabels(mergedLocale.value, props.labels))
    const instance = getCurrentInstance()
    const interactive = computed(
      () => props.hoverable || props.selectable || Boolean(instance?.vnode.props?.onSliceClick)
    )
    const gradientPrefix = getStableChartGradientPrefix('pie', useId())

    const {
      tooltipPosition,
      resolvedHoveredIndex,
      activeIndex,
      resolvedSelectedIndex,
      handleMouseEnter,
      handleMouseMove,
      handleMouseLeave,
      handleClick,
      handleKeyDown,
      handleLegendClick,
      handleLegendHover,
      handleLegendLeave,
      isLegendIndexHidden
    } = useChartInteraction<PieChartDatum>({
      hoverable: computed(() => props.hoverable),
      showTooltip: computed(() => props.showTooltip),
      hoveredIndexProp: () => props.hoveredIndex,
      selectable: computed(() => props.selectable),
      selectedIndexProp: () => props.selectedIndex,
      activeOpacity: computed(() => props.activeOpacity),
      inactiveOpacity: computed(() => props.inactiveOpacity),
      legendPosition: computed(() => props.legendPosition),
      onHoveredIndexChange: (index) => emit('update:hoveredIndex', index),
      onSelectedIndexChange: (index) => emit('update:selectedIndex', index),
      getData: (index) => props.data[index],
      onHover: (index, datum) => emit('slice-hover', index, datum),
      onClick: (index, datum) => emit('slice-click', index, datum)
    })

    const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
      () => props.width,
      () => props.height,
      () => props.padding,
      () => props.responsive
    )

    const palette = computed(() => resolveChartPalette(props.colors))
    const radii = computed(() =>
      resolvePieRadii({
        innerWidth: innerRect.value.width,
        innerHeight: innerRect.value.height,
        innerRadius: props.innerRadius,
        outerRadius: props.outerRadius,
        innerRadiusRatio: props.innerRadiusRatio,
        labelPosition: props.labelPosition,
        outsideLabels: props.showLabels
          ? getPieArcs(props.data, {
              startAngle: props.startAngle,
              endAngle: props.endAngle ?? props.startAngle + Math.PI * 2,
              padAngle: props.padAngle
            }).map((arc) => ({
              startAngle: arc.startAngle,
              endAngle: arc.endAngle,
              text: props.labelFormatter
                ? props.labelFormatter(arc.value, arc.data, arc.index)
                : `${pieSliceDisplayLabel(arc.data, arc.index, labels.value.sliceName)} 100.0%`
            }))
          : undefined,
        hoverOffset: props.hoverOffset
      })
    )
    const slices = computed(() =>
      layoutPieSlices(props.data, {
        cx: radii.value.cx,
        cy: radii.value.cy,
        innerRadius: radii.value.innerRadius,
        outerRadius: radii.value.outerRadius,
        startAngle: props.startAngle,
        endAngle: props.endAngle ?? props.startAngle + Math.PI * 2,
        padAngle: props.padAngle,
        palette: palette.value,
        gradient: props.gradient,
        gradientPrefix,
        hoverOffset: props.hoverOffset,
        labelPosition: props.labelPosition
      })
    )
    const total = computed(() => slices.value.reduce((sum, slice) => sum + slice.value, 0))
    const sliceName = (datum: PieChartDatum, index: number) =>
      pieSliceDisplayLabel(datum, index, labels.value.sliceName)

    const legendItems = computed<ChartLegendItem[]>(() =>
      buildChartLegendItems({
        data: slices.value,
        palette: palette.value,
        activeIndex: activeIndex.value,
        selectedIndex: resolvedSelectedIndex.value,
        getIndex: (slice) => slice.index,
        getLabel: (slice) =>
          props.legendFormatter
            ? props.legendFormatter(slice.datum, slice.index)
            : sliceName(slice.datum, slice.index),
        getColor: (slice) => slice.color,

        isHidden: (index) => isLegendIndexHidden(index)
      })
    )
    const tooltipContent = computed(() =>
      resolveChartTooltipContent(
        resolvedHoveredIndex.value,
        props.data,
        props.tooltipFormatter,
        (datum, index) => {
          const name = sliceName(datum, index)
          const percentage = total.value > 0 ? ((datum.value / total.value) * 100).toFixed(1) : '0'
          return `${name}: ${datum.value} (${percentage}%)`
        }
      )
    )

    return () => {
      const laid = slices.value
      const r = radii.value
      const visibleIndexes = new Set(
        laid.filter((slice) => !isLegendIndexHidden(slice.index)).map((slice) => slice.index)
      )
      const rovingIndex = focusedIndex.value ?? activeIndex.value ?? resolvedHoveredIndex.value
      const centerParts = [props.centerValue, props.centerLabel].filter(
        (part) => part !== undefined
      )
      const resolvedDesc = [props.desc, ...centerParts.map((part) => String(part))]
        .filter(Boolean)
        .join(' ')

      const handleSliceKeyDown = (event: KeyboardEvent, index: number) => {
        if (isChartNavigationKey(event.key)) {
          event.preventDefault()
          const next = nextChartRovingIndex(index, event.key, visibleIndexes)
          if (next === undefined) return
          focusedIndex.value = next
          const node = (event.currentTarget as SVGElement).ownerSVGElement?.querySelector(
            `[data-pie-slice][data-index="${next}"]`
          )
          if (node instanceof SVGElement) node.focus()
          handleMouseEnter(next, event)
          return
        }
        handleKeyDown(event, index)
      }

      const chart = h(
        ChartCanvas,
        {
          width: props.width,
          height: props.height,
          padding: props.padding,
          responsive: props.responsive,
          title: props.title,
          desc: resolvedDesc || undefined,
          'aria-label': props.title ? undefined : labels.value.pieChartAriaLabel,
          className: props.animated ? DONUT_ENTRANCE_CLASS : undefined,
          onResolvedSizeChange
        },
        {
          default: () => {
            const gradientDefs = props.gradient
              ? h(
                  'defs',
                  null,
                  laid.map((slice) =>
                    h(
                      'linearGradient',
                      {
                        key: `pie-grad-${slice.index}`,
                        id: `${gradientPrefix}-${slice.index}`,
                        gradientUnits: 'userSpaceOnUse',
                        x1: r.cx,
                        y1: r.cy - r.outerRadius,
                        x2: r.cx,
                        y2: r.cy + r.outerRadius
                      },
                      [
                        h('stop', { offset: '0%', 'stop-color': slice.color, 'stop-opacity': '1' }),
                        h('stop', {
                          offset: '100%',
                          'stop-color': slice.color,
                          'stop-opacity': '0.7'
                        })
                      ]
                    )
                  )
                )
              : null
            const clip =
              r.innerRadius > 0 && centerParts.length > 0
                ? h('clipPath', { id: `${gradientPrefix}-center` }, [
                    h('circle', { cx: r.cx, cy: r.cy, r: r.innerRadius })
                  ])
                : null
            const sliceNodes = laid.map((slice) => {
              const isEmphasized = activeIndex.value === slice.index
              const ariaLabel = formatChartTemplate(labels.value.sliceAriaLabel, {
                label: sliceName(slice.datum, slice.index),
                value: slice.value,
                percent: slice.percent.toFixed(1)
              })
              return h(
                'g',
                {
                  key: `slice-${slice.index}`,
                  transform:
                    interactive.value && isEmphasized
                      ? `translate(${slice.hoverDx} ${slice.hoverDy})`
                      : undefined
                },
                [
                  h('path', {
                    d: slice.path,
                    fill: slice.fill,
                    'pointer-events': isLegendIndexHidden(slice.index) ? 'none' : undefined,
                    opacity: isLegendIndexHidden(slice.index)
                      ? 0
                      : getChartElementOpacity(slice.index, activeIndex.value, {
                          activeOpacity: props.activeOpacity,
                          inactiveOpacity: props.inactiveOpacity
                        }),
                    stroke: props.borderColor,
                    'stroke-width': props.borderWidth,
                    'stroke-linejoin': 'round',
                    'data-pie-slice': 'true',
                    'data-index': slice.index,
                    tabindex:
                      interactive.value && visibleIndexes.has(slice.index)
                        ? chartMarkTabIndex(slice.index, rovingIndex, visibleIndexes)
                        : undefined,
                    role: interactive.value ? 'button' : undefined,
                    'aria-hidden': interactive.value ? undefined : true,
                    'aria-label': interactive.value ? ariaLabel : undefined,
                    class: classNames(
                      interactive.value && 'cursor-pointer',
                      pieSliceTransitionClasses
                    ),
                    ...styleProp({
                      filter: props.shadow
                        ? isEmphasized
                          ? PIE_EMPHASIS_SHADOW
                          : PIE_BASE_SHADOW
                        : undefined
                    }),
                    onMouseenter: isLegendIndexHidden(slice.index)
                      ? undefined
                      : (e: MouseEvent) => handleMouseEnter(slice.index, e),
                    onMousemove: isLegendIndexHidden(slice.index) ? undefined : handleMouseMove,
                    onMouseleave: isLegendIndexHidden(slice.index) ? undefined : handleMouseLeave,
                    onFocus:
                      interactive.value && !isLegendIndexHidden(slice.index)
                        ? (e: FocusEvent) => {
                            focusedIndex.value = slice.index
                            handleMouseEnter(slice.index, e)
                          }
                        : undefined,
                    onClick: isLegendIndexHidden(slice.index)
                      ? undefined
                      : () => handleClick(slice.index),
                    onKeydown: isLegendIndexHidden(slice.index)
                      ? undefined
                      : (e: KeyboardEvent) => handleSliceKeyDown(e, slice.index)
                  })
                ]
              )
            })
            const outsideLabels =
              props.showLabels && props.labelPosition === 'outside'
                ? laid.map((slice) => {
                    const text = props.labelFormatter
                      ? props.labelFormatter(slice.value, slice.datum, slice.index)
                      : `${sliceName(slice.datum, slice.index)} ${slice.percent.toFixed(1)}%`
                    return h(
                      'g',
                      {
                        key: `label-group-${slice.index}`,
                        opacity: isLegendIndexHidden(slice.index) ? 0 : undefined,
                        'aria-hidden': interactive.value ? 'true' : undefined
                      },
                      [
                        h('polyline', {
                          points: slice.outside?.points,
                          fill: 'none',
                          stroke: slice.color,
                          'stroke-width': 1,
                          opacity: 0.5
                        }),
                        h(
                          'text',
                          {
                            x: slice.outside?.x,
                            y: slice.outside?.y,
                            'text-anchor': slice.outside?.textAnchor,
                            'dominant-baseline': 'middle',
                            class: 'fill-[color:var(--tiger-text)] text-xs'
                          },
                          text
                        )
                      ]
                    )
                  })
                : []
            const insideLabels =
              props.showLabels && props.labelPosition !== 'outside'
                ? laid.map((slice) => {
                    const text = props.labelFormatter
                      ? props.labelFormatter(slice.value, slice.datum, slice.index)
                      : sliceName(slice.datum, slice.index)
                    return h(
                      'text',
                      {
                        key: `label-${slice.index}`,
                        x: slice.labelX,
                        y: slice.labelY,
                        opacity: isLegendIndexHidden(slice.index) ? 0 : undefined,
                        class: pieSliceLabelInsideClasses,
                        fill: slice.labelFill,
                        'text-anchor': 'middle',
                        'dominant-baseline': 'middle',
                        'aria-hidden': interactive.value ? 'true' : undefined
                      },
                      text
                    )
                  })
                : []
            const centerNode =
              centerParts.length > 0
                ? h(
                    'g',
                    {
                      'data-donut-center': 'true',
                      'clip-path': r.innerRadius > 0 ? `url(#${gradientPrefix}-center)` : undefined,
                      'aria-hidden': 'true'
                    },
                    [
                      props.centerValue !== undefined
                        ? h(
                            'text',
                            {
                              x: r.cx,
                              y: props.centerLabel !== undefined ? r.cy - 8 : r.cy,
                              'text-anchor': 'middle',
                              'dominant-baseline': 'middle',
                              class: 'fill-[color:var(--tiger-text)] text-xl font-semibold'
                            },
                            `${props.centerValue}`
                          )
                        : null,
                      props.centerLabel !== undefined
                        ? h(
                            'text',
                            {
                              x: r.cx,
                              y: props.centerValue !== undefined ? r.cy + 12 : r.cy,
                              'text-anchor': 'middle',
                              'dominant-baseline': 'middle',
                              class: 'fill-[color:var(--tiger-text-secondary)] text-xs'
                            },
                            props.centerLabel
                          )
                        : null
                    ]
                  )
                : null
            return [
              gradientDefs,
              clip,
              ...sliceNodes,
              ...outsideLabels,
              ...insideLabels,
              centerNode
            ]
          }
        }
      )

      const tooltip = props.showTooltip
        ? h(ChartTooltip, {
            content: tooltipContent.value,
            open: resolvedHoveredIndex.value !== null && tooltipContent.value !== '',
            x: tooltipPosition.value.x,
            y: tooltipPosition.value.y
          })
        : null

      return h(
        'div',
        {
          ...attrs,
          class: getCartesianChartShellClasses({
            showLegend: props.showLegend,
            legendPosition: props.legendPosition,
            responsive: props.responsive,
            className: classNames(coerceClassValue(attrs.class), props.className)
          }),
          'data-pie-chart': '',
          'data-donut-chart': r.innerRadius > 0 ? '' : undefined
        },
        [
          chart,
          props.showLegend
            ? h(ChartLegend, {
                items: legendItems.value,
                orientation: chartLegendOrientationFromPosition(props.legendPosition),
                markerSize: props.legendMarkerSize,
                gap: props.legendGap,
                interactive: props.hoverable || props.selectable,
                ariaLabel: labels.value.legendAriaLabel,
                onItemClick: handleLegendClick,
                onItemHover: handleLegendHover,
                onItemLeave: handleLegendLeave
              })
            : null,
          props.bind
            ? renderPieBind({
                labels: separatePieLabels(props.bind.labels ?? []).map((label) => ({
                  index: label.index,
                  y: label.y
                })),
                radii: (props.bind.values ?? []).map((value) =>
                  pieOuterRadius(
                    props.bind?.rose ? 'rose' : 'equal',
                    props.bind?.base ?? 40,
                    value,
                    props.bind?.max ?? 1
                  )
                )
              })
            : null,
          tooltip
        ]
      )
    }
  }
})

export default PieChart
