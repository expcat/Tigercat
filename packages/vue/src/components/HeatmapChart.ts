import { defineComponent, computed, h, nextTick, PropType, ref, watchEffect } from 'vue'
import {
  classNames,
  coerceClassValue,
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
  type HeatmapChartProps as CoreHeatmapChartProps,
  type TigerLocale,
  type TigerLocaleChart
} from '@expcat/tigercat-core'
import { ChartCanvas } from './ChartCanvas'
import { ChartTooltip } from './ChartTooltip'
import { renderHeatBind } from './w9-chart-bind'
import { useChartInteraction } from '../composables/useChartInteraction'
import { useResponsiveChartSize } from '../composables/useResponsiveChartSize'
import { useTigerConfig } from './tiger-config'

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

export interface VueHeatmapChartProps extends CoreHeatmapChartProps {
  padding?: ChartPadding
  onCellClick?: (index: number, datum: HeatmapChartDatum | null) => void
}

export type HeatmapChartProps = VueHeatmapChartProps

export const HeatmapChart = defineComponent({
  name: 'TigerHeatmapChart',
  inheritAttrs: false,
  props: {
    width: { type: Number, default: DEFAULT_HEATMAP_WIDTH },
    height: { type: Number, default: DEFAULT_HEATMAP_HEIGHT },
    padding: { type: [Number, Object] as PropType<ChartPadding>, default: DEFAULT_HEATMAP_PADDING },
    responsive: { type: Boolean, default: true },
    data: { type: Array as PropType<HeatmapChartDatum[]>, required: true },
    xLabels: { type: Array as PropType<string[]>, required: true },
    yLabels: { type: Array as PropType<string[]>, required: true },
    minColor: { type: String, default: DEFAULT_HEATMAP_MIN_COLOR },
    maxColor: { type: String, default: DEFAULT_HEATMAP_MAX_COLOR },
    min: { type: Number },
    max: { type: Number },
    colorSpace: { type: String as PropType<'rgb' | 'oklch'>, default: 'rgb' as const },
    cellRadius: { type: Number, default: DEFAULT_HEATMAP_CELL_RADIUS },
    cellGap: { type: Number, default: DEFAULT_HEATMAP_CELL_GAP },
    showValues: { type: Boolean, default: false },
    renderMode: { type: String as PropType<'svg' | 'canvas' | 'auto'>, default: 'auto' },
    canvasThreshold: { type: Number },
    valueFormatter: { type: Function as PropType<(value: number) => string> },
    hoverable: { type: Boolean, default: false },
    hoveredIndex: { type: Number as PropType<number | null>, default: undefined },
    activeOpacity: { type: Number, default: 1 },
    inactiveOpacity: { type: Number, default: 0.25 },
    selectable: { type: Boolean, default: false },
    selectedIndex: { type: Number as PropType<number | null>, default: undefined },
    showTooltip: { type: Boolean, default: true },
    tooltipFormatter: {
      type: Function as PropType<(datum: HeatmapChartDatum | null, index: number) => string>
    },
    title: { type: String },
    desc: { type: String },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    labels: { type: Object as PropType<Partial<TigerLocaleChart>>, default: undefined },
    className: { type: String },
    bind: {
      type: Object as PropType<{
        minColor?: string
        maxColor?: string
        value?: number
        min?: number
        max?: number
        calendar?: (number | Date)[]
      }>,
      default: undefined
    },
    onCellClick: {
      type: Function as PropType<(index: number, datum: HeatmapChartDatum | null) => void>
    }
  },
  emits: ['update:hoveredIndex', 'update:selectedIndex', 'cell-click', 'cell-hover'],
  setup(props, { emit, attrs }) {
    const focusedIndex = ref<number | null>(null)
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getChartLabels(mergedLocale.value, props.labels))
    const direction = computed(() =>
      resolveChartWritingDirection(config.value.direction, readPageWritingDirection())
    )
    const interactive = computed(
      () => props.hoverable || props.selectable || typeof props.onCellClick === 'function'
    )
    const canvasRef = ref<HTMLCanvasElement | null>(null)
    const { innerRect, onResolvedSizeChange } = useResponsiveChartSize(
      () => props.width,
      () => props.height,
      () => props.padding,
      () => props.responsive
    )
    const layout = computed(() =>
      layoutHeatmap(props.data, {
        xLabels: props.xLabels,
        yLabels: props.yLabels,
        width: innerRect.value.width,
        height: innerRect.value.height,
        cellGap: props.cellGap,
        minColor: props.minColor,
        maxColor: props.maxColor,
        colorSpace: props.colorSpace,
        min: props.min,
        max: props.max,
        direction: direction.value
      })
    )
    const cells = computed(() => layout.value.cells)
    const gridStride = computed(() => prepareHeatmapGridStride(layout.value))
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
      hoverable: computed(() => props.hoverable),
      showTooltip: computed(() => props.showTooltip),
      hoveredIndexProp: () => props.hoveredIndex,
      selectable: computed(() => props.selectable),
      selectedIndexProp: () => props.selectedIndex,
      activeOpacity: computed(() => props.activeOpacity),
      inactiveOpacity: computed(() => props.inactiveOpacity),
      getData: (index: number) => cells.value[index]?.datum ?? null,
      onHoveredIndexChange: (index) => emit('update:hoveredIndex', index),
      onSelectedIndexChange: (index) => emit('update:selectedIndex', index),
      onHover: (index, datum) => emit('cell-hover', index, datum ?? null),
      onClick: (index, datum) => {
        const resolved = datum ?? null
        emit('cell-click', index, resolved)
      }
    })

    const formatValue = (value: number | null): string => {
      if (value === null) return ''
      return props.valueFormatter ? props.valueFormatter(value) : `${value}`
    }

    const hiddenTable = computed(() => {
      const currentLayout = layout.value
      const currentCells = currentLayout.cells
      return h('table', { class: 'sr-only', 'data-heatmap-table': '' }, [
        h('thead', [
          h('tr', [
            h('td'),
            ...props.xLabels.map((label, col) => h('th', { key: `hx-${col}`, scope: 'col' }, label))
          ])
        ]),
        h('tbody', [
          ...props.yLabels.map((yLabel, row) =>
            h('tr', { key: `hy-${row}` }, [
              h('th', { scope: 'row' }, yLabel),
              ...props.xLabels.map((_, col) => {
                const cell = currentCells[row * currentLayout.cols + col]
                return h('td', { key: `hv-${row}-${col}` }, formatValue(cell?.value ?? null))
              })
            ])
          )
        ])
      ])
    })

    const tooltipContent = computed(() => {
      if (resolvedHoveredIndex.value === null) return ''
      const cell = cells.value[resolvedHoveredIndex.value]
      if (!cell) return ''
      if (props.tooltipFormatter) return props.tooltipFormatter(cell.datum, cell.index)
      return formatHeatmapTooltip(labels.value.heatmapTooltip, cell, formatValue(cell.value))
    })

    const resolvedRenderMode = computed(() =>
      resolveHeatmapRenderMode(cells.value.length, {
        renderMode: props.renderMode,
        canvasThreshold: props.canvasThreshold
      })
    )
    const shouldRenderCanvas = computed(() => resolvedRenderMode.value === 'canvas')

    watchEffect(() => {
      if (!shouldRenderCanvas.value) return
      const rect = innerRect.value
      const cellList = cells.value
      const currentActiveIndex = activeIndex.value
      const currentActiveOpacity = props.activeOpacity
      const currentInactiveOpacity = props.inactiveOpacity
      const currentCellRadius = props.cellRadius
      const currentShowValues = props.showValues
      const formatter = props.valueFormatter
      nextTick(() => {
        const canvas = canvasRef.value
        const context = canvas?.getContext('2d')
        if (!canvas || !context) return
        const dpr = getHeatmapDevicePixelRatio()
        canvas.width = Math.max(0, Math.round(rect.width * dpr))
        canvas.height = Math.max(0, Math.round(rect.height * dpr))
        paintHeatmapCanvas(context, cellList, {
          width: rect.width,
          height: rect.height,
          dpr,
          cellRadius: currentCellRadius,
          showValues: currentShowValues,
          valueFormatter: formatter,
          activeIndex: currentActiveIndex,
          activeOpacity: currentActiveOpacity,
          inactiveOpacity: currentInactiveOpacity
        })
      })
    })

    const getCanvasPoint = (event: MouseEvent) => {
      const canvas = event.currentTarget as HTMLCanvasElement
      const bounds = canvas.getBoundingClientRect()
      const cssWidth = innerRect.value.width
      const cssHeight = innerRect.value.height
      const x = bounds.width > 0 ? ((event.clientX - bounds.left) / bounds.width) * cssWidth : 0
      const y = bounds.height > 0 ? ((event.clientY - bounds.top) / bounds.height) * cssHeight : 0
      return { x, y }
    }

    const handleCanvasMouseMove = (event: MouseEvent) => {
      const point = getCanvasPoint(event)
      const index = getPreparedHeatmapCellIndex(gridStride.value, point.x, point.y)
      if (index === null) {
        handleMouseLeave()
        return
      }
      handleMouseEnter(index, event)
      handleMouseMove(event)
    }

    const handleCanvasClick = (event: MouseEvent) => {
      const point = getCanvasPoint(event)
      const index = getPreparedHeatmapCellIndex(gridStride.value, point.x, point.y)
      if (index !== null) handleClick(index)
    }

    const handleCellKeyDown = (event: KeyboardEvent, index: number) => {
      if (isChartNavigationKey(event.key)) {
        event.preventDefault()
        const next = nextHeatmapCellIndex(index, event.key, layout.value.cols, layout.value.rows)
        focusedIndex.value = next
        if (!shouldRenderCanvas.value) {
          const node = (event.currentTarget as Element | null)?.parentElement?.querySelector(
            `[data-heatmap-cell][data-index="${next}"]`
          )
          if (node instanceof SVGElement) node.focus()
        }
        handleMouseEnter(next, event)
        return
      }
      handleKeyDown(event, index)
    }

    return () => {
      const pointerInteractive = interactive.value || props.showTooltip
      const rect = innerRect.value
      const currentLayout = layout.value
      const currentCells = currentLayout.cells
      const visualActive = currentCells.findIndex(
        (cell) =>
          cell.index === (focusedIndex.value ?? activeIndex.value ?? resolvedHoveredIndex.value)
      )

      const chart = h(
        ChartCanvas,
        {
          width: props.width,
          height: props.height,
          padding: props.padding,
          responsive: props.responsive,
          title: props.title,
          desc: props.desc,
          'aria-label': props.title ? undefined : labels.value.heatmapChartAriaLabel,
          onResolvedSizeChange
        },
        {
          default: () => {
            const xAxisLabels = currentLayout.xAxisLabels.map((label, i) =>
              h(
                'text',
                {
                  key: `x-${i}`,
                  x: label.x,
                  y: label.y,
                  class: chartAxisTickTextClasses,
                  'text-anchor': 'middle'
                },
                label.text
              )
            )
            const yAxisLabels = currentLayout.yAxisLabels.map((label, i) =>
              h(
                'text',
                {
                  key: `y-${i}`,
                  x: label.x,
                  y: label.y,
                  class: chartAxisTickTextClasses,
                  'text-anchor': direction.value === 'rtl' ? 'start' : 'end',
                  'dominant-baseline': 'middle'
                },
                label.text
              )
            )
            const cellElems = shouldRenderCanvas.value
              ? []
              : currentCells.flatMap((cell, visualIndex) => {
                  const opacity = getChartElementOpacity(cell.index, activeIndex.value, {
                    activeOpacity: props.activeOpacity,
                    inactiveOpacity: props.inactiveOpacity
                  })
                  const ariaLabel = formatHeatmapTooltip(
                    labels.value.heatmapTooltip,
                    cell,
                    formatValue(cell.value)
                  )
                  const elems = [
                    h('rect', {
                      key: `cell-${cell.index}`,
                      x: cell.x,
                      y: cell.y,
                      width: cell.w,
                      height: cell.h,
                      rx: props.cellRadius,
                      fill: cell.fill,
                      opacity,
                      'data-heatmap-cell': '',
                      'data-index': cell.index,
                      class: classNames(
                        interactive.value && 'cursor-pointer',
                        heatmapCellTransitionClasses
                      ),
                      tabindex: interactive.value
                        ? chartMarkTabIndex(visualIndex, visualActive < 0 ? null : visualActive)
                        : undefined,
                      role: interactive.value ? 'button' : undefined,
                      'aria-hidden': interactive.value ? undefined : true,
                      'aria-label': interactive.value ? ariaLabel : undefined,
                      onMouseenter: (e: MouseEvent) => handleMouseEnter(cell.index, e),
                      onMousemove: handleMouseMove,
                      onMouseleave: handleMouseLeave,
                      onFocus: interactive.value
                        ? (e: FocusEvent) => {
                            focusedIndex.value = cell.index
                            handleMouseEnter(cell.index, e)
                          }
                        : undefined,
                      onClick: () => handleClick(cell.index),
                      onKeydown: (e: KeyboardEvent) => handleCellKeyDown(e, cell.index)
                    })
                  ]
                  if (props.showValues && cell.value !== null) {
                    elems.push(
                      h(
                        'text',
                        {
                          key: `val-${cell.index}`,
                          x: cell.x + cell.w / 2,
                          y: cell.y + cell.h / 2,
                          fill: cell.labelFill,
                          class: 'text-[10px] pointer-events-none',
                          'text-anchor': 'middle',
                          'dominant-baseline': 'middle',
                          'aria-hidden': 'true'
                        },
                        formatValue(cell.value)
                      )
                    )
                  }
                  return elems
                })
            return [...xAxisLabels, ...yAxisLabels, ...cellElems]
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

      const canvas = shouldRenderCanvas.value
        ? h('canvas', {
            ref: canvasRef,
            class: classNames(interactive.value && 'cursor-pointer'),
            'data-chart-canvas': '',
            style: {
              position: 'absolute',
              left: `${rect.x}px`,
              top: `${rect.y}px`,
              width: `${rect.width}px`,
              height: `${rect.height}px`,
              pointerEvents: pointerInteractive ? 'auto' : 'none'
            },
            tabindex: interactive.value ? 0 : undefined,
            'aria-label': (() => {
              const cell = currentCells[Math.max(0, visualActive)] ?? currentCells[0]
              if (!cell) {
                return formatHeatmapSummary(
                  labels.value.heatmapSummary,
                  currentLayout.rows,
                  currentLayout.cols
                )
              }
              return formatHeatmapTooltip(
                labels.value.heatmapTooltip,
                cell,
                formatValue(cell.value)
              )
            })(),
            'data-heatmap-canvas': 'true',
            'data-heatmap-render-mode': resolvedRenderMode.value,
            onMousemove: pointerInteractive ? handleCanvasMouseMove : undefined,
            onMouseleave: pointerInteractive ? handleMouseLeave : undefined,
            onClick: interactive.value ? handleCanvasClick : undefined,
            onKeydown: interactive.value
              ? (event: KeyboardEvent) =>
                  handleCellKeyDown(
                    event,
                    visualActive < 0 ? 0 : (currentCells[visualActive]?.index ?? 0)
                  )
              : undefined
          })
        : null

      return h(
        'div',
        {
          ...attrs,
          class: getCartesianChartShellClasses({
            showLegend: false,
            responsive: props.responsive,
            className: classNames(coerceClassValue(attrs.class), props.className)
          })
        },
        [
          chart,
          canvas,
          shouldRenderCanvas.value
            ? h(
                'p',
                { class: 'sr-only' },
                formatHeatmapSummary(
                  labels.value.heatmapSummary,
                  currentLayout.rows,
                  currentLayout.cols
                )
              )
            : null,
          hiddenTable.value,
          tooltip,
          props.bind
            ? h('div', { 'data-tiger-calendar-axis': props.bind.calendar ? '' : undefined }, [
                renderHeatBind(
                  heatColorBand(
                    props.bind.minColor ?? '#e0f2fe',
                    props.bind.maxColor ?? '#0369a1'
                  ).map((stop) => ({ offset: String(stop.offset), color: stop.color })),
                  heatBandLabel(props.bind.value ?? null, props.bind.min ?? 0, props.bind.max ?? 1)
                ),
                ...(props.bind.calendar ?? []).map((tick, index) =>
                  h(
                    'time',
                    { key: index, dateTime: formatChartTimeTick(tick), 'data-calendar-tick': '' },
                    formatChartTimeTick(tick)
                  )
                )
              ])
            : null
        ]
      )
    }
  }
})

export default HeatmapChart
