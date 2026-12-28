import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  classNames,
  formatChartTimeTick,
  heatBandLabel,
  heatColorBand,
  layoutHeatmap,
  getHeatmapDevicePixelRatio,
  paintHeatmapCanvas,
  resolveHeatmapRenderMode,
  formatHeatmapTooltip,
  formatHeatmapSummary,
  heatmapCellTransitionClasses,
  getChartElementOpacity,
  getCartesianChartShellClasses,
  chartAxisTickTextClasses,
  chartMarkTabIndex,
  isChartNavigationKey,
  nextHeatmapCellIndex,
  getChartLabels,
  mergeTigerLocale,
  resolveChartWritingDirection,
  readPageWritingDirection,
  DEFAULT_HEATMAP_WIDTH,
  DEFAULT_HEATMAP_HEIGHT,
  DEFAULT_HEATMAP_PADDING,
  DEFAULT_HEATMAP_MIN_COLOR,
  DEFAULT_HEATMAP_MAX_COLOR,
  DEFAULT_HEATMAP_CELL_RADIUS,
  DEFAULT_HEATMAP_CELL_GAP,
  type ChartPadding,
  type HeatmapChartDatum,
  type LaidOutHeatmap,
  type HeatmapChartProps as CoreHeatmapChartProps
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { ChartTooltip } from './ChartTooltip'
import { useChartInteraction } from '../hooks/useChartInteraction'
import { useResponsiveChartSize } from '../hooks/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'
import { HeatBind } from './w9-chart-bind'
import { isSVGElementOfAnyRealm } from '../utils/node-realm'

interface HeatmapGridStride {
  cols: number
  rows: number
  cellW: number
  cellH: number
  strideX: number
  strideY: number
}

function prepareHeatmapGridStride(layout: LaidOutHeatmap): HeatmapGridStride | null {
  const { cells, cols, rows, cellW, cellH } = layout
  if (cells.length === 0) return null
  const nextCol = cols > 1 ? cells[1] : undefined
  const nextRow = rows > 1 ? cells[cols] : undefined
  const gapX = cols > 1 ? (nextCol?.x ?? cellW) - cellW : 0
  const gapY = rows > 1 ? (nextRow?.y ?? cellH) - cellH : 0
  const strideX = cellW + gapX
  const strideY = cellH + gapY
  if (!(strideX > 0) || !(strideY > 0)) return null
  return { cols, rows, cellW, cellH, strideX, strideY }
}

function getPreparedHeatmapCellIndex(
  grid: HeatmapGridStride | null,
  x: number,
  y: number
): number | null {
  if (grid === null || !Number.isFinite(x) || !Number.isFinite(y)) return null
  const { cols, rows, cellW, cellH, strideX, strideY } = grid
  const col = Math.floor(x / strideX)
  const row = Math.floor(y / strideY)
  if (col < 0 || col >= cols || row < 0 || row >= rows) return null
  const localX = x - col * strideX
  const localY = y - row * strideY
  if (localX > cellW || localY > cellH) return null
  return row * cols + col
}

export interface HeatmapChartProps
  extends
    CoreHeatmapChartProps,
    Omit<React.HTMLAttributes<HTMLDivElement>, keyof CoreHeatmapChartProps> {
  padding?: ChartPadding
  onHoveredIndexChange?: (index: number | null) => void
  onSelectedIndexChange?: (index: number | null) => void
  onCellClick?: (index: number, datum: HeatmapChartDatum | null) => void
  onCellHover?: (index: number | null, datum: HeatmapChartDatum | null) => void
  bind?: {
    minColor?: string
    maxColor?: string
    value?: number
    min?: number
    max?: number
    calendar?: (number | Date)[]
  }
}

export const HeatmapChart: React.FC<HeatmapChartProps> = ({
  width = DEFAULT_HEATMAP_WIDTH,
  height = DEFAULT_HEATMAP_HEIGHT,
  padding = DEFAULT_HEATMAP_PADDING,
  responsive = true,
  data,
  xLabels,
  yLabels,
  minColor = DEFAULT_HEATMAP_MIN_COLOR,
  maxColor = DEFAULT_HEATMAP_MAX_COLOR,
  min,
  max,
  colorSpace = 'rgb',
  cellRadius = DEFAULT_HEATMAP_CELL_RADIUS,
  cellGap = DEFAULT_HEATMAP_CELL_GAP,
  showValues = false,
  valueFormatter,
  renderMode = 'auto',
  canvasThreshold,
  hoverable = false,
  hoveredIndex: hoveredIndexProp,
  activeOpacity = 1,
  inactiveOpacity = 0.25,
  selectable = false,
  selectedIndex: selectedIndexProp,
  showTooltip = true,
  tooltipFormatter,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  onHoveredIndexChange,
  onSelectedIndexChange,
  onCellClick,
  onCellHover,
  bind,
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
  const direction = useMemo(
    () => resolveChartWritingDirection(config.direction, readPageWritingDirection()),
    [config.direction]
  )
  const interactive = hoverable || selectable || Boolean(onCellClick)
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
    width,
    height,
    padding,
    responsive
  )
  const layout = useMemo(
    () =>
      layoutHeatmap(data, {
        xLabels,
        yLabels,
        width: innerRect.width,
        height: innerRect.height,
        cellGap,
        minColor,
        maxColor,
        colorSpace,
        min,
        max,
        direction
      }),
    [
      data,
      xLabels,
      yLabels,
      innerRect.width,
      innerRect.height,
      cellGap,
      minColor,
      maxColor,
      colorSpace,
      min,
      max,
      direction
    ]
  )
  const cells = layout.cells
  const gridStride = useMemo(() => prepareHeatmapGridStride(layout), [layout])
  const {
    tooltipPosition,
    resolvedHoveredIndex,
    activeIndex,
    handleMouseEnter,
    handleMouseMove,
    handleMouseLeave,
    handleClick,
    handleKeyDown
  } = useChartInteraction<HeatmapChartDatum | null>({
    hoverable,
    showTooltip,
    hoveredIndexProp,
    selectable,
    selectedIndexProp,
    activeOpacity,
    inactiveOpacity,
    getData: (index: number) => cells[index]?.datum ?? null,
    onHoveredIndexChange: (index) => {
      onHoveredIndexChange?.(index)
      onCellHover?.(index, index !== null ? (cells[index]?.datum ?? null) : null)
    },
    onSelectedIndexChange,
    onClick: (index, datum) => onCellClick?.(index, datum ?? null)
  })

  const formatValue = useCallback(
    (value: number | null) => {
      if (value === null) return ''
      return valueFormatter ? valueFormatter(value) : `${value}`
    },
    [valueFormatter]
  )

  const tooltipContent = useMemo(() => {
    if (resolvedHoveredIndex === null) return ''
    const cell = cells[resolvedHoveredIndex]
    if (!cell) return ''
    if (tooltipFormatter) return tooltipFormatter(cell.datum, cell.index)
    return formatHeatmapTooltip(labels.heatmapTooltip, cell, formatValue(cell.value))
  }, [resolvedHoveredIndex, cells, tooltipFormatter, labels.heatmapTooltip, formatValue])

  const hiddenTable = useMemo(
    () => (
      <table className="sr-only" data-heatmap-table="">
        <thead>
          <tr>
            <td />
            {xLabels.map((label, col) => (
              <th key={`hx-${col}`} scope="col">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {yLabels.map((yLabel, row) => (
            <tr key={`hy-${row}`}>
              <th scope="row">{yLabel}</th>
              {xLabels.map((_, col) => (
                <td key={`hv-${row}-${col}`}>
                  {formatValue(cells[row * layout.cols + col]?.value ?? null)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    ),
    [xLabels, yLabels, cells, layout.cols, formatValue]
  )

  const pointerInteractive = interactive || showTooltip
  const resolvedRenderMode = resolveHeatmapRenderMode(cells.length, {
    renderMode,
    canvasThreshold
  })
  const shouldRenderCanvas = resolvedRenderMode === 'canvas'
  const visualActive = cells.findIndex(
    (cell) => cell.index === (focusedIndex ?? activeIndex ?? resolvedHoveredIndex)
  )

  useEffect(() => {
    if (!shouldRenderCanvas) return
    const canvas = canvasRef.current
    const context = canvas?.getContext('2d')
    if (!canvas || !context) return
    const dpr = getHeatmapDevicePixelRatio()
    canvas.width = Math.max(0, Math.round(innerRect.width * dpr))
    canvas.height = Math.max(0, Math.round(innerRect.height * dpr))
    paintHeatmapCanvas(context, cells, {
      width: innerRect.width,
      height: innerRect.height,
      dpr,
      cellRadius,
      showValues,
      valueFormatter,
      activeIndex,
      activeOpacity,
      inactiveOpacity
    })
  }, [
    shouldRenderCanvas,
    cells,
    innerRect.width,
    innerRect.height,
    activeIndex,
    activeOpacity,
    inactiveOpacity,
    cellRadius,
    showValues,
    valueFormatter
  ])

  const getCanvasPoint = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      const canvas = event.currentTarget
      const bounds = canvas.getBoundingClientRect()
      const cssWidth = innerRect.width
      const cssHeight = innerRect.height
      const x = bounds.width > 0 ? ((event.clientX - bounds.left) / bounds.width) * cssWidth : 0
      const y = bounds.height > 0 ? ((event.clientY - bounds.top) / bounds.height) * cssHeight : 0
      return { x, y }
    },
    [innerRect.width, innerRect.height]
  )

  const handleCanvasMouseMove = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      const point = getCanvasPoint(event)
      const index = getPreparedHeatmapCellIndex(gridStride, point.x, point.y)
      if (index === null) {
        handleMouseLeave()
        return
      }
      handleMouseEnter(index, event)
      handleMouseMove(event)
    },
    [gridStride, getCanvasPoint, handleMouseEnter, handleMouseLeave, handleMouseMove]
  )

  const handleCanvasClick = useCallback(
    (event: React.MouseEvent<HTMLCanvasElement>) => {
      const point = getCanvasPoint(event)
      const index = getPreparedHeatmapCellIndex(gridStride, point.x, point.y)
      if (index !== null) handleClick(index)
    },
    [gridStride, getCanvasPoint, handleClick]
  )

  const handleCellKeyDown = (
    event: React.KeyboardEvent<SVGRectElement | HTMLCanvasElement>,
    index: number
  ) => {
    if (isChartNavigationKey(event.key)) {
      event.preventDefault()
      const next = nextHeatmapCellIndex(index, event.key, layout.cols, layout.rows)
      setFocusedIndex(next)
      if (!shouldRenderCanvas) {
        const node = event.currentTarget.parentElement?.querySelector(
          `[data-heatmap-cell][data-index="${next}"]`
        )
        if (isSVGElementOfAnyRealm(node)) node.focus()
      }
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
      aria-label={title ? undefined : labels.heatmapChartAriaLabel}
      onResolvedSizeChange={onResolvedSizeChange}>
      {layout.xAxisLabels.map((label, i) => (
        <text
          key={`x-${i}`}
          x={label.x}
          y={label.y}
          className={chartAxisTickTextClasses}
          textAnchor="middle">
          {label.text}
        </text>
      ))}
      {layout.yAxisLabels.map((label, i) => (
        <text
          key={`y-${i}`}
          x={label.x}
          y={label.y}
          className={chartAxisTickTextClasses}
          textAnchor={direction === 'rtl' ? 'start' : 'end'}
          dominantBaseline="middle">
          {label.text}
        </text>
      ))}
      {!shouldRenderCanvas &&
        cells.map((cell, visualIndex) => {
          const opacity = getChartElementOpacity(cell.index, activeIndex, {
            activeOpacity,
            inactiveOpacity
          })
          const ariaLabel = formatHeatmapTooltip(
            labels.heatmapTooltip,
            cell,
            formatValue(cell.value)
          )
          return (
            <React.Fragment key={`cell-${cell.index}`}>
              <rect
                x={cell.x}
                y={cell.y}
                width={cell.w}
                height={cell.h}
                rx={cellRadius}
                fill={cell.fill}
                opacity={opacity}
                data-heatmap-cell=""
                data-index={cell.index}
                className={classNames(
                  interactive && 'cursor-pointer',
                  heatmapCellTransitionClasses
                )}
                tabIndex={
                  interactive
                    ? chartMarkTabIndex(visualIndex, visualActive < 0 ? null : visualActive)
                    : undefined
                }
                role={interactive ? 'button' : undefined}
                aria-hidden={interactive ? undefined : true}
                aria-label={interactive ? ariaLabel : undefined}
                onMouseEnter={(e) => handleMouseEnter(cell.index, e)}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                onFocus={
                  interactive
                    ? (e) => {
                        setFocusedIndex(cell.index)
                        handleMouseEnter(cell.index, e)
                      }
                    : undefined
                }
                onClick={() => handleClick(cell.index)}
                onKeyDown={(e) => handleCellKeyDown(e, cell.index)}
              />
              {showValues && cell.value !== null && (
                <text
                  x={cell.x + cell.w / 2}
                  y={cell.y + cell.h / 2}
                  fill={cell.labelFill}
                  className="text-[10px] pointer-events-none"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  aria-hidden="true">
                  {formatValue(cell.value)}
                </text>
              )}
            </React.Fragment>
          )
        })}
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
        showLegend: false,
        responsive,
        className
      })}>
      {chart}
      {shouldRenderCanvas && (
        <canvas
          ref={canvasRef}
          data-heatmap-canvas="true"
          data-chart-canvas=""
          data-heatmap-render-mode={resolvedRenderMode}
          className={classNames(interactive && 'cursor-pointer')}
          tabIndex={interactive ? 0 : undefined}
          aria-label={
            formatHeatmapTooltip(
              labels.heatmapTooltip,
              cells[Math.max(0, visualActive)] ??
                cells[0] ?? {
                  xLabel: '',
                  yLabel: '',
                  value: null
                },
              formatValue((cells[Math.max(0, visualActive)] ?? cells[0])?.value ?? null)
            ) || formatHeatmapSummary(labels.heatmapSummary, layout.rows, layout.cols)
          }
          style={{
            position: 'absolute',
            left: `${innerRect.x}px`,
            top: `${innerRect.y}px`,
            width: `${innerRect.width}px`,
            height: `${innerRect.height}px`,
            pointerEvents: pointerInteractive ? 'auto' : 'none'
          }}
          onMouseMove={pointerInteractive ? handleCanvasMouseMove : undefined}
          onMouseLeave={pointerInteractive ? handleMouseLeave : undefined}
          onClick={interactive ? handleCanvasClick : undefined}
          onKeyDown={
            interactive
              ? (event) =>
                  handleCellKeyDown(event, visualActive < 0 ? 0 : (cells[visualActive]?.index ?? 0))
              : undefined
          }
        />
      )}
      {shouldRenderCanvas ? (
        <p className="sr-only">
          {formatHeatmapSummary(labels.heatmapSummary, layout.rows, layout.cols)}
        </p>
      ) : null}
      {hiddenTable}
      {tooltip}
      {bind ? (
        <div data-tiger-calendar-axis={bind.calendar ? '' : undefined}>
          <HeatBind
            stops={heatColorBand(bind.minColor ?? '#e0f2fe', bind.maxColor ?? '#0369a1').map(
              (stop) => ({
                offset: String(stop.offset),
                color: stop.color
              })
            )}
            label={heatBandLabel(bind.value ?? null, bind.min ?? 0, bind.max ?? 1)}
          />
          {(bind.calendar ?? []).map((tick, index) => (
            <time key={index} dateTime={formatChartTimeTick(tick)} data-calendar-tick="">
              {formatChartTimeTick(tick)}
            </time>
          ))}
        </div>
      ) : null}
    </div>
  )
}

export default HeatmapChart
