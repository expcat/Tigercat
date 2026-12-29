import React, { useCallback, useId, useMemo, useState } from 'react'
import {
  classNames,
  funnelLayerRatios,
  formatFunnelStageMetrics,
  layoutFunnel,
  getChartElementOpacity,
  getStableChartGradientPrefix,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  resolveChartTooltipContent,
  getCartesianChartShellClasses,
  chartMarkTabIndex,
  nextChartRovingIndex,
  isChartNavigationKey,
  getChartLabels,
  mergeTigerLocale,
  funnelStageDisplayLabel,
  resolveChartWritingDirection,
  readPageWritingDirection,
  funnelSegmentTransitionClasses,
  pieSliceLabelInsideClasses,
  DEFAULT_FUNNEL_HEIGHT,
  type ChartLegendItem,
  type ChartPadding,
  type FunnelChartDatum,
  type FunnelChartProps as CoreFunnelChartProps
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { ChartLegend } from './ChartLegend'
import { ChartTooltip } from './ChartTooltip'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

export interface FunnelChartProps
  extends
    CoreFunnelChartProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreFunnelChartProps> {
  data: FunnelChartDatum[]
  padding?: ChartPadding
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onSegmentClick?: (index: number, datum: FunnelChartDatum) => void
  onSegmentHover?: (index: number | null, datum: FunnelChartDatum | null) => void
}

export const FunnelChart: React.FC<FunnelChartProps> = ({
  width = 320,
  height = DEFAULT_FUNNEL_HEIGHT,
  padding = 24,
  responsive = true,
  data,
  orientation = 'vertical',
  gap = 2,
  pinch = false,
  colors,
  gradient = false,
  showLabels = true,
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
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onSegmentClick,
  onSegmentHover,
  ...rest
}) => {
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const direction = useMemo(
    () => resolveChartWritingDirection(config.direction, readPageWritingDirection()),
    [config.direction]
  )
  const labels = useMemo(
    () => getChartLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const interactive = hoverable || selectable || Boolean(onSegmentClick)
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
  } = useChartInteraction<FunnelChartDatum>({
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
      onSegmentHover?.(index, index !== null ? data[index] : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => {
      if (datum !== undefined) onSegmentClick?.(index, datum)
    }
  })

  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const palette = useMemo(() => resolveChartPalette(colors), [colors])
  const segments = useMemo(
    () =>
      layoutFunnel(data, {
        width: innerRect.width,
        height: innerRect.height,
        gap,
        pinch,
        colors: palette,
        orientation,
        direction
      }),
    [data, innerRect.width, innerRect.height, gap, pinch, palette, orientation, direction]
  )
  const ratios = useMemo(() => funnelLayerRatios(data.map((item) => item.value)), [data])
  const stageName = useCallback(
    (datum: FunnelChartDatum, index: number) =>
      funnelStageDisplayLabel(datum, index, labels.stageName),
    [labels.stageName]
  )
  const stageMetrics = useCallback(
    (datum: FunnelChartDatum, index: number) =>
      formatFunnelStageMetrics(stageName(datum, index), ratios[index], labels),
    [stageName, ratios, labels]
  )
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('funnel', gradientId),
    [gradientId]
  )
  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems({
        data: segments,
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        getIndex: (segment) => segment.index,
        getLabel: (segment) => stageName(data[segment.index], segment.index),
        getColor: (segment) => segment.color,

        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [segments, data, palette, activeIndex, resolvedSelectedIndex, stageName, isLegendIndexHidden]
  )
  const tooltipContent = useMemo(
    () =>
      resolveChartTooltipContent(
        resolvedHoveredIndex,
        data,
        tooltipFormatter,
        (datum, index) => stageMetrics(datum, index).description
      ),
    [resolvedHoveredIndex, data, tooltipFormatter, stageMetrics]
  )
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
  const visibleIndexes = new Set(
    segments
      .filter((segment) => !isLegendIndexHidden(segment.index))
      .map((segment) => segment.index)
  )
  const rovingIndex = focusedIndex ?? activeIndex ?? resolvedHoveredIndex

  const handleSegmentKeyDown = (event: React.KeyboardEvent<SVGPathElement>, index: number) => {
    if (isChartNavigationKey(event.key)) {
      event.preventDefault()
      const next = nextChartRovingIndex(index, event.key, visibleIndexes)
      if (next === undefined) return
      setFocusedIndex(next)
      const node = event.currentTarget.parentElement?.querySelector(
        `[data-funnel-segment][data-index="${next}"]`
      )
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
      aria-label={title ? undefined : labels.funnelChartAriaLabel}
      onResolvedSizeChange={onResolvedSizeChange}>
      {gradient && (
        <defs>
          {segments.map((seg) => (
            <linearGradient
              key={`grad-${seg.index}`}
              id={`${gradientPrefix}-${seg.index}`}
              gradientUnits="userSpaceOnUse"
              x1={orientation === 'horizontal' ? 0 : 0}
              y1={0}
              x2={orientation === 'horizontal' ? innerRect.width : 0}
              y2={orientation === 'horizontal' ? 0 : innerRect.height}>
              <stop offset="0%" stopColor={seg.color} stopOpacity={1} />
              <stop offset="100%" stopColor={seg.color} stopOpacity={0.55} />
            </linearGradient>
          ))}
        </defs>
      )}
      <g data-series-type="funnel">
        {segments.map((seg) => {
          const opacity = isLegendIndexHidden(seg.index)
            ? 0
            : getChartElementOpacity(seg.index, activeIndex, {
                activeOpacity,
                inactiveOpacity
              })
          return (
            <path
              key={`seg-${seg.index}`}
              d={seg.path}
              fill={gradient ? `url(#${gradientPrefix}-${seg.index})` : seg.color}
              opacity={opacity}
              pointerEvents={isLegendIndexHidden(seg.index) ? 'none' : undefined}
              className={classNames(
                interactive && 'cursor-pointer',
                funnelSegmentTransitionClasses
              )}
              data-funnel-segment=""
              data-index={seg.index}
              tabIndex={
                interactive && visibleIndexes.has(seg.index)
                  ? chartMarkTabIndex(seg.index, rovingIndex, visibleIndexes)
                  : undefined
              }
              role={interactive ? 'button' : undefined}
              aria-hidden={interactive ? undefined : true}
              aria-label={
                interactive
                  ? stageMetrics(
                      data[seg.index] ?? { value: seg.value, label: seg.label },
                      seg.index
                    ).description
                  : undefined
              }
              onMouseEnter={
                isLegendIndexHidden(seg.index) ? undefined : (e) => handleMouseEnter(seg.index, e)
              }
              onMouseMove={isLegendIndexHidden(seg.index) ? undefined : handleMouseMove}
              onMouseLeave={isLegendIndexHidden(seg.index) ? undefined : handleMouseLeave}
              onFocus={
                interactive && !isLegendIndexHidden(seg.index)
                  ? (e) => handleMouseEnter(seg.index, e)
                  : undefined
              }
              onClick={isLegendIndexHidden(seg.index) ? undefined : () => handleClick(seg.index)}
              onKeyDown={
                isLegendIndexHidden(seg.index)
                  ? undefined
                  : (e) => handleSegmentKeyDown(e, seg.index)
              }
            />
          )
        })}
      </g>
      {showLabels &&
        segments.map((seg) => (
          <text
            key={`label-${seg.index}`}
            x={seg.cx}
            y={seg.cy}
            opacity={isLegendIndexHidden(seg.index) ? 0 : undefined}
            className={pieSliceLabelInsideClasses}
            textAnchor="middle"
            dominantBaseline="middle"
            fill="var(--tiger-text)"
            stroke="var(--tiger-surface)"
            strokeWidth={3}
            paintOrder="stroke"
            aria-hidden={interactive ? true : undefined}>
            {
              stageMetrics(data[seg.index] ?? { value: seg.value, label: seg.label }, seg.index)
                .label
            }
          </text>
        ))}
    </ChartCanvas>
  )

  const tooltip = showTooltip ? (
    <ChartTooltip
      content={tooltipContent}
      open={resolvedHoveredIndex !== null && tooltipContent !== ''}
      x={tooltipPosition.x}
      y={tooltipPosition.y}
    />
  ) : null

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
      {tooltip}
    </div>
  )
}

export default FunnelChart
