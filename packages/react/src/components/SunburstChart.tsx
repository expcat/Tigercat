import React, { useId, useMemo, useState } from 'react'
import {
  classNames,
  layoutSunburst,
  getChartElementOpacity,
  getStableChartGradientPrefix,
  resolveChartPalette,
  buildChartLegendItems,
  chartLegendOrientationFromPosition,
  getCartesianChartShellClasses,
  chartMarkTabIndex,
  isChartNavigationKey,
  nextChartTreeRovingIndex,
  nextSunburstArcIndex,
  getChartLabels,
  mergeTigerLocale,
  formatChartTemplate,
  sunburstArcTransitionClasses,
  DEFAULT_SUNBURST_SIZE,
  DEFAULT_SUNBURST_PADDING,
  type ChartLegendItem,
  type ChartPadding,
  type SunburstChartDatum,
  type SunburstChartProps as CoreSunburstChartProps
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { ChartLegend } from './ChartLegend'
import { ChartTooltip } from './ChartTooltip'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { DrillHost } from './w9-chart-bind'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

export interface SunburstChartProps
  extends
    CoreSunburstChartProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreSunburstChartProps> {
  data: SunburstChartDatum[]
  padding?: ChartPadding
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onArcClick?: (index: number, datum: SunburstChartDatum) => void
  onArcHover?: (index: number | null, datum: SunburstChartDatum | null) => void
  bind?: { roots?: { id: string; children?: { id: string }[] }[] }
}

export const SunburstChart: React.FC<SunburstChartProps> = ({
  width = DEFAULT_SUNBURST_SIZE,
  height = DEFAULT_SUNBURST_SIZE,
  padding = DEFAULT_SUNBURST_PADDING,
  responsive = true,
  data,
  innerRadiusRatio = 0,
  showLabels = true,
  colors,
  gradient = false,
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
  bind,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onArcClick,
  onArcHover,
  ...rest
}) => {
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null)
  const config = useTigerConfig()
  const mergedLocale = useMemo(
    () => mergeTigerLocale(config.locale, locale),
    [config.locale, locale]
  )
  const labels = useMemo(
    () => getChartLabels(mergedLocale, labelsOverride),
    [mergedLocale, labelsOverride]
  )
  const interactive = hoverable || selectable || Boolean(onArcClick)
  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const palette = useMemo(() => resolveChartPalette(colors), [colors])
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('sunburst', gradientId),
    [gradientId]
  )
  const cx = innerRect.width / 2
  const cy = innerRect.height / 2
  const outerRadius = Math.min(innerRect.width, innerRect.height) / 2
  const innerRadius = outerRadius * Math.max(0, Math.min(1, innerRadiusRatio))
  const arcs = useMemo(
    () =>
      layoutSunburst(data, {
        cx,
        cy,
        innerRadius,
        outerRadius,
        colors: palette
      }),
    [data, cx, cy, innerRadius, outerRadius, palette]
  )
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
  } = useChartInteraction<SunburstChartDatum>({
    hoverable,
    showTooltip,
    hoveredIndexProp,
    selectable,
    selectedIndexProp,
    activeOpacity,
    inactiveOpacity,
    legendPosition,
    getData: (index: number) => arcs[index]?.datum,
    onHoveredIndexChange: (index) => {
      onHoveredIndexChange?.(index)
      onArcHover?.(index, index !== null ? (arcs[index]?.datum ?? null) : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => {
      if (datum !== undefined) onArcClick?.(index, datum)
    }
  })
  const roots = useMemo(() => arcs.filter((arc) => arc.depth === 0), [arcs])
  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems({
        data: roots.map((arc) => arc.datum),
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        // Legend items address root arcs by their preorder arc index so
        // active/selected/hidden comparisons match arc-level indices.
        getIndex: (_d, i) => roots[i]?.index ?? i,
        getLabel: (d) => d.label,
        getColor: (_d, i) => arcs[i]?.color ?? palette[i % palette.length],

        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [roots, arcs, palette, activeIndex, resolvedSelectedIndex, isLegendIndexHidden]
  )
  const tooltipContent = useMemo(() => {
    if (resolvedHoveredIndex === null) return ''
    const arc = arcs[resolvedHoveredIndex]
    if (!arc) return ''
    if (tooltipFormatter) return tooltipFormatter(arc.datum, arc.index)
    return formatChartTemplate(labels.sunburstTooltip, {
      label: arc.label,
      value: arc.value,
      percent: arc.percent.toFixed(1)
    })
  }, [resolvedHoveredIndex, arcs, tooltipFormatter, labels.sunburstTooltip])
  // Legend toggles only list root arcs; a hidden root hides its descendants.
  const isArcHidden = (arc: (typeof arcs)[number]): boolean => {
    let current: (typeof arcs)[number] | null = arc
    while (current) {
      if (isLegendIndexHidden(current.index)) return true
      current = current.parentIndex === null ? null : (arcs[current.parentIndex] ?? null)
    }
    return false
  }
  const visibleArcs = arcs.filter((arc) => !isArcHidden(arc))
  const visibleIndexes = new Set(visibleArcs.map((arc) => arc.index))
  const rovingIndex = focusedIndex ?? activeIndex ?? resolvedHoveredIndex

  const handleArcKeyDown = (event: React.KeyboardEvent<SVGPathElement>, index: number) => {
    if (isChartNavigationKey(event.key)) {
      event.preventDefault()
      const next = nextChartTreeRovingIndex(index, event.key, visibleArcs, nextSunburstArcIndex)
      if (next === undefined) return
      setFocusedIndex(next)
      const node = event.currentTarget.parentElement?.querySelector(
        `[data-sunburst-arc][data-index="${next}"]`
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
      aria-label={title ? undefined : labels.sunburstChartAriaLabel}
      onResolvedSizeChange={onResolvedSizeChange}>
      {gradient && (
        <defs>
          {arcs.map((arc) => (
            <linearGradient
              key={`grad-${arc.index}`}
              id={`${gradientPrefix}-${arc.index}`}
              gradientUnits="userSpaceOnUse"
              x1={cx}
              y1={cy - outerRadius}
              x2={cx}
              y2={cy + outerRadius}>
              <stop offset="0%" stopColor={arc.color} stopOpacity={1} />
              <stop offset="100%" stopColor={arc.color} stopOpacity={0.7} />
            </linearGradient>
          ))}
        </defs>
      )}
      <g data-series-type="sunburst">
        {arcs.map((arc) => {
          const hidden = !visibleIndexes.has(arc.index)
          const opacity = hidden
            ? 0
            : getChartElementOpacity(arc.index, activeIndex, {
                activeOpacity,
                inactiveOpacity
              })
          const ariaLabel = formatChartTemplate(labels.sunburstTooltip, {
            label: arc.label,
            value: arc.value,
            percent: arc.percent.toFixed(1)
          })
          return (
            <path
              key={`arc-${arc.index}`}
              d={arc.path}
              fill={gradient ? `url(#${gradientPrefix}-${arc.index})` : arc.color}
              opacity={opacity}
              stroke="var(--tiger-surface)"
              strokeWidth={1}
              pointerEvents={hidden ? 'none' : undefined}
              data-sunburst-arc=""
              data-index={arc.index}
              className={classNames(interactive && 'cursor-pointer', sunburstArcTransitionClasses)}
              tabIndex={
                interactive && !hidden
                  ? chartMarkTabIndex(arc.index, rovingIndex, visibleIndexes)
                  : undefined
              }
              role={interactive ? 'button' : undefined}
              aria-hidden={interactive ? undefined : true}
              aria-label={interactive ? ariaLabel : undefined}
              onMouseEnter={hidden ? undefined : (e) => handleMouseEnter(arc.index, e)}
              onMouseMove={hidden ? undefined : handleMouseMove}
              onMouseLeave={hidden ? undefined : handleMouseLeave}
              onFocus={
                interactive && !hidden
                  ? (e) => {
                      setFocusedIndex(arc.index)
                      handleMouseEnter(arc.index, e)
                    }
                  : undefined
              }
              onClick={hidden ? undefined : () => handleClick(arc.index)}
              onKeyDown={hidden ? undefined : (e) => handleArcKeyDown(e, arc.index)}
            />
          )
        })}
        {showLabels &&
          arcs.map(
            (arc) =>
              arc.showLabel && (
                <text
                  key={`label-${arc.index}`}
                  x={arc.labelX}
                  y={arc.labelY}
                  opacity={visibleIndexes.has(arc.index) ? undefined : 0}
                  fill={arc.labelFill}
                  className="text-xs pointer-events-none select-none"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  aria-hidden="true">
                  {arc.label}
                </text>
              )
          )}
      </g>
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
          interactive={interactive}
          ariaLabel={labels.legendAriaLabel}
          onItemClick={handleLegendClick}
          onItemHover={handleLegendHover}
          onItemLeave={handleLegendLeave}
        />
      ) : null}
      {bind?.roots ? <DrillHost roots={bind.roots} /> : null}
      {tooltip}
    </div>
  )
}

export default SunburstChart
