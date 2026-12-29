import React, { useId, useMemo, useCallback, useRef, useState } from 'react'
import {
  classNames,
  chartTooltipLines,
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
  downloadChartSvg,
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
  type ChartLegendItem,
  type ChartPadding,
  type ChartScale,
  type LineChartDatum,
  type LineChartProps as CoreLineChartProps,
  type LineChartSeries
} from '@expcat/tigercat-core'
import { ChartAxis } from './ChartAxis'
import { ChartCanvas } from './ChartCanvas'
import { ChartGrid } from './ChartGrid'
import { ChartLegend } from './ChartLegend'
import { ChartSeries } from './ChartSeries'
import { ChartTooltip } from './ChartTooltip'
import { useCartesianSeriesPoints } from '../hooks/useCartesianSeriesPoints'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { AxisBind } from './w9-chart-bind'

export interface LineChartProps
  extends CoreLineChartProps, Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreLineChartProps> {
  data?: LineChartDatum[]
  series?: LineChartSeries[]
  padding?: ChartPadding
  xScale?: ChartScale
  yScale?: ChartScale
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onSeriesClick?: (seriesIndex: number, series: LineChartSeries) => void
  onSeriesHover?: (seriesIndex: number | null, series: LineChartSeries | null) => void
  onPointClick?: (seriesIndex: number, pointIndex: number, datum: LineChartDatum) => void
  onPointHover?: (
    seriesIndex: number | null,
    pointIndex: number | null,
    datum: LineChartDatum | null
  ) => void
  bind?: {
    time?: (number | Date)[]
    reference?: { axis?: 'y' | 'y2'; value: number; end?: number }
    domain?: { min: number; max: number }
    brush?: { min: number; max: number }
    secondAxis?: boolean
    tooltip?: { name: string; value: number }[]
    tooltipTotal?: number
    exportSvg?: SVGSVGElement | null
  }
}

export const LineChart: React.FC<LineChartProps> = ({
  width = 320,
  height = 200,
  padding = DEFAULT_CHART_PADDING,
  responsive = true,
  data,
  series,
  xScale: xScaleProp,
  yScale: yScaleProp,
  lineColor = 'var(--tiger-primary)',
  strokeWidth = 2,
  curve = 'linear',
  showPoints = true,
  pointSize = 4,
  pointColor,
  showGrid = true,
  showAxis = true,
  showXAxis = true,
  showYAxis = true,
  includeZero = false,
  xAxisLabel,
  yAxisLabel,
  xTicks = 5,
  yTicks = 5,
  xTickValues,
  yTickValues,
  xTickFormat,
  yTickFormat,
  gridLineStyle = 'solid',
  gridStrokeWidth = 1,
  colors,
  hoverable = false,
  hoveredIndex: hoveredIndexProp,
  activeOpacity = 1,
  inactiveOpacity = 0.25,
  selectable = false,
  selectedIndex: selectedIndexProp,
  showLegend = false,
  legendPosition = 'bottom',
  legendMarkerSize = 10,
  legendGap = 8,
  showTooltip = true,
  showArea = false,
  areaOpacity = 0.15,
  pointHollow = false,
  animated = false,
  strokeGradient = false,
  pointGradient = false,
  tooltipFormatter,
  legendFormatter,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  bind,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onSeriesClick,
  onSeriesHover,
  onPointClick,
  onPointHover,
  ...rest
}) => {
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getChartLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )

  // Unique gradient prefix for area fills
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('line', gradientId),
    [gradientId]
  )
  const tooltipId = `${gradientPrefix}-tooltip`
  const rootRef = useRef<HTMLDivElement>(null)
  const [keyboardPoint, setKeyboardPoint] = useState<{
    seriesIndex: number
    pointIndex: number
  } | null>(null)

  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )

  const resolvedSeries = useMemo<LineChartSeries[]>(
    () =>
      resolveSeriesData<LineChartDatum, LineChartSeries>(series, data, {
        // Single-series colors (`lineColor`/`pointColor`) seed the synthesized
        // series so they take effect when only `data` is provided.
        color: lineColor,
        pointColor
      } as Partial<Omit<LineChartSeries, 'data'>>),
    [series, data, lineColor, pointColor]
  )

  // Use shared interaction hook for series-level interaction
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
    hoverable,
    showTooltip,
    hoveredIndexProp,
    selectable,
    selectedIndexProp,
    activeOpacity,
    inactiveOpacity,
    legendPosition,
    getData: (index: number) => resolvedSeries[index],
    onHoveredIndexChange: (index) => {
      onHoveredIndexChange?.(index)
      onSeriesHover?.(index, index !== null ? resolvedSeries[index] : null)
    },
    onSelectedIndexChange,
    onClick: (index, series) => {
      if (series) onSeriesClick?.(index, series)
    }
  })

  const allData = useMemo(() => resolvedSeries.flatMap((s) => s.data), [resolvedSeries])
  const xValues = useMemo(() => allData.map((d) => d.x), [allData])
  const yValues = useMemo(() => allData.map((d) => d.y), [allData])
  const { xScale: resolvedXScale, yScale: resolvedYScale } = useMemo(
    () =>
      resolveCartesianSeriesScales({
        xValues,
        yValues,
        innerWidth: innerRect.width,
        innerHeight: innerRect.height,
        xScale: xScaleProp,
        yScale: yScaleProp,
        includeZero: Boolean(includeZero || resolvedSeries.some((s) => s.showArea ?? showArea))
      }),
    [
      xValues,
      yValues,
      innerRect.width,
      innerRect.height,
      xScaleProp,
      yScaleProp,
      includeZero,
      showArea,
      resolvedSeries
    ]
  )

  const shouldShowXAxis = showAxis && showXAxis
  const shouldShowYAxis = showAxis && showYAxis

  const palette = useMemo(() => resolveChartPalette(colors), [colors])
  const seriesKeys = useMemo(
    () => buildChartSeriesKeys(resolvedSeries, { prefix: 'line-' }),
    [resolvedSeries]
  )

  const seriesData = useMemo(() => {
    const laidOut = layoutLineSeries(resolvedSeries, resolvedXScale, resolvedYScale, {
      curve: curve as ChartCurveType,
      palette,
      activeIndex: null,
      showArea,
      areaOpacity,
      strokeWidth,
      showPoints,
      pointSize,
      pointColor,
      pointHollow,
      activeOpacity,
      inactiveOpacity
    })
    return laidOut.map((item, seriesIndex) => ({
      ...item,
      seriesKey: seriesKeys[seriesIndex]
    }))
  }, [
    resolvedSeries,
    seriesKeys,
    palette,
    resolvedXScale,
    resolvedYScale,
    curve,
    activeOpacity,
    inactiveOpacity,
    strokeWidth,
    showPoints,
    pointSize,
    pointColor,
    showArea,
    areaOpacity,
    pointHollow
  ])

  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems<LineChartSeries>({
        data: resolvedSeries,
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        getLabel: (s, i) =>
          legendFormatter
            ? legendFormatter(s, i)
            : (s.name ?? defaultChartSeriesName(i, labels.seriesName)),
        getColor: (s, i) => s.color ?? palette[i % palette.length],
        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [
      resolvedSeries,
      legendFormatter,
      palette,
      activeIndex,
      resolvedSelectedIndex,
      labels.seriesName,
      isLegendIndexHidden
    ]
  )

  const handlePointClick = useCallback(
    (seriesIndex: number, pointIndex: number) => {
      if (isLegendIndexHidden(seriesIndex)) return
      onPointClick?.(seriesIndex, pointIndex, resolvedSeries[seriesIndex]?.data[pointIndex])
    },
    [onPointClick, resolvedSeries, isLegendIndexHidden]
  )

  const pointClickable = Boolean(onPointClick)
  const trackPointHover = showTooltip || hoverable
  const flatPoints = useMemo(
    () => flattenChartPoints(seriesData.filter((sd) => !isLegendIndexHidden(sd.seriesIndex))),
    [seriesData, isLegendIndexHidden]
  )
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
    showTooltip,
    hoverable,
    innerRect,
    getSeriesPoints: () => seriesData,
    isSeriesHidden: isLegendIndexHidden,
    getDatum: (seriesIndex, pointIndex) => resolvedSeries[seriesIndex]?.data[pointIndex],
    getSeriesKeys: () => seriesKeys,
    getFlatPoints: () => flatPoints,
    onPointHover,
    onPointActivate: handlePointClick
  })

  const tooltipContent = useMemo(
    () =>
      resolveMultiSeriesTooltipContent(
        hoveredPointInfo,
        resolvedSeries,
        tooltipFormatter,
        (datum, seriesIndex, pointIndex, s) =>
          defaultSeriesXYTooltipFormatter(datum, seriesIndex, pointIndex, s, labels.seriesName)
      ),
    [hoveredPointInfo, resolvedSeries, tooltipFormatter, labels.seriesName]
  )
  const tooltipOpen =
    showTooltip && hoveredPointInfo !== null && chartTooltipLines(tooltipContent).length > 0
  const ownerDocument = rootRef.current?.ownerDocument ?? null
  const tooltipSameDocument =
    ownerDocument !== null && resolveTopOverlayDocument(ownerDocument) === ownerDocument

  const chart = (
    <ChartCanvas
      width={width}
      height={height}
      padding={padding}
      responsive={responsive}
      title={title}
      desc={desc}
      aria-label={rest['aria-label'] || (title ? undefined : labels.lineChartAriaLabel)}
      onResolvedSizeChange={onResolvedSizeChange}>
      {(seriesData.some((sd) => sd.showArea) || strokeGradient || pointGradient) && (
        <defs>
          {seriesData
            .filter((sd) => sd.showArea)
            .map((sd) => (
              <linearGradient
                key={`area-grad-${sd.seriesKey}`}
                id={`${gradientPrefix}-${sd.seriesKey}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1">
                <stop offset="0%" stopColor={sd.color} stopOpacity={sd.areaOpacity} />
                <stop offset="100%" stopColor={sd.color} stopOpacity={0.02} />
              </linearGradient>
            ))}
          {pointGradient &&
            seriesData.map((sd) => (
              <radialGradient
                key={`point-grad-${sd.seriesKey}`}
                id={`${gradientPrefix}-point-${sd.seriesKey}`}
                cx="0.5"
                cy="0.5"
                r="0.5">
                <stop offset="0%" stopColor={`color-mix(in oklab, ${sd.color} 100%, white 30%)`} />
                <stop offset="70%" stopColor={sd.color} />
                <stop
                  offset="100%"
                  stopColor={`color-mix(in oklab, ${sd.color} 100%, black 12%)`}
                />
              </radialGradient>
            ))}
          {strokeGradient &&
            seriesData.map((sd) => (
              <linearGradient
                key={`stroke-grad-${sd.seriesKey}`}
                id={`${gradientPrefix}-stroke-${sd.seriesKey}`}
                x1="0"
                y1="0"
                x2="1"
                y2="0">
                <stop offset="0%" stopColor={`color-mix(in oklab, ${sd.color} 100%, white 12%)`} />
                <stop offset="50%" stopColor={sd.color} />
                <stop offset="100%" stopColor={`color-mix(in oklab, ${sd.color} 100%, black 8%)`} />
              </linearGradient>
            ))}
        </defs>
      )}
      {showGrid && (
        <ChartGrid
          xScale={resolvedXScale}
          yScale={resolvedYScale}
          show="both"
          xTicks={xTicks}
          yTicks={yTicks}
          xTickValues={xTickValues}
          yTickValues={yTickValues}
          lineStyle={gridLineStyle}
          strokeWidth={gridStrokeWidth}
        />
      )}
      {shouldShowXAxis && (
        <ChartAxis
          scale={resolvedXScale}
          orientation="bottom"
          y={innerRect.height}
          ticks={xTicks}
          tickValues={xTickValues}
          tickFormat={xTickFormat}
          label={xAxisLabel}
        />
      )}
      {shouldShowYAxis && (
        <ChartAxis
          scale={resolvedYScale}
          orientation="left"
          ticks={yTicks}
          tickValues={yTickValues}
          tickFormat={yTickFormat}
          label={yAxisLabel}
        />
      )}
      {/* Plot group owns nearest-point hover; the transparent rect is a
          background layer under fills/lines/points so their pointer and click
          events reach their real targets and bubble up here. */}
      <g
        onMouseMove={trackPointHover ? handlePlotMouseMove : undefined}
        onMouseLeave={trackPointHover ? handlePointMouseLeave : undefined}>
        {trackPointHover ? (
          <rect
            width={innerRect.width}
            height={innerRect.height}
            fill="transparent"
            data-plot-hit=""
          />
        ) : null}
        {seriesData.map((sd) => {
          const canAnimateStroke = animated && !sd.strokeDasharray
          return (
            <ChartSeries
              key={sd.seriesKey}
              data={sd.series.data}
              name={sd.series.name}
              type="line"
              opacity={
                isLegendIndexHidden(sd.seriesIndex)
                  ? 0
                  : getChartElementOpacity(sd.seriesIndex, activeIndex, {
                      activeOpacity,
                      inactiveOpacity
                    })
              }
              pointerEvents={isLegendIndexHidden(sd.seriesIndex) ? 'none' : undefined}
              data-series-key={sd.seriesKey}
              className={classNames(
                sd.series.className,
                (hoverable || selectable) && 'cursor-pointer'
              )}
              onMouseEnter={(e: React.MouseEvent) => handleSeriesHoverEnter(sd.seriesIndex, e)}
              onMouseLeave={handleSeriesHoverLeave}
              onClick={() => handleSeriesSelect(sd.seriesIndex)}>
              {sd.showArea && sd.areaPath && (
                <path
                  d={sd.areaPath}
                  fill={`url(#${gradientPrefix}-${sd.seriesKey})`}
                  stroke="none"
                  className="transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]"
                  data-area-series={sd.seriesIndex}
                  data-series-key={sd.seriesKey}
                />
              )}
              <path
                d={sd.linePath}
                fill="none"
                stroke={
                  strokeGradient ? `url(#${gradientPrefix}-stroke-${sd.seriesKey})` : sd.color
                }
                strokeWidth={sd.strokeWidth}
                strokeDasharray={sd.strokeDasharray}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={canAnimateStroke ? 1 : undefined}
                strokeDashoffset={canAnimateStroke ? '1' : undefined}
                className={classNames(
                  animated && !sd.strokeDasharray
                    ? undefined
                    : 'transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]',
                  canAnimateStroke && LINE_DRAW_CLASS
                )}
                data-line-series={sd.seriesIndex}
                data-series-key={sd.seriesKey}
              />
              {sd.showPoints &&
                sd.points.map((point) => {
                  const isHovered =
                    hoveredPointInfo?.seriesIndex === sd.seriesIndex &&
                    hoveredPointInfo?.pointIndex === point.pointIndex
                  const hoverSize = sd.pointSize + 2
                  const datum = point.datum
                  const pointInteractive =
                    !isLegendIndexHidden(sd.seriesIndex) &&
                    (hoverable || selectable || pointClickable)
                  return (
                    <circle
                      key={`point-${sd.seriesKey}-${point.pointIndex}`}
                      cx={point.x}
                      cy={point.y}
                      r={isHovered ? hoverSize : sd.pointSize}
                      fill={
                        sd.pointHollow
                          ? CHART_SURFACE_FILL
                          : pointGradient
                            ? `url(#${gradientPrefix}-point-${sd.seriesKey})`
                            : sd.pointColor
                      }
                      stroke={sd.pointHollow ? sd.pointColor : 'none'}
                      strokeWidth={sd.pointHollow ? 2 : 0}
                      className={classNames(
                        animated ? linePointTransitionClasses : undefined,
                        pointInteractive && 'cursor-pointer'
                      )}
                      style={isHovered ? chartHoverShadowStyle(sd.color) : undefined}
                      role={pointInteractive ? 'button' : undefined}
                      aria-hidden={pointInteractive ? undefined : true}
                      aria-label={
                        pointInteractive
                          ? (datum?.label ??
                            formatChartTemplate(labels.pointAriaLabel, {
                              index: point.pointIndex + 1,
                              x: String(datum?.x ?? ''),
                              y: String(datum?.y ?? '')
                            }))
                          : undefined
                      }
                      tabIndex={
                        pointInteractive
                          ? chartPointTabIndex(
                              sd.seriesIndex,
                              point.pointIndex,
                              hoveredPointInfo,
                              flatPoints
                            )
                          : undefined
                      }
                      data-point-index={point.pointIndex}
                      data-series-key={sd.seriesKey}
                      aria-describedby={
                        tooltipOpen &&
                        tooltipSameDocument &&
                        keyboardPoint?.seriesIndex === sd.seriesIndex &&
                        keyboardPoint.pointIndex === point.pointIndex &&
                        hoveredPointInfo.seriesIndex === sd.seriesIndex &&
                        hoveredPointInfo.pointIndex === point.pointIndex
                          ? tooltipId
                          : undefined
                      }
                      onMouseEnter={
                        trackPointHover
                          ? (e) => handlePointMouseEnter(sd.seriesIndex, point.pointIndex, e)
                          : undefined
                      }
                      onMouseMove={trackPointHover ? handlePointMouseMove : undefined}
                      onMouseLeave={trackPointHover ? handlePointMouseLeave : undefined}
                      onClick={(e) => {
                        e.stopPropagation()
                        handlePointClick(sd.seriesIndex, point.pointIndex)
                      }}
                      onFocus={
                        trackPointHover
                          ? (e) => {
                              if (e.currentTarget.matches(':focus-visible')) {
                                setKeyboardPoint({
                                  seriesIndex: sd.seriesIndex,
                                  pointIndex: point.pointIndex
                                })
                              } else {
                                setKeyboardPoint(null)
                              }
                              showPointTooltipFromElement(
                                e.currentTarget,
                                sd.seriesIndex,
                                point.pointIndex
                              )
                            }
                          : undefined
                      }
                      onBlur={
                        trackPointHover
                          ? (e) => {
                              setKeyboardPoint(null)
                              handlePointMouseLeave(e)
                            }
                          : undefined
                      }
                      onKeyDown={
                        pointInteractive
                          ? (e) => handlePointKeydown(e, sd.seriesIndex, point.pointIndex)
                          : undefined
                      }
                    />
                  )
                })}
            </ChartSeries>
          )
        })}
      </g>
    </ChartCanvas>
  )

  const tooltip = showTooltip && (
    <ChartTooltip
      id={tooltipId}
      content={tooltipContent}
      open={tooltipOpen}
      x={tooltipPosition.x}
      y={tooltipPosition.y}
    />
  )

  return (
    <div
      ref={rootRef}
      {...rest}
      className={getCartesianChartShellClasses({
        showLegend,
        legendPosition,
        responsive,
        className
      })}>
      {chart}
      {showLegend ? (
        <ChartLegend
          items={legendItems}
          orientation={chartLegendOrientationFromPosition(legendPosition)}
          markerSize={legendMarkerSize}
          gap={legendGap}
          interactive={hoverable || selectable}
          ariaLabel={labels.legendAriaLabel}
          onItemClick={handleLegendClick}
          onItemHover={handleLegendHover}
          onItemLeave={handleLegendLeave}
        />
      ) : null}
      {bind ? (
        <AxisBind
          exportText={labels.exportText}
          ticks={bind.time}
          reference={
            bind.reference &&
            chartReferenceInDomain(bind.reference, bind.domain ?? { min: 0, max: 100 })
              ? bind.reference
              : null
          }
          brush={
            bind.brush
              ? {
                  start: brushDomain(bind.domain ?? { min: 0, max: 1 }, bind.brush).min,
                  end: brushDomain(bind.domain ?? { min: 0, max: 1 }, bind.brush).max
                }
              : null
          }
          secondAxis={bind.secondAxis}
          tooltip={bind.tooltip}
          tooltipTotal={bind.tooltipTotal}
          onExport={
            bind.exportSvg
              ? () => downloadChartSvg(bind.exportSvg as SVGSVGElement, 'chart.svg')
              : undefined
          }
        />
      ) : null}
      {tooltip}
    </div>
  )
}

export default LineChart
