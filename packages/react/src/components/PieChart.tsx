import React, { useCallback, useId, useMemo, useState } from 'react'
import {
  classNames,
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
  formatChartTemplate,
  layoutPieSlices,
  pieSliceDisplayLabel,
  pieSliceTransitionClasses,
  pieSliceLabelInsideClasses,
  pieOuterRadius,
  resolvePieRadii,
  getPieArcs,
  separatePieLabels,
  DEFAULT_PIE_START_ANGLE,
  DONUT_ENTRANCE_CLASS,
  PIE_BASE_SHADOW,
  PIE_EMPHASIS_SHADOW,
  getChartElementOpacity,
  type ChartLegendItem,
  type ChartPadding,
  type PieChartDatum,
  type PieChartProps as CorePieChartProps
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { ChartLegend } from './ChartLegend'
import { ChartTooltip } from './ChartTooltip'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { PieBind } from './w9-chart-bind'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

export interface PieChartProps
  extends CorePieChartProps, Omit<React.HTMLAttributes<HTMLDivElement>, keyof CorePieChartProps> {
  data: PieChartDatum[]
  padding?: ChartPadding
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onSliceClick?: (index: number, datum: PieChartDatum) => void
  onSliceHover?: (index: number | null, datum: PieChartDatum | null) => void
  bind?: {
    labels?: { index: number; x: number; y: number; width: number; height: number }[]
    values?: number[]
    base?: number
    max?: number
    rose?: boolean
  }
}

export const PieChart: React.FC<PieChartProps> = ({
  width = 320,
  height = 200,
  padding = 24,
  responsive = true,
  data,
  innerRadius,
  innerRadiusRatio,
  outerRadius,
  startAngle = DEFAULT_PIE_START_ANGLE,
  endAngle,
  padAngle = 0,
  colors,
  showLabels = false,
  labelFormatter,
  labelPosition = 'inside',
  borderWidth = 2,
  borderColor = 'var(--tiger-surface)',
  hoverOffset = 8,
  shadow = false,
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
  legendFormatter,
  centerValue,
  centerLabel,
  animated = false,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  bind,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onSliceClick,
  onSliceHover,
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
  const interactive = hoverable || selectable || Boolean(onSliceClick)
  const gradientId = useId()
  const gradientPrefix = useMemo(
    () => getStableChartGradientPrefix('pie', gradientId),
    [gradientId]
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
  } = useChartInteraction<PieChartDatum>({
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
      onSliceHover?.(index, index !== null ? data[index] : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => {
      if (datum !== undefined) onSliceClick?.(index, datum)
    }
  })

  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const palette = useMemo(() => resolveChartPalette(colors), [colors])
  const radii = useMemo(
    () =>
      resolvePieRadii({
        innerWidth: innerRect.width,
        innerHeight: innerRect.height,
        innerRadius,
        outerRadius,
        innerRadiusRatio,
        labelPosition,
        outsideLabels: showLabels
          ? getPieArcs(data, {
              startAngle,
              endAngle: endAngle ?? startAngle + Math.PI * 2,
              padAngle
            }).map((arc) => ({
              startAngle: arc.startAngle,
              endAngle: arc.endAngle,
              text: labelFormatter
                ? labelFormatter(arc.value, arc.data, arc.index)
                : `${pieSliceDisplayLabel(arc.data, arc.index, labels.sliceName)} 100.0%`
            }))
          : undefined,
        hoverOffset
      }),
    [
      innerRect.width,
      innerRect.height,
      innerRadius,
      outerRadius,
      innerRadiusRatio,
      labelPosition,
      hoverOffset,
      data,
      labelFormatter,
      labels.sliceName,
      showLabels,
      startAngle,
      endAngle,
      padAngle
    ]
  )
  const slices = useMemo(
    () =>
      layoutPieSlices(data, {
        cx: radii.cx,
        cy: radii.cy,
        innerRadius: radii.innerRadius,
        outerRadius: radii.outerRadius,
        startAngle,
        endAngle: endAngle ?? startAngle + Math.PI * 2,
        padAngle,
        palette,
        gradient,
        gradientPrefix,
        hoverOffset,
        labelPosition
      }),
    [
      data,
      radii.cx,
      radii.cy,
      radii.innerRadius,
      radii.outerRadius,
      startAngle,
      endAngle,
      padAngle,
      palette,
      gradient,
      gradientPrefix,
      hoverOffset,
      labelPosition
    ]
  )
  const total = useMemo(() => slices.reduce((sum, slice) => sum + slice.value, 0), [slices])
  const sliceName = useCallback(
    (datum: PieChartDatum, index: number) => pieSliceDisplayLabel(datum, index, labels.sliceName),
    [labels.sliceName]
  )

  const legendItems = useMemo<ChartLegendItem[]>(
    () =>
      buildChartLegendItems({
        data: slices,
        palette,
        activeIndex,
        selectedIndex: resolvedSelectedIndex,
        getIndex: (slice) => slice.index,
        getLabel: (slice) =>
          legendFormatter
            ? legendFormatter(slice.datum, slice.index)
            : sliceName(slice.datum, slice.index),
        getColor: (slice) => slice.color,

        isHidden: (index) => isLegendIndexHidden(index)
      }),
    [
      slices,
      legendFormatter,
      palette,
      activeIndex,
      resolvedSelectedIndex,
      sliceName,
      isLegendIndexHidden
    ]
  )

  const tooltipContent = useMemo(
    () =>
      resolveChartTooltipContent(resolvedHoveredIndex, data, tooltipFormatter, (datum, index) => {
        const name = sliceName(datum, index)
        const percentage = total > 0 ? ((datum.value / total) * 100).toFixed(1) : '0'
        return `${name}: ${datum.value} (${percentage}%)`
      }),
    [resolvedHoveredIndex, data, tooltipFormatter, total, sliceName]
  )

  const visibleIndexes = new Set(
    slices.filter((slice) => !isLegendIndexHidden(slice.index)).map((slice) => slice.index)
  )
  const rovingIndex = focusedIndex ?? activeIndex ?? resolvedHoveredIndex
  const centerParts = [centerValue, centerLabel].filter((part) => part !== undefined)
  const resolvedDesc = [desc, ...centerParts.map((part) => String(part))].filter(Boolean).join(' ')

  const handleSliceKeyDown = (event: React.KeyboardEvent<SVGPathElement>, index: number) => {
    if (isChartNavigationKey(event.key)) {
      event.preventDefault()
      const next = nextChartRovingIndex(index, event.key, visibleIndexes)
      if (next === undefined) return
      setFocusedIndex(next)
      const node = event.currentTarget.ownerSVGElement?.querySelector(
        `[data-pie-slice][data-index="${next}"]`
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
      desc={resolvedDesc || undefined}
      aria-label={title ? undefined : labels.pieChartAriaLabel}
      className={animated ? DONUT_ENTRANCE_CLASS : undefined}
      onResolvedSizeChange={onResolvedSizeChange}>
      {gradient && (
        <defs>
          {slices.map((slice) => (
            <linearGradient
              key={`pie-grad-${slice.index}`}
              id={`${gradientPrefix}-${slice.index}`}
              gradientUnits="userSpaceOnUse"
              x1={radii.cx}
              y1={radii.cy - radii.outerRadius}
              x2={radii.cx}
              y2={radii.cy + radii.outerRadius}>
              <stop offset="0%" stopColor={slice.color} stopOpacity={1} />
              <stop offset="100%" stopColor={slice.color} stopOpacity={0.7} />
            </linearGradient>
          ))}
        </defs>
      )}
      {radii.innerRadius > 0 && centerParts.length > 0 && (
        <clipPath id={`${gradientPrefix}-center`}>
          <circle cx={radii.cx} cy={radii.cy} r={radii.innerRadius} />
        </clipPath>
      )}
      {slices.map((slice) => {
        const isEmphasized = activeIndex === slice.index
        const ariaLabel = formatChartTemplate(labels.sliceAriaLabel, {
          label: sliceName(slice.datum, slice.index),
          value: slice.value,
          percent: slice.percent.toFixed(1)
        })
        return (
          <g
            key={`slice-${slice.index}`}
            transform={
              interactive && isEmphasized
                ? `translate(${slice.hoverDx} ${slice.hoverDy})`
                : undefined
            }>
            <path
              d={slice.path}
              fill={slice.fill}
              opacity={
                isLegendIndexHidden(slice.index)
                  ? 0
                  : getChartElementOpacity(slice.index, activeIndex, {
                      activeOpacity,
                      inactiveOpacity
                    })
              }
              stroke={borderColor}
              strokeWidth={borderWidth}
              strokeLinejoin="round"
              pointerEvents={isLegendIndexHidden(slice.index) ? 'none' : undefined}
              data-pie-slice="true"
              data-index={slice.index}
              tabIndex={
                interactive && visibleIndexes.has(slice.index)
                  ? chartMarkTabIndex(slice.index, rovingIndex, visibleIndexes)
                  : undefined
              }
              role={interactive ? 'button' : undefined}
              aria-hidden={interactive ? undefined : true}
              aria-label={interactive ? ariaLabel : undefined}
              className={classNames(interactive && 'cursor-pointer', pieSliceTransitionClasses)}
              style={{
                filter: shadow ? (isEmphasized ? PIE_EMPHASIS_SHADOW : PIE_BASE_SHADOW) : undefined
              }}
              onMouseEnter={
                isLegendIndexHidden(slice.index)
                  ? undefined
                  : (e) => handleMouseEnter(slice.index, e)
              }
              onMouseMove={isLegendIndexHidden(slice.index) ? undefined : handleMouseMove}
              onMouseLeave={isLegendIndexHidden(slice.index) ? undefined : handleMouseLeave}
              onFocus={
                interactive && !isLegendIndexHidden(slice.index)
                  ? (e) => {
                      setFocusedIndex(slice.index)
                      handleMouseEnter(slice.index, e)
                    }
                  : undefined
              }
              onClick={
                isLegendIndexHidden(slice.index) ? undefined : () => handleClick(slice.index)
              }
              onKeyDown={
                isLegendIndexHidden(slice.index)
                  ? undefined
                  : (e) => handleSliceKeyDown(e, slice.index)
              }
            />
          </g>
        )
      })}
      {showLabels &&
        labelPosition === 'outside' &&
        slices.map((slice) => {
          const text = labelFormatter
            ? labelFormatter(slice.value, slice.datum, slice.index)
            : `${sliceName(slice.datum, slice.index)} ${slice.percent.toFixed(1)}%`
          return (
            <g
              key={`label-group-${slice.index}`}
              opacity={isLegendIndexHidden(slice.index) ? 0 : undefined}
              aria-hidden={interactive ? true : undefined}>
              <polyline
                points={slice.outside?.points}
                fill="none"
                stroke={slice.color}
                strokeWidth={1}
                opacity={0.5}
              />
              <text
                x={slice.outside?.x}
                y={slice.outside?.y}
                textAnchor={slice.outside?.textAnchor}
                dominantBaseline="middle"
                className="fill-[color:var(--tiger-text)] text-xs">
                {text}
              </text>
            </g>
          )
        })}
      {showLabels &&
        labelPosition !== 'outside' &&
        slices.map((slice) => {
          const text = labelFormatter
            ? labelFormatter(slice.value, slice.datum, slice.index)
            : sliceName(slice.datum, slice.index)
          return (
            <text
              key={`label-${slice.index}`}
              x={slice.labelX}
              y={slice.labelY}
              opacity={isLegendIndexHidden(slice.index) ? 0 : undefined}
              className={pieSliceLabelInsideClasses}
              fill={slice.labelFill}
              textAnchor="middle"
              dominantBaseline="middle"
              aria-hidden={interactive ? true : undefined}>
              {text}
            </text>
          )
        })}
      {centerParts.length > 0 && (
        <g
          data-donut-center="true"
          clipPath={radii.innerRadius > 0 ? `url(#${gradientPrefix}-center)` : undefined}
          aria-hidden={interactive ? true : undefined}>
          {centerValue !== undefined && (
            <text
              x={radii.cx}
              y={centerLabel !== undefined ? radii.cy - 8 : radii.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[color:var(--tiger-text)] text-xl font-semibold">
              {`${centerValue}`}
            </text>
          )}
          {centerLabel !== undefined && (
            <text
              x={radii.cx}
              y={centerValue !== undefined ? radii.cy + 12 : radii.cy}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-[color:var(--tiger-text-secondary)] text-xs">
              {centerLabel}
            </text>
          )}
        </g>
      )}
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
      })}
      data-pie-chart=""
      data-donut-chart={radii.innerRadius > 0 ? '' : undefined}>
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
        <PieBind
          labels={separatePieLabels(bind.labels ?? []).map((label) => ({
            index: label.index,
            y: label.y
          }))}
          radii={(bind.values ?? []).map((value) =>
            pieOuterRadius(bind.rose ? 'rose' : 'equal', bind.base ?? 40, value, bind.max ?? 1)
          )}
        />
      ) : null}
      {tooltip}
    </div>
  )
}

export default PieChart
