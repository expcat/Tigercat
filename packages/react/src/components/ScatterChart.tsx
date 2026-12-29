import React, { useId, useMemo, useState, useEffect } from 'react'
import {
  classNames,
  createLinearScale,
  getNumberExtent,
  getStableChartGradientPrefix,
  getScatterHoverShadow,
  chartSeriesColorStyle,
  scatterPointTransitionClasses,
  SCATTER_ENTRANCE_CLASS,
  layoutScatterPoints,
  getChartElementOpacity,
  getScatterPointPath,
  getCartesianChartShellClasses,
  chartMarkTabIndex,
  nextChartRovingIndex,
  isChartNavigationKey,
  CHART_SURFACE_FILL,
  SCATTER_ENTRANCE_STAGGER_MS,
  SCATTER_ENTRANCE_STAGGER_MAX_MS,
  formatChartTemplate,
  scatterPointDisplayLabel,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  DEFAULT_CHART_PADDING,
  resolveChartTooltipContent,
  mergeTigerLocale,
  getChartLabels,
  type ChartLegendItem,
  type ChartLegendPosition,
  type ChartPadding,
  type ChartScale,
  type ScatterChartDatum,
  type ScatterChartProps as CoreScatterChartProps,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { ChartAxis } from './ChartAxis'
import { ChartCanvas } from './ChartCanvas'
import { ChartGrid } from './ChartGrid'
import { ChartLegend } from './ChartLegend'
import { ChartSeries } from './ChartSeries'
import { ChartTooltip } from './ChartTooltip'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

export interface ScatterChartProps
  extends
    CoreScatterChartProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreScatterChartProps> {
  data: ScatterChartDatum[]
  padding?: ChartPadding
  xScale?: ChartScale
  yScale?: ChartScale
  // Interaction props
  hoverable?: boolean
  hoveredIndex?: number | null
  onHoveredIndexChange?: (index: number | null) => void
  activeOpacity?: number
  inactiveOpacity?: number
  selectable?: boolean
  selectedIndex?: number | null
  onSelectedIndexChange?: (index: number | null) => void
  onPointClick?: (index: number, datum: ScatterChartDatum) => void
  onPointHover?: (index: number | null, datum: ScatterChartDatum | null) => void
  // Legend props
  showLegend?: boolean
  legendPosition?: ChartLegendPosition
  legendMarkerSize?: number
  legendGap?: number
  legendFormatter?: (datum: ScatterChartDatum, index: number) => string
  // Tooltip props
  showTooltip?: boolean
  tooltipFormatter?: (datum: ScatterChartDatum, index: number) => string
  // Other
  colors?: string[]
  title?: string
  desc?: string
  locale?: Partial<TigerLocale>
  labels?: Partial<TigerLocaleChart>
}

interface ScatterGradientDef {
  id: string
  color: string
}

export const ScatterChart: React.FC<ScatterChartProps> = ({
  width = 320,
  height = 200,
  padding = DEFAULT_CHART_PADDING,
  responsive = true,
  data,
  xScale,
  yScale,
  pointSize = 6,
  pointColor = 'var(--tiger-primary)',
  pointOpacity,
  pointStyle = 'circle',
  gradient = false,
  animated = false,
  pointBorderWidth = 0,
  pointBorderColor = CHART_SURFACE_FILL,
  sizeScale = false,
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
  // Interaction
  hoverable = false,
  hoveredIndex: hoveredIndexProp,
  onHoveredIndexChange,
  activeOpacity = 1,
  inactiveOpacity = 0.25,
  selectable = false,
  selectedIndex: selectedIndexProp,
  onSelectedIndexChange,
  onPointClick,
  onPointHover,
  // Legend
  showLegend = false,
  legendPosition = 'bottom',
  legendMarkerSize = 10,
  legendGap = 8,
  legendFormatter,
  // Tooltip
  showTooltip = true,
  tooltipFormatter,
  // Other
  colors,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  ...rest
}) => {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
  const config = useTigerConfig()
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('scatter', gradientId),
    [gradientId]
  )
  const [mounted, setMounted] = useState(false)
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getChartLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )

  useEffect(() => {
    if (animated) setMounted(true)
  }, [animated])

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
  } = useChartInteraction<ScatterChartDatum>({
    hoverable,
    showTooltip,
    hoveredIndexProp,
    selectable,
    selectedIndexProp,
    activeOpacity,
    inactiveOpacity,
    legendPosition,
    getData: (index: number) => data[index],
    onHoveredIndexChange: (index) => {
      onHoveredIndexChange?.(index)
      onPointHover?.(index, index !== null ? data[index] : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => {
      if (datum !== undefined) onPointClick?.(index, datum)
    }
  })

  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const xValues = useMemo(() => data.map((item) => item.x), [data])
  const yValues = useMemo(() => data.map((item) => item.y), [data])

  const resolvedXScale = useMemo(() => {
    if (xScale) return xScale
    const extent = getNumberExtent(xValues, { includeZero })
    return createLinearScale(extent, [0, innerRect.width])
  }, [xScale, xValues, includeZero, innerRect.width])

  const resolvedYScale = useMemo(() => {
    if (yScale) return yScale
    const extent = getNumberExtent(yValues, { includeZero })
    return createLinearScale(extent, [innerRect.height, 0])
  }, [yScale, yValues, includeZero, innerRect.height])

  const palette = useMemo(() => resolveChartPalette(colors, pointColor), [colors, pointColor])

  const points = useMemo(
    () =>
      layoutScatterPoints(data, resolvedXScale, resolvedYScale, {
        pointSize,
        pointStyle,
        palette,
        activeIndex: null,
        hoveredIndex: null,
        gradient,
        gradientPrefix,
        sizeScale,
        pointOpacity,
        activeOpacity,
        inactiveOpacity
      }),
    [
      data,
      palette,
      activeOpacity,
      inactiveOpacity,
      resolvedXScale,
      resolvedYScale,
      pointSize,
      pointStyle,
      pointOpacity,
      gradient,
      gradientPrefix,
      sizeScale
    ]
  )

  const pointGradients = useMemo(() => {
    if (!gradient) return { defs: [], fills: new Map<number, string>() }
    const byKey = new Map<string, ScatterGradientDef>()
    const fills = new Map<number, string>()
    for (const point of points) {
      const key = JSON.stringify([
        'radial',
        '35%',
        '35%',
        '65%',
        'objectBoundingBox',
        'pad',
        [
          ['0%', CHART_SURFACE_FILL, 0.5],
          ['50%', point.color, 0.95],
          ['100%', point.color, 1]
        ]
      ])
      let def = byKey.get(key)
      if (!def) {
        def = { id: `${gradientPrefix}-g${byKey.size}`, color: point.color }
        byKey.set(key, def)
      }
      fills.set(point.index, `url(#${def.id})`)
    }
    return { defs: Array.from(byKey.values()), fills }
  }, [points, gradient, gradientPrefix])

  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems({
        data,
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        getLabel: (d, i) =>
          legendFormatter
            ? legendFormatter(d, i)
            : scatterPointDisplayLabel(d, i, labels.pointAriaLabel),
        getColor: (d, i) => d.color ?? palette[i % palette.length],

        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [
      data,
      legendFormatter,
      palette,
      activeIndex,
      resolvedSelectedIndex,
      labels.pointAriaLabel,
      isLegendIndexHidden
    ]
  )

  const tooltipContent = useMemo(
    () =>
      resolveChartTooltipContent(resolvedHoveredIndex, data, tooltipFormatter, (datum, index) =>
        formatChartTemplate(labels.pointAriaLabel, {
          index: index + 1,
          x: datum.x,
          y: datum.y
        })
      ),
    [resolvedHoveredIndex, data, tooltipFormatter, labels.pointAriaLabel]
  )

  const shouldShowXAxis = showAxis && showXAxis
  const shouldShowYAxis = showAxis && showYAxis
  const interactive = hoverable || selectable || Boolean(onPointClick)
  const visibleIndexes = new Set(
    points.filter((point) => !isLegendIndexHidden(point.index)).map((point) => point.index)
  )
  const rovingIndex = focusedIndex ?? activeIndex

  const chart = (
    <ChartCanvas
      width={width}
      height={height}
      padding={padding}
      responsive={responsive}
      title={title}
      desc={desc}
      aria-label={rest['aria-label'] || (title ? undefined : labels.scatterChartAriaLabel)}
      onResolvedSizeChange={onResolvedSizeChange}>
      {gradient && (
        <defs>
          {pointGradients.defs.map((def) => (
            <radialGradient key={def.id} id={def.id} cx="35%" cy="35%" r="65%">
              <stop offset="0%" stopColor={CHART_SURFACE_FILL} stopOpacity={0.5} />
              <stop offset="50%" stopColor={def.color} stopOpacity={0.95} />
              <stop offset="100%" stopColor={def.color} stopOpacity={1} />
            </radialGradient>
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
      <ChartSeries data={data} type="scatter">
        {points.map((point, visualIndex) => {
          const hidden = !visibleIndexes.has(point.index)
          const pointInteractive = !hidden && interactive
          const isHovered = point.index === resolvedHoveredIndex
          const r = isHovered ? point.r + 2 : point.r
          const d =
            isHovered && pointStyle !== 'circle' ? getScatterPointPath(pointStyle, r) : point.d
          const opacity =
            pointOpacity ??
            getChartElementOpacity(point.index, activeIndex, {
              activeOpacity,
              inactiveOpacity
            })
          const filterStyle = isHovered ? getScatterHoverShadow() : undefined
          const animDelay =
            animated && mounted && !hidden
              ? `${Math.min(visualIndex * SCATTER_ENTRANCE_STAGGER_MS, SCATTER_ENTRANCE_STAGGER_MAX_MS)}ms`
              : undefined
          const sharedProps = {
            fill: gradient ? pointGradients.fills.get(point.index) : point.fill,
            opacity: hidden ? 0 : opacity,
            pointerEvents: hidden ? ('none' as const) : undefined,
            stroke: pointBorderColor,
            strokeWidth: pointBorderWidth,
            className: classNames(
              animated ? scatterPointTransitionClasses : undefined,
              animDelay && SCATTER_ENTRANCE_CLASS,
              interactive && 'cursor-pointer'
            ),
            style: {
              ...chartSeriesColorStyle(point.color),
              ...(filterStyle ? { filter: filterStyle } : {}),
              ...(animDelay ? { animationDelay: animDelay } : {})
            } as React.CSSProperties,
            tabIndex:
              interactive && !hidden
                ? chartMarkTabIndex(point.index, rovingIndex, visibleIndexes)
                : undefined,
            role: pointInteractive ? ('button' as const) : undefined,
            'aria-hidden': pointInteractive ? undefined : true,
            'aria-label': pointInteractive
              ? (point.datum.label ??
                formatChartTemplate(labels.pointAriaLabel, {
                  index: point.index + 1,
                  x: point.datum.x,
                  y: point.datum.y
                }))
              : undefined,
            'data-point-index': point.index,
            onMouseEnter: (e: React.MouseEvent) => handleMouseEnter(point.index, e),
            onMouseMove: handleMouseMove,
            onMouseLeave: handleMouseLeave,
            onClick: () => handleClick(point.index),
            onKeyDown: (e: React.KeyboardEvent) => {
              if (hidden) return
              if (isChartNavigationKey(e.key)) {
                e.preventDefault()
                const next = nextChartRovingIndex(point.index, e.key, visibleIndexes)
                if (next === undefined) return
                setFocusedIndex(next)
                const node = (e.currentTarget as SVGElement).ownerSVGElement?.querySelector(
                  `[data-point-index="${next}"]`
                )
                if (isSVGElementOfAnyRealm(node)) node.focus()
                handleMouseEnter(next, e)
                return
              }
              handleKeyDown(e, point.index)
            }
          }

          if (pointStyle === 'circle') {
            return (
              <circle
                key={`point-${point.index}`}
                cx={point.cx}
                cy={point.cy}
                r={r}
                {...sharedProps}
              />
            )
          }

          return (
            <g key={`point-${point.index}`} transform={`translate(${point.cx},${point.cy})`}>
              <path d={d} {...sharedProps} />
            </g>
          )
        })}
      </ChartSeries>
    </ChartCanvas>
  )

  const tooltip = showTooltip && (
    <ChartTooltip
      content={tooltipContent}
      open={resolvedHoveredIndex !== null && tooltipContent !== ''}
      x={tooltipPosition.x}
      y={tooltipPosition.y}
    />
  )

  return (
    <div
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
          ariaLabel={labels.legendAriaLabel}
          interactive={hoverable || selectable}
          onItemClick={handleLegendClick}
          onItemHover={handleLegendHover}
          onItemLeave={handleLegendLeave}
        />
      ) : null}
      {tooltip}
    </div>
  )
}

export default ScatterChart
