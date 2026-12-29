import React, { useId, useMemo, useState } from 'react'
import {
  classNames,
  createBandScale,
  createLinearScale,
  getStableChartGradientPrefix,
  getBarValueLabelY,
  getNumberExtent,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  DEFAULT_CHART_PADDING,
  resolveChartTooltipContent,
  defaultXYTooltipFormatter,
  barValueLabelClasses,
  barValueLabelInsideClasses,
  barInteractiveClasses,
  BAR_ANIMATED_CLASS,
  layoutBarRects,
  getChartElementOpacity,
  layoutGroupedOrStackedBars,
  resolveBarCornerRadius,
  getCartesianChartShellClasses,
  chartMarkTabIndex,
  nextChartRovingIndex,
  isChartNavigationKey,
  getChartLabels,
  mergeTigerLocale,
  type BarChartDatum,
  type BarChartProps as CoreBarChartProps,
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
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { BarBind } from './w9-chart-bind'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

export interface BarChartProps
  extends CoreBarChartProps, Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreBarChartProps> {
  data: BarChartDatum[]
  padding?: ChartPadding
  xScale?: ChartScale
  yScale?: ChartScale
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onBarClick?: (index: number, datum: BarChartDatum) => void
  onBarHover?: (index: number | null, datum: BarChartDatum | null) => void
  bind?: {
    series?: { key: string; data: { x: string | number; y: number }[] }[]
    mode?: 'grouped' | 'stacked'
    line?: { y: number }[]
  }
}

interface BarGradientDef {
  id: string
  color: string
}

export const BarChart: React.FC<BarChartProps> = ({
  width = 320,
  height = 200,
  padding = DEFAULT_CHART_PADDING,
  responsive = true,
  data,
  xScale,
  yScale,
  barColor = 'var(--tiger-primary)',
  barRadius,
  barPaddingInner = 0.2,
  barPaddingOuter = 0.1,
  showGrid = true,
  showAxis = true,
  showXAxis = true,
  showYAxis = true,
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
  tooltipFormatter,
  legendFormatter,
  showValueLabels = false,
  valueLabelPosition = 'top',
  valueLabelFormatter,
  barMinHeight = 0,
  barMaxWidth,
  gradient = false,
  animated = false,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  bind,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onBarClick,
  onBarHover,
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
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('bar', gradientId),
    [gradientId]
  )
  const interactive = hoverable || selectable || Boolean(onBarClick)
  const corner = resolveBarCornerRadius(barRadius)
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)

  const {
    tooltipPosition,
    resolvedHoveredIndex,
    resolvedSelectedIndex,
    activeIndex,
    handleMouseEnter,
    handleMouseMove,
    handleMouseLeave,
    handleClick,
    handleKeyDown,
    handleLegendClick,
    handleLegendHover,
    handleLegendLeave,
    isLegendIndexHidden
  } = useChartInteraction<BarChartDatum>({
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
      onBarHover?.(index, index !== null ? data[index] : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => {
      if (datum !== undefined) onBarClick?.(index, datum)
    }
  })

  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const xDomain = useMemo(() => {
    const seen = new Set<string>()
    const domain: string[] = []
    for (const item of data) {
      const key = String(item.x)
      if (seen.has(key)) continue
      seen.add(key)
      domain.push(key)
    }
    return domain
  }, [data])
  const yValues = useMemo(
    () => data.map((item) => item.y).filter((value) => Number.isFinite(value)),
    [data]
  )

  const resolvedXScale = useMemo(() => {
    if (xScale) return xScale
    return createBandScale(xDomain, [0, innerRect.width], {
      paddingInner: barPaddingInner,
      paddingOuter: barPaddingOuter
    })
  }, [xScale, xDomain, innerRect.width, barPaddingInner, barPaddingOuter])

  const resolvedYScale = useMemo(() => {
    if (yScale) return yScale
    const extent = getNumberExtent(yValues, {
      includeZero: true,
      padding: showValueLabels && valueLabelPosition === 'top' ? 0.2 : 0
    })
    return createLinearScale(extent, [innerRect.height, 0])
  }, [yScale, yValues, innerRect.height, showValueLabels, valueLabelPosition])

  const palette = useMemo(() => resolveChartPalette(colors, barColor), [colors, barColor])

  const bindSeries = bind?.series
  const bindMode = bind?.mode
  const bindBars = useMemo(
    () => (bindSeries ? layoutGroupedOrStackedBars(bindSeries, bindMode ?? 'grouped') : undefined),
    [bindSeries, bindMode]
  )

  const bars = useMemo(
    () =>
      layoutBarRects(data, resolvedXScale, resolvedYScale, {
        barMaxWidth,
        barMinHeight,
        palette,
        activeIndex: null,
        activeOpacity,
        inactiveOpacity,
        innerWidth: innerRect.width
      }),
    [
      resolvedXScale,
      resolvedYScale,
      data,
      innerRect.width,
      palette,
      activeOpacity,
      inactiveOpacity,
      barMinHeight,
      barMaxWidth
    ]
  )

  const barGradients = useMemo(() => {
    if (!gradient) return { defs: [], fills: new Map<number, string>() }
    const byKey = new Map<string, BarGradientDef>()
    const fills = new Map<number, string>()
    for (const bar of bars) {
      const key = JSON.stringify([
        'linear',
        '0',
        '0',
        '0',
        '1',
        'objectBoundingBox',
        'pad',
        [
          ['0%', bar.color, 0.65],
          ['100%', bar.color, 1]
        ]
      ])
      let def = byKey.get(key)
      if (!def) {
        def = { id: `${gradientPrefix}-g${byKey.size}`, color: bar.color }
        byKey.set(key, def)
      }
      fills.set(bar.index, `url(#${def.id})`)
    }
    return { defs: Array.from(byKey.values()), fills }
  }, [bars, gradient, gradientPrefix])

  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems({
        data,
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        getLabel: (d, i) => (legendFormatter ? legendFormatter(d, i) : (d.label ?? String(d.x))),
        getColor: (d, i) => d.color ?? palette[i % palette.length],

        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [data, legendFormatter, palette, activeIndex, resolvedSelectedIndex, isLegendIndexHidden]
  )

  const tooltipContent = useMemo(
    () =>
      resolveChartTooltipContent(
        resolvedHoveredIndex,
        data,
        tooltipFormatter,
        defaultXYTooltipFormatter
      ),
    [resolvedHoveredIndex, data, tooltipFormatter]
  )

  const shouldShowXAxis = showAxis && showXAxis
  const shouldShowYAxis = showAxis && showYAxis
  const visibleIndexes = new Set(
    bars.filter((bar) => !isLegendIndexHidden(bar.index)).map((bar) => bar.index)
  )
  const rovingIndex = focusedIndex ?? activeIndex ?? resolvedHoveredIndex

  const handleBarKeyDown = (event: React.KeyboardEvent<SVGRectElement>, index: number) => {
    if (!visibleIndexes.has(index)) return
    if (isChartNavigationKey(event.key)) {
      event.preventDefault()
      const next = nextChartRovingIndex(index, event.key, visibleIndexes)
      if (next === undefined) return
      setFocusedIndex(next)
      const node = event.currentTarget.parentElement?.querySelector(`[data-bar-index="${next}"]`)
      if (isSVGElementOfAnyRealm(node)) node.focus()
      handleMouseEnter(next, event)
      return
    }
    handleKeyDown(event, index)
  }

  const chart = (
    <ChartCanvas
      width={width}
      height={height}
      padding={padding}
      responsive={responsive}
      title={title}
      desc={desc}
      aria-label={rest['aria-label'] || (title ? undefined : labels.barChartAriaLabel)}
      onResolvedSizeChange={onResolvedSizeChange}>
      {gradient && (
        <defs>
          {barGradients.defs.map((def) => (
            <linearGradient key={def.id} id={def.id} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={def.color} stopOpacity={0.65} />
              <stop offset="100%" stopColor={def.color} stopOpacity={1} />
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
      <ChartSeries data={data} type="bar">
        {bars.map((bar) => {
          const barInteractive = interactive && visibleIndexes.has(bar.index)
          return (
            <rect
              key={`bar-${bar.index}`}
              x={bar.x}
              y={bar.y}
              width={bar.width}
              height={bar.height}
              rx={corner.rx}
              ry={corner.ry}
              fill={gradient ? barGradients.fills.get(bar.index) : bar.color}
              opacity={
                isLegendIndexHidden(bar.index)
                  ? 0
                  : getChartElementOpacity(bar.index, activeIndex, {
                      activeOpacity,
                      inactiveOpacity
                    })
              }
              pointerEvents={isLegendIndexHidden(bar.index) ? 'none' : undefined}
              className={classNames(
                animated && BAR_ANIMATED_CLASS,
                interactive && barInteractiveClasses
              )}
              style={
                corner.style
                  ? ({
                      rx: 'var(--tiger-chart-bar-radius)',
                      ry: 'var(--tiger-chart-bar-radius)'
                    } as React.CSSProperties)
                  : undefined
              }
              tabIndex={
                interactive && visibleIndexes.has(bar.index)
                  ? chartMarkTabIndex(bar.index, rovingIndex, visibleIndexes)
                  : undefined
              }
              role={barInteractive ? 'button' : undefined}
              aria-hidden={barInteractive ? undefined : true}
              aria-label={
                barInteractive
                  ? (bar.datum.label ?? defaultXYTooltipFormatter(bar.datum, bar.index))
                  : undefined
              }
              data-bar-index={bar.index}
              onMouseEnter={(e) => handleMouseEnter(bar.index, e)}
              onMouseMove={handleMouseMove}
              onMouseLeave={handleMouseLeave}
              onClick={() => handleClick(bar.index)}
              onKeyDown={(e) => handleBarKeyDown(e, bar.index)}
            />
          )
        })}
      </ChartSeries>
      {showValueLabels &&
        bars.map((bar) => {
          const labelText = valueLabelFormatter
            ? valueLabelFormatter(bar.datum, bar.index)
            : String(bar.datum.y)
          const labelY = getBarValueLabelY(bar.y, bar.height, valueLabelPosition, 8, {
            negative: bar.negative
          })
          const isInside = valueLabelPosition === 'inside'
          return (
            <text
              key={`label-${bar.index}`}
              x={bar.x + bar.width / 2}
              y={labelY}
              textAnchor="middle"
              dominantBaseline={isInside ? 'central' : bar.negative ? 'hanging' : 'auto'}
              className={isInside ? barValueLabelInsideClasses : barValueLabelClasses}
              opacity={
                isLegendIndexHidden(bar.index)
                  ? 0
                  : getChartElementOpacity(bar.index, activeIndex, {
                      activeOpacity,
                      inactiveOpacity
                    })
              }
              aria-hidden={isLegendIndexHidden(bar.index) ? true : undefined}
              data-value-label="">
              {labelText}
            </text>
          )
        })}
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
          interactive={hoverable || selectable}
          ariaLabel={labels.legendAriaLabel}
          onItemClick={handleLegendClick}
          onItemHover={handleLegendHover}
          onItemLeave={handleLegendLeave}
        />
      ) : null}
      {bindBars ? <BarBind bars={bindBars} line={bind?.line} /> : null}
      {tooltip}
    </div>
  )
}

export default BarChart
