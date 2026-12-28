import React, { useId, useMemo, useCallback, useRef, useState } from 'react'
import {
  classNames,
  chartTooltipLines,
  getStableChartGradientPrefix,
  resolveTopOverlayDocument,
  linePointTransitionClasses,
  stackSeriesData,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  DEFAULT_CHART_PADDING,
  buildChartSeriesKeys,
  resolveMultiSeriesTooltipContent,
  resolveSeriesData,
  defaultSeriesXYTooltipFormatter,
  defaultChartSeriesName,
  layoutAreaSeries,
  getChartElementOpacity,
  getCartesianChartShellClasses,
  flattenChartPoints,
  chartPointTabIndex,
  resolveCartesianSeriesScales,
  CHART_SURFACE_FILL,
  AREA_DRAW_CLASS,
  chartHoverShadowStyle,
  getChartLabels,
  mergeTigerLocale,
  formatChartTemplate,
  type LineChartDatum,
  type AreaChartProps as CoreAreaChartProps,
  type AreaChartSeries,
  type ChartCurveType,
  type ChartLegendItem,
  type ChartPadding,
  type ChartScale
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

export interface AreaChartProps
  extends CoreAreaChartProps, Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreAreaChartProps> {
  data?: LineChartDatum[]
  series?: AreaChartSeries[]
  padding?: ChartPadding
  xScale?: ChartScale
  yScale?: ChartScale
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onSeriesClick?: (seriesIndex: number, series: AreaChartSeries) => void
  onSeriesHover?: (seriesIndex: number | null, series: AreaChartSeries | null) => void
  onPointClick?: (seriesIndex: number, pointIndex: number, datum: LineChartDatum) => void
  onPointHover?: (
    seriesIndex: number | null,
    pointIndex: number | null,
    datum: LineChartDatum | null
  ) => void
  gradient?: boolean
  animated?: boolean
  pointHollow?: boolean
  strokeGradient?: boolean
  pointGradient?: boolean
}

export const AreaChart: React.FC<AreaChartProps> = ({
  width = 320,
  height = 200,
  padding = DEFAULT_CHART_PADDING,
  responsive = true,
  data,
  series,
  xScale: xScaleProp,
  yScale: yScaleProp,
  areaColor = 'var(--tiger-primary)',
  strokeWidth = 2,
  fillOpacity = 0.2,
  curve = 'linear',
  showPoints = false,
  pointSize = 4,
  pointColor,
  stacked = false,
  showGrid = true,
  showAxis = true,
  showXAxis = true,
  showYAxis = true,
  includeZero = true,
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
  gradient = false,
  animated = false,
  pointHollow = false,
  strokeGradient = false,
  pointGradient = false,
  tooltipFormatter,
  legendFormatter,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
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
    () => getStableChartGradientPrefix('area', gradientId),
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

  const resolvedSeries = useMemo<AreaChartSeries[]>(
    () =>
      resolveSeriesData<LineChartDatum, AreaChartSeries>(series, data, {
        // Single-series colors (`areaColor`/`pointColor`) seed the synthesized
        // series so they take effect when only `data` is provided.
        color: areaColor,
        pointColor
      } as Partial<Omit<AreaChartSeries, 'data'>>),
    [series, data, areaColor, pointColor]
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
  } = useChartInteraction<AreaChartSeries>({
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

  const stackedData = useMemo(
    () => (stacked ? stackSeriesData(resolvedSeries.map((s) => s.data)) : null),
    [stacked, resolvedSeries]
  )
  const allData = useMemo(() => resolvedSeries.flatMap((s) => s.data), [resolvedSeries])
  const xValues = useMemo(() => allData.map((d) => d.x), [allData])

  const yValues = useMemo(() => {
    if (stackedData) {
      return stackedData.flatMap((series) => series.flatMap((item) => [item.y0, item.y1]))
    }
    return allData.map((d) => d.y)
  }, [stackedData, allData])

  const { xScale: resolvedXScale, yScale: resolvedYScale } = useMemo(
    () =>
      resolveCartesianSeriesScales({
        xValues,
        yValues,
        innerWidth: innerRect.width,
        innerHeight: innerRect.height,
        xScale: xScaleProp,
        yScale: yScaleProp,
        includeZero: Boolean(includeZero || stacked)
      }),
    [
      xValues,
      yValues,
      innerRect.width,
      innerRect.height,
      xScaleProp,
      yScaleProp,
      includeZero,
      stacked
    ]
  )

  const shouldShowXAxis = showAxis && showXAxis
  const shouldShowYAxis = showAxis && showYAxis

  const palette = useMemo(() => resolveChartPalette(colors), [colors])
  const seriesKeys = useMemo(
    () => buildChartSeriesKeys(resolvedSeries, { prefix: 'area-' }),
    [resolvedSeries]
  )

  const seriesData = useMemo(() => {
    const laidOut = layoutAreaSeries(resolvedSeries, resolvedXScale, resolvedYScale, {
      curve: curve as ChartCurveType,
      palette,
      activeIndex: null,
      showArea: true,
      areaOpacity: fillOpacity,
      strokeWidth,
      showPoints,
      pointSize,
      pointColor,
      pointHollow,
      activeOpacity,
      inactiveOpacity,
      stacked,
      fillOpacity,
      stackedData: stackedData ?? undefined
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
    stacked,
    stackedData,
    activeOpacity,
    inactiveOpacity,
    fillOpacity,
    strokeWidth,
    showPoints,
    pointSize,
    pointColor,
    pointHollow
  ])

  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems<AreaChartSeries>({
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

  // Reverse for proper stacking visual
  const reversedSeriesData = useMemo(() => [...seriesData].reverse(), [seriesData])

  const chart = (
    <ChartCanvas
      width={width}
      height={height}
      padding={padding}
      responsive={responsive}
      title={title}
      desc={desc}
      aria-label={rest['aria-label'] || (title ? undefined : labels.areaChartAriaLabel)}
      onResolvedSizeChange={onResolvedSizeChange}>
      {(gradient || strokeGradient || pointGradient) && (
        <defs>
          {gradient &&
            reversedSeriesData.map((sd) => (
              <linearGradient
                key={`area-grad-${sd.seriesKey}`}
                id={`${gradientPrefix}-${sd.seriesKey}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1">
                <stop offset="0%" stopColor={sd.fillColor} stopOpacity={sd.fillOpacity} />
                <stop offset="100%" stopColor={sd.fillColor} stopOpacity={0.02} />
              </linearGradient>
            ))}
          {pointGradient &&
            reversedSeriesData.map((sd) => (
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
            reversedSeriesData.map((sd) => (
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
        {reversedSeriesData.map((sd) => {
          const canAnimateStroke = animated && !sd.strokeDasharray
          return (
            <ChartSeries
              key={sd.seriesKey}
              data={sd.series.data}
              name={sd.series.name}
              type="area"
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
                (hoverable || selectable) && 'cursor-pointer',
                'outline-none'
              )}
              onMouseEnter={(e: React.MouseEvent) => handleSeriesHoverEnter(sd.seriesIndex, e)}
              onMouseLeave={handleSeriesHoverLeave}
              onClick={() => handleSeriesSelect(sd.seriesIndex)}>
              <path
                d={sd.areaPath}
                fill={gradient ? `url(#${gradientPrefix}-${sd.seriesKey})` : sd.fillColor}
                fillOpacity={gradient ? 1 : sd.fillOpacity}
                stroke="none"
                className="transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]"
                data-area-series={sd.seriesIndex}
                data-series-key={sd.seriesKey}
              />
              <path
                d={sd.linePath}
                fill="none"
                stroke={
                  strokeGradient ? `url(#${gradientPrefix}-stroke-${sd.seriesKey})` : sd.color
                }
                strokeWidth={sd.strokeWidth}
                strokeDasharray={sd.strokeDasharray}
                strokeDashoffset={canAnimateStroke ? '1' : undefined}
                strokeLinecap="round"
                strokeLinejoin="round"
                pathLength={canAnimateStroke ? 1 : undefined}
                className={classNames(
                  canAnimateStroke
                    ? AREA_DRAW_CLASS
                    : 'transition-opacity motion-reduce:transition-none [transition-duration:var(--tiger-motion-duration-base)]'
                )}
              />
            </ChartSeries>
          )
        })}
        {/* Layer 2: data points on top of all areas (prevents coverage) */}
        {seriesData.map(
          (sd) =>
            sd.showPoints && (
              <g
                key={`points-${sd.seriesKey}`}
                opacity={
                  isLegendIndexHidden(sd.seriesIndex)
                    ? 0
                    : getChartElementOpacity(sd.seriesIndex, activeIndex, {
                        activeOpacity,
                        inactiveOpacity
                      })
                }
                pointerEvents={isLegendIndexHidden(sd.seriesIndex) ? 'none' : undefined}
                data-series-key={sd.seriesKey}>
                {sd.points.map((point) => {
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
              </g>
            )
        )}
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
      {tooltip}
    </div>
  )
}

export default AreaChart
