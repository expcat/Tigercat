import { defineComponent, computed, h, PropType, ref, useId } from 'vue'
import {
  classNames,
  chartTooltipLines,
  coerceClassValue,
  getStableChartGradientPrefix,
  resolveTopOverlayDocument,
  linePointTransitionClasses,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  DEFAULT_CHART_PADDING,
  buildChartSeriesKeys,
  resolveMultiSeriesTooltipContent,
  resolveSeriesData,
  defaultSeriesXYTooltipFormatter,
  defaultChartSeriesName,
  layoutLineSeries,
  getChartElementOpacity,
  brushDomain,
  chartReferenceInDomain,
  getCartesianChartShellClasses,
  flattenChartPoints,
  chartPointTabIndex,
  resolveCartesianSeriesScales,
  CHART_SURFACE_FILL,
  LINE_DRAW_CLASS,
  chartHoverShadowStyle,
  getChartLabels,
  mergeTigerLocale,
  formatChartTemplate,
  type ChartCurveType,
  type ChartGridLineStyle,
  type ChartLegendItem,
  type ChartLegendPosition,
  type ChartPadding,
  type ChartScale,
  type ChartScaleValue,
  type LineChartDatum,
  type LineChartProps as CoreLineChartProps,
  type LineChartSeries,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { ChartAxis } from './ChartAxis'
import { ChartCanvas } from './ChartCanvas'
import { ChartGrid } from './ChartGrid'
import { ChartLegend } from './ChartLegend'
import { ChartSeries } from './ChartSeries'
import { ChartTooltip } from './ChartTooltip'
import { renderAxisBind } from './w9-chart-bind'
import { useCartesianSeriesPoints } from '../composables/useCartesianSeriesPoints'
import { useChartInteraction } from '../composables/useChartInteraction'
import { useResponsiveChartSize } from '../composables/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'

export interface VueLineChartProps extends CoreLineChartProps {
  data?: LineChartDatum[]
  series?: LineChartSeries[]
  padding?: ChartPadding
  xScale?: ChartScale
  yScale?: ChartScale
  onPointClick?: (seriesIndex: number, pointIndex: number, datum: LineChartDatum) => void
}

export type LineChartProps = VueLineChartProps

// Asymmetric default padding leaves room for the left y-axis tick labels
// (3-digit / currency values) and the bottom x-axis label so they are not clipped.

export const LineChart = defineComponent({
  name: 'TigerLineChart',
  inheritAttrs: false,
  props: {
    width: {
      type: Number,
      default: 320
    },
    height: {
      type: Number,
      default: 200
    },
    padding: {
      type: [Number, Object] as PropType<ChartPadding>,
      default: () => ({ ...DEFAULT_CHART_PADDING })
    },
    responsive: { type: Boolean, default: true },
    data: {
      type: Array as PropType<LineChartDatum[]>
    },
    series: {
      type: Array as PropType<LineChartSeries[]>
    },
    xScale: {
      type: Object as PropType<ChartScale>
    },
    yScale: {
      type: Object as PropType<ChartScale>
    },
    lineColor: {
      type: String,
      default: 'var(--tiger-primary)'
    },
    strokeWidth: {
      type: Number,
      default: 2
    },
    curve: {
      type: String as PropType<ChartCurveType>,
      default: 'linear'
    },
    showPoints: {
      type: Boolean,
      default: true
    },
    pointSize: {
      type: Number,
      default: 4
    },
    pointColor: {
      type: String
    },
    showGrid: {
      type: Boolean,
      default: true
    },
    showAxis: {
      type: Boolean,
      default: true
    },
    showXAxis: {
      type: Boolean,
      default: true
    },
    showYAxis: {
      type: Boolean,
      default: true
    },
    includeZero: {
      type: Boolean,
      default: false
    },
    xAxisLabel: {
      type: String
    },
    yAxisLabel: {
      type: String
    },
    xTicks: {
      type: Number,
      default: 5
    },
    yTicks: {
      type: Number,
      default: 5
    },
    xTickValues: {
      type: Array as PropType<ChartScaleValue[]>
    },
    yTickValues: {
      type: Array as PropType<number[]>
    },
    xTickFormat: {
      type: Function as PropType<(value: ChartScaleValue) => string>
    },
    yTickFormat: {
      type: Function as PropType<(value: ChartScaleValue) => string>
    },
    gridLineStyle: {
      type: String as PropType<ChartGridLineStyle>,
      default: 'solid'
    },
    gridStrokeWidth: {
      type: Number,
      default: 1
    },
    colors: {
      type: Array as PropType<string[]>
    },
    // Interaction props
    hoverable: {
      type: Boolean,
      default: false
    },
    hoveredIndex: {
      type: Number as PropType<number | null>,
      default: undefined
    },
    activeOpacity: {
      type: Number,
      default: 1
    },
    inactiveOpacity: {
      type: Number,
      default: 0.25
    },
    selectable: {
      type: Boolean,
      default: false
    },
    selectedIndex: {
      type: Number as PropType<number | null>,
      default: undefined
    },
    // Legend props
    showLegend: {
      type: Boolean,
      default: false
    },
    legendPosition: {
      type: String as PropType<ChartLegendPosition>,
      default: 'bottom'
    },
    legendMarkerSize: {
      type: Number,
      default: 10
    },
    legendGap: {
      type: Number,
      default: 8
    },
    // Area fill props
    showArea: {
      type: Boolean,
      default: false
    },
    areaOpacity: {
      type: Number,
      default: 0.15
    },
    // Point styling
    pointHollow: {
      type: Boolean,
      default: false
    },
    // Animation
    animated: {
      type: Boolean,
      default: false
    },
    // Stroke gradient (modern look — opt-in)
    strokeGradient: {
      type: Boolean,
      default: false
    },
    // Point fill radial gradient (modern look — opt-in)
    pointGradient: {
      type: Boolean,
      default: false
    },
    // Tooltip props
    showTooltip: {
      type: Boolean,
      default: true
    },
    tooltipFormatter: {
      type: Function as PropType<
        (
          datum: LineChartDatum,
          seriesIndex: number,
          pointIndex: number,
          series?: LineChartSeries
        ) => string
      >
    },
    legendFormatter: {
      type: Function as PropType<(series: LineChartSeries, index: number) => string>
    },
    // Accessibility
    title: {
      type: String
    },
    desc: {
      type: String
    },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleChart>>, default: undefined },
    className: {
      type: String
    },
    bind: {
      type: Object as PropType<{
        time?: (number | Date)[]
        reference?: { axis?: 'y' | 'y2'; value: number; end?: number }
        domain?: { min: number; max: number }
        brush?: { min: number; max: number }
        secondAxis?: boolean
        tooltip?: { name: string; value: number }[]
        tooltipTotal?: number
        exportSvg?: SVGSVGElement | null
      }>,
      default: undefined
    },
    onPointClick: {
      type: Function as PropType<
        (seriesIndex: number, pointIndex: number, datum: LineChartDatum) => void
      >
    }
  },
  emits: [
    'update:hoveredIndex',
    'update:selectedIndex',
    'series-click',
    'series-hover',
    'point-click',
    'point-hover'
  ],
  setup(props, { emit, attrs }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getChartLabels(mergedLocale.value, props.labels))

    // Unique gradient prefix for area fills
    const gradientPrefix = getStableChartGradientPrefix('line', useId())
    const tooltipId = `${gradientPrefix}-tooltip`
    const rootRef = ref<HTMLElement | null>(null)
    const keyboardPoint = ref<{ seriesIndex: number; pointIndex: number } | null>(null)

    const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
      () => props.width,
      () => props.height,
      () => props.padding,
      () => props.responsive
    )

    // Normalize series data. Single-series colors (`lineColor`/`pointColor`)
    // seed the synthesized series so they apply when only `data` is provided.
    const resolvedSeries = computed<LineChartSeries[]>(() =>
      resolveSeriesData(props.series, props.data, {
        color: props.lineColor,
        pointColor: props.pointColor
      } as Partial<Omit<LineChartSeries, 'data'>>)
    )

    // Use shared interaction composable for series-level interaction
    const {
      activeIndex,
      resolvedSelectedIndex,
      handleMouseEnter: handleSeriesHoverEnter,
      handleMouseLeave: handleSeriesHoverLeave,
      handleClick: handleSeriesSelect,
      handleLegendClick,
      handleLegendHover,
      handleLegendLeave,
      isLegendIndexHidden
    } = useChartInteraction<LineChartSeries>({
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
      getData: (index: number) => resolvedSeries.value[index],
      onHover: (index, datum) => emit('series-hover', index, datum),
      onClick: (index, datum) => emit('series-click', index, datum)
    })

    const allData = computed(() => resolvedSeries.value.flatMap((s) => s.data))
    const xValues = computed(() => allData.value.map((d) => d.x))
    const yValues = computed(() => allData.value.map((d) => d.y))
    const resolvedScales = computed(() =>
      resolveCartesianSeriesScales({
        xValues: xValues.value,
        yValues: yValues.value,
        innerWidth: innerRect.value.width,
        innerHeight: innerRect.value.height,
        xScale: props.xScale,
        yScale: props.yScale,
        includeZero: Boolean(
          props.includeZero || resolvedSeries.value.some((s) => s.showArea ?? props.showArea)
        )
      })
    )
    const resolvedXScale = computed(() => resolvedScales.value.xScale)
    const resolvedYScale = computed(() => resolvedScales.value.yScale)

    const shouldShowXAxis = computed(() => props.showAxis && props.showXAxis)
    const shouldShowYAxis = computed(() => props.showAxis && props.showYAxis)

    const palette = computed(() => resolveChartPalette(props.colors))
    const seriesKeys = computed(() =>
      buildChartSeriesKeys(resolvedSeries.value, { prefix: 'line-' })
    )

    const seriesData = computed(() => {
      const laidOut = layoutLineSeries(
        resolvedSeries.value,
        resolvedXScale.value,
        resolvedYScale.value,
        {
          curve: props.curve,
          palette: palette.value,
          activeIndex: null,
          showArea: props.showArea,
          areaOpacity: props.areaOpacity,
          strokeWidth: props.strokeWidth,
          showPoints: props.showPoints,
          pointSize: props.pointSize,
          pointColor: props.pointColor,
          pointHollow: props.pointHollow,
          activeOpacity: props.activeOpacity,
          inactiveOpacity: props.inactiveOpacity
        }
      )
      return laidOut.map((item, seriesIndex) => ({
        ...item,
        seriesKey: seriesKeys.value[seriesIndex]
      }))
    })

    const flatPoints = computed(() =>
      flattenChartPoints(seriesData.value.filter((sd) => !isLegendIndexHidden(sd.seriesIndex)))
    )

    const legendItems = computed<ChartLegendItem[]>(() =>
      buildChartLegendItems({
        data: resolvedSeries.value,
        palette: palette.value,
        activeIndex: activeIndex.value,
        selectedIndex: resolvedSelectedIndex.value,
        getLabel: (s, i) =>
          props.legendFormatter
            ? props.legendFormatter(s, i)
            : (s.name ?? defaultChartSeriesName(i, labels.value.seriesName)),
        getColor: (s, i) => s.color ?? palette.value[i % palette.value.length],

        isHidden: (index) => isLegendIndexHidden(index)
      })
    )

    const handlePointClick = (seriesIndex: number, pointIndex: number) => {
      if (isLegendIndexHidden(seriesIndex)) return
      const datum = resolvedSeries.value[seriesIndex]?.data[pointIndex]
      emit('point-click', seriesIndex, pointIndex, datum)
    }

    const {
      hoveredPointInfo,
      tooltipPosition,
      handlePointMouseEnter,
      handlePointMouseMove,
      handlePointMouseLeave,
      showPointTooltipFromElement,
      handlePlotMouseMove,
      handlePointKeydown
    } = useCartesianSeriesPoints({
      showTooltip: () => props.showTooltip,
      hoverable: () => props.hoverable,
      innerRect,
      getSeriesPoints: () => seriesData.value,
      isSeriesHidden: isLegendIndexHidden,
      getDatum: (seriesIndex, pointIndex) => resolvedSeries.value[seriesIndex]?.data[pointIndex],
      getSeriesKeys: () => seriesKeys.value,
      getFlatPoints: () => flatPoints.value,
      onPointHover: (seriesIndex, pointIndex, datum) =>
        emit('point-hover', seriesIndex, pointIndex, datum),
      onPointActivate: handlePointClick
    })

    const tooltipContent = computed(() =>
      resolveMultiSeriesTooltipContent(
        hoveredPointInfo.value,
        resolvedSeries.value,
        props.tooltipFormatter,
        (datum, seriesIndex, pointIndex, s) =>
          defaultSeriesXYTooltipFormatter(
            datum,
            seriesIndex,
            pointIndex,
            s,
            labels.value.seriesName
          )
      )
    )
    const tooltipSameDocument = computed(() => {
      const ownerDocument = rootRef.value?.ownerDocument ?? null
      return ownerDocument !== null && resolveTopOverlayDocument(ownerDocument) === ownerDocument
    })

    return () => {
      const pointClickable = typeof props.onPointClick === 'function'
      const trackPointHover = props.showTooltip || props.hoverable
      const tooltipOpen =
        props.showTooltip &&
        hoveredPointInfo.value !== null &&
        chartTooltipLines(tooltipContent.value).length > 0
      const ariaLabel = attrs['aria-label']
      const chart = h(
        ChartCanvas,
        {
          width: props.width,
          height: props.height,
          padding: props.padding,
          responsive: props.responsive,
          title: props.title,
          desc: props.desc,
          'aria-label':
            (typeof ariaLabel === 'string' && ariaLabel) ||
            (props.title ? undefined : labels.value.lineChartAriaLabel),
          onResolvedSizeChange
        },
        {
          default: () =>
            [
              props.showGrid
                ? h(ChartGrid, {
                    xScale: resolvedXScale.value,
                    yScale: resolvedYScale.value,
                    show: 'both',
                    xTicks: props.xTicks,
                    yTicks: props.yTicks,
                    xTickValues: props.xTickValues,
                    yTickValues: props.yTickValues,
                    lineStyle: props.gridLineStyle,
                    strokeWidth: props.gridStrokeWidth
                  })
                : null,
              shouldShowXAxis.value
                ? h(ChartAxis, {
                    scale: resolvedXScale.value,
                    orientation: 'bottom',
                    y: innerRect.value.height,
                    ticks: props.xTicks,
                    tickValues: props.xTickValues,
                    tickFormat: props.xTickFormat,
                    label: props.xAxisLabel
                  })
                : null,
              shouldShowYAxis.value
                ? h(ChartAxis, {
                    scale: resolvedYScale.value,
                    orientation: 'left',
                    ticks: props.yTicks,
                    tickValues: props.yTickValues,
                    tickFormat: props.yTickFormat,
                    label: props.yAxisLabel
                  })
                : null,
              // Gradient defs and animation styles
              seriesData.value.some((sd) => sd.showArea) ||
              props.strokeGradient ||
              props.pointGradient
                ? h('defs', null, [
                    ...seriesData.value
                      .filter((sd) => sd.showArea)
                      .map((sd) =>
                        h(
                          'linearGradient',
                          {
                            key: `area-grad-${sd.seriesKey}`,
                            id: `${gradientPrefix}-${sd.seriesKey}`,
                            x1: '0',
                            y1: '0',
                            x2: '0',
                            y2: '1'
                          },
                          [
                            h('stop', {
                              offset: '0%',
                              'stop-color': sd.color,
                              'stop-opacity': sd.areaOpacity
                            }),
                            h('stop', {
                              offset: '100%',
                              'stop-color': sd.color,
                              'stop-opacity': 0.02
                            })
                          ]
                        )
                      ),
                    // Point fill radial gradients (bright center → series color edge)
                    ...(props.pointGradient
                      ? seriesData.value.map((sd) =>
                          h(
                            'radialGradient',
                            {
                              key: `point-grad-${sd.seriesKey}`,
                              id: `${gradientPrefix}-point-${sd.seriesKey}`,
                              cx: '0.5',
                              cy: '0.5',
                              r: '0.5'
                            },
                            [
                              h('stop', {
                                offset: '0%',
                                'stop-color': `color-mix(in oklab, ${sd.color} 100%, white 30%)`
                              }),
                              h('stop', {
                                offset: '70%',
                                'stop-color': sd.color
                              }),
                              h('stop', {
                                offset: '100%',
                                'stop-color': `color-mix(in oklab, ${sd.color} 100%, black 12%)`
                              })
                            ]
                          )
                        )
                      : []),
                    // Stroke gradients (3-stop horizontal lighter→base→darker)
                    ...(props.strokeGradient
                      ? seriesData.value.map((sd) =>
                          h(
                            'linearGradient',
                            {
                              key: `stroke-grad-${sd.seriesKey}`,
                              id: `${gradientPrefix}-stroke-${sd.seriesKey}`,
                              x1: '0',
                              y1: '0',
                              x2: '1',
                              y2: '0'
                            },
                            [
                              h('stop', {
                                offset: '0%',
                                'stop-color': `color-mix(in oklab, ${sd.color} 100%, white 12%)`
                              }),
                              h('stop', {
                                offset: '50%',
                                'stop-color': sd.color
                              }),
                              h('stop', {
                                offset: '100%',
                                'stop-color': `color-mix(in oklab, ${sd.color} 100%, black 8%)`
                              })
                            ]
                          )
                        )
                      : [])
                  ])
                : null,
              // Plot group owns nearest-point hover; the transparent rect is a
              // background layer under fills/lines/points so their pointer and
              // click events reach their real targets and bubble up here.
              h(
                'g',
                {
                  onMousemove: trackPointHover ? handlePlotMouseMove : undefined,
                  onMouseleave: trackPointHover ? handlePointMouseLeave : undefined
                },
                [
                  trackPointHover
                    ? h('rect', {
                        width: innerRect.value.width,
                        height: innerRect.value.height,
                        fill: 'transparent',
                        'data-plot-hit': ''
                      })
                    : null,
                  ...seriesData.value.map((sd) =>
                    h(
                      ChartSeries,
                      {
                        key: sd.seriesKey,
                        data: sd.series.data,
                        name: sd.series.name,
                        type: 'line',
                        opacity: isLegendIndexHidden(sd.seriesIndex)
                          ? 0
                          : getChartElementOpacity(sd.seriesIndex, activeIndex.value, {
                              activeOpacity: props.activeOpacity,
                              inactiveOpacity: props.inactiveOpacity
                            }),
                        'pointer-events': isLegendIndexHidden(sd.seriesIndex) ? 'none' : undefined,
                        'data-series-key': sd.seriesKey,
                        class: classNames(
                          sd.series.className,
                          (props.hoverable || props.selectable) && 'cursor-pointer'
                        ),
                        onMouseenter: (e: MouseEvent) => handleSeriesHoverEnter(sd.seriesIndex, e),
                        onMouseleave: handleSeriesHoverLeave,
                        onClick: () => handleSeriesSelect(sd.seriesIndex)
                      },
                      {
                        default: () => [
                          // Area fill path
                          sd.showArea && sd.areaPath
                            ? h('path', {
                                d: sd.areaPath,
                                fill: `url(#${gradientPrefix}-${sd.seriesKey})`,
                                stroke: 'none',
                                class:
                                  'transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]',
                                'data-area-series': sd.seriesIndex,
                                'data-series-key': sd.seriesKey
                              })
                            : null,
                          // Line path
                          h('path', {
                            d: sd.linePath,
                            fill: 'none',
                            stroke: props.strokeGradient
                              ? `url(#${gradientPrefix}-stroke-${sd.seriesKey})`
                              : sd.color,
                            'stroke-width': sd.strokeWidth,
                            'stroke-dasharray': sd.strokeDasharray,
                            'stroke-dashoffset':
                              props.animated && !sd.strokeDasharray ? '1' : undefined,
                            'stroke-linecap': 'round',
                            'stroke-linejoin': 'round',
                            pathLength: props.animated && !sd.strokeDasharray ? 1 : undefined,
                            class: classNames(
                              props.animated && !sd.strokeDasharray
                                ? undefined
                                : 'transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]',
                              props.animated && !sd.strokeDasharray && LINE_DRAW_CLASS
                            ),
                            'data-line-series': sd.seriesIndex,
                            'data-series-key': sd.seriesKey
                          }),
                          // Data points
                          sd.showPoints
                            ? sd.points.map((point) => {
                                const isHovered =
                                  hoveredPointInfo.value?.seriesIndex === sd.seriesIndex &&
                                  hoveredPointInfo.value?.pointIndex === point.pointIndex
                                const hoverSize = sd.pointSize + 2
                                const datum =
                                  resolvedSeries.value[sd.seriesIndex]?.data?.[point.pointIndex]
                                const pointInteractive =
                                  !isLegendIndexHidden(sd.seriesIndex) &&
                                  (props.hoverable || props.selectable || pointClickable)
                                return h('circle', {
                                  key: `point-${sd.seriesKey}-${point.pointIndex}`,
                                  cx: point.x,
                                  cy: point.y,
                                  r: isHovered ? hoverSize : sd.pointSize,
                                  fill: sd.pointHollow
                                    ? CHART_SURFACE_FILL
                                    : props.pointGradient
                                      ? `url(#${gradientPrefix}-point-${sd.seriesKey})`
                                      : sd.pointColor,
                                  stroke: sd.pointHollow ? sd.pointColor : 'none',
                                  'stroke-width': sd.pointHollow ? 2 : 0,
                                  class: classNames(
                                    props.animated ? linePointTransitionClasses : undefined,
                                    pointInteractive && 'cursor-pointer'
                                  ),
                                  ...styleProp(
                                    isHovered ? chartHoverShadowStyle(sd.color) : undefined
                                  ),
                                  role: pointInteractive ? 'button' : undefined,
                                  'aria-hidden': pointInteractive ? undefined : true,
                                  'aria-label': pointInteractive
                                    ? (datum?.label ??
                                      formatChartTemplate(labels.value.pointAriaLabel, {
                                        index: point.pointIndex + 1,
                                        x: String(datum?.x ?? ''),
                                        y: String(datum?.y ?? '')
                                      }))
                                    : undefined,
                                  tabindex: pointInteractive
                                    ? chartPointTabIndex(
                                        sd.seriesIndex,
                                        point.pointIndex,
                                        hoveredPointInfo.value,
                                        flatPoints.value
                                      )
                                    : undefined,
                                  'data-point-index': point.pointIndex,
                                  'data-series-key': sd.seriesKey,
                                  'aria-describedby':
                                    tooltipOpen &&
                                    tooltipSameDocument.value &&
                                    keyboardPoint.value?.seriesIndex === sd.seriesIndex &&
                                    keyboardPoint.value.pointIndex === point.pointIndex &&
                                    hoveredPointInfo.value?.seriesIndex === sd.seriesIndex &&
                                    hoveredPointInfo.value.pointIndex === point.pointIndex
                                      ? tooltipId
                                      : undefined,
                                  onMouseenter: trackPointHover
                                    ? (e: MouseEvent) =>
                                        handlePointMouseEnter(sd.seriesIndex, point.pointIndex, e)
                                    : undefined,
                                  onMousemove: trackPointHover ? handlePointMouseMove : undefined,
                                  onMouseleave: trackPointHover ? handlePointMouseLeave : undefined,
                                  onClick: (e: MouseEvent) => {
                                    e.stopPropagation()
                                    handlePointClick(sd.seriesIndex, point.pointIndex)
                                  },
                                  onFocus:
                                    trackPointHover && !isLegendIndexHidden(sd.seriesIndex)
                                      ? (e: FocusEvent) => {
                                          if (e.currentTarget instanceof SVGElement) {
                                            keyboardPoint.value = e.currentTarget.matches(
                                              ':focus-visible'
                                            )
                                              ? {
                                                  seriesIndex: sd.seriesIndex,
                                                  pointIndex: point.pointIndex
                                                }
                                              : null
                                            showPointTooltipFromElement(
                                              e.currentTarget,
                                              sd.seriesIndex,
                                              point.pointIndex
                                            )
                                          }
                                        }
                                      : undefined,
                                  onBlur:
                                    trackPointHover && !isLegendIndexHidden(sd.seriesIndex)
                                      ? (e: MouseEvent) => {
                                          keyboardPoint.value = null
                                          handlePointMouseLeave(e)
                                        }
                                      : undefined,
                                  onKeydown: pointInteractive
                                    ? (e: KeyboardEvent) =>
                                        handlePointKeydown(e, sd.seriesIndex, point.pointIndex)
                                    : undefined
                                })
                              })
                            : null
                        ]
                      }
                    )
                  )
                ]
              )
            ].filter(Boolean)
        }
      )

      const tooltip = props.showTooltip
        ? h(ChartTooltip, {
            id: tooltipId,
            content: tooltipContent.value,
            open: tooltipOpen,
            x: tooltipPosition.value.x,
            y: tooltipPosition.value.y
          })
        : null

      return h(
        'div',
        {
          ref: rootRef,
          ...attrs,
          class: getCartesianChartShellClasses({
            showLegend: props.showLegend,
            legendPosition: props.legendPosition,
            responsive: props.responsive,
            className: classNames(coerceClassValue(attrs.class), props.className)
          })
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
            ? renderAxisBind({
                exportText: labels.value.exportText,
                ticks: props.bind.time,
                reference:
                  props.bind.reference &&
                  chartReferenceInDomain(
                    props.bind.reference,
                    props.bind.domain ?? { min: 0, max: 100 }
                  )
                    ? props.bind.reference
                    : null,
                brush: props.bind.brush
                  ? {
                      start: brushDomain(props.bind.domain ?? { min: 0, max: 1 }, props.bind.brush)
                        .min,
                      end: brushDomain(props.bind.domain ?? { min: 0, max: 1 }, props.bind.brush)
                        .max
                    }
                  : null,
                secondAxis: props.bind.secondAxis,
                tooltip: props.bind.tooltip,
                tooltipTotal: props.bind.tooltipTotal,
                exportSvg: props.bind.exportSvg
              })
            : null,
          tooltip
        ]
      )
    }
  }
})

export default LineChart
