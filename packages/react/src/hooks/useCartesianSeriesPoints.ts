import { useCallback, useEffect, useRef, useState } from 'react'
import {
  chartPointerRemainsInside,
  createChartFrameCoalescer,
  findNearestSeriesPoint,
  isChartNavigationKey,
  mapPointerToPlotPoint,
  nextChartPointRef,
  queryChartPointElement,
  type ChartPointRef
} from '@expcat/tigercat-core'

export interface UseCartesianSeriesPointsOptions<T> {
  showTooltip: boolean
  hoverable: boolean
  innerRect: { width: number; height: number }
  getSeriesPoints: () => Array<{ points: Array<{ x: number; y: number; pointIndex: number }> }>
  isSeriesHidden: (seriesIndex: number) => boolean
  getDatum: (seriesIndex: number, pointIndex: number) => T | undefined
  getSeriesKeys: () => string[]
  getFlatPoints: () => ChartPointRef[]
  onPointHover?: (seriesIndex: number | null, pointIndex: number | null, datum: T | null) => void
  onPointActivate: (seriesIndex: number, pointIndex: number) => void
}

export function useCartesianSeriesPoints<T>({
  showTooltip,
  hoverable,
  innerRect,
  getSeriesPoints,
  isSeriesHidden,
  getDatum,
  getSeriesKeys,
  getFlatPoints,
  onPointHover,
  onPointActivate
}: UseCartesianSeriesPointsOptions<T>) {
  const [hoveredPointInfo, setHoveredPointInfo] = useState<ChartPointRef | null>(null)
  const [tooltipPosition, setTooltipPosition] = useState({ x: 0, y: 0 })
  const trackHover = showTooltip || hoverable
  const scanRef = useRef({ getSeriesPoints, isSeriesHidden, getDatum, hoverable, onPointHover })
  scanRef.current = { getSeriesPoints, isSeriesHidden, getDatum, hoverable, onPointHover }
  const [plotScan] = useState(() =>
    createChartFrameCoalescer<{ x: number; y: number; clientX: number; clientY: number }>({
      onFrame: (sample) => {
        const current = scanRef.current
        const laidOutSeries = current.getSeriesPoints()
        const nearest = findNearestSeriesPoint(
          laidOutSeries.map((sd, index) => (current.isSeriesHidden(index) ? [] : sd.points)),
          sample.x,
          sample.y
        )
        if (!nearest) return
        // The scan position indexes the laid-out point array; map it back to
        // the original data index carried by the laid-out point.
        const point = laidOutSeries[nearest.seriesIndex]?.points[nearest.pointIndex]
        if (!point) return
        setHoveredPointInfo({ seriesIndex: nearest.seriesIndex, pointIndex: point.pointIndex })
        setTooltipPosition({ x: sample.clientX, y: sample.clientY })
        if (current.hoverable) {
          current.onPointHover?.(
            nearest.seriesIndex,
            point.pointIndex,
            current.getDatum(nearest.seriesIndex, point.pointIndex) ?? null
          )
        }
      }
    })
  )

  const handlePointMouseEnter = useCallback(
    (seriesIndex: number, pointIndex: number, event: React.MouseEvent) => {
      if (isSeriesHidden(seriesIndex)) return
      setHoveredPointInfo({ seriesIndex, pointIndex })
      setTooltipPosition({ x: event.clientX, y: event.clientY })
      if (hoverable) {
        onPointHover?.(seriesIndex, pointIndex, getDatum(seriesIndex, pointIndex) ?? null)
      }
    },
    [getDatum, hoverable, onPointHover, isSeriesHidden]
  )

  const handlePointMouseMove = useCallback((event: React.MouseEvent) => {
    setTooltipPosition({ x: event.clientX, y: event.clientY })
  }, [])

  // The plot group owns pointer exit, including moves to an axis in the same SVG.
  // Only focus changes between points should keep the current tooltip alive.
  const handlePlotMouseLeave = useCallback(() => {
    plotScan.cancel()
    setHoveredPointInfo(null)
    if (hoverable) {
      onPointHover?.(null, null, null)
    }
  }, [hoverable, onPointHover, plotScan])

  const handlePointBlur = useCallback(
    (event: React.FocusEvent) => {
      if (!chartPointerRemainsInside(event.currentTarget, event.relatedTarget))
        handlePlotMouseLeave()
    },
    [handlePlotMouseLeave]
  )

  const showPointTooltipFromElement = useCallback(
    (el: SVGElement, seriesIndex: number, pointIndex: number) => {
      if (!trackHover || isSeriesHidden(seriesIndex)) return
      const rect = el.getBoundingClientRect()
      setHoveredPointInfo({ seriesIndex, pointIndex })
      setTooltipPosition({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 })
      onPointHover?.(seriesIndex, pointIndex, getDatum(seriesIndex, pointIndex) ?? null)
    },
    [getDatum, onPointHover, trackHover, isSeriesHidden]
  )

  const handlePlotMouseMove = useCallback(
    (event: React.MouseEvent<SVGElement>) => {
      if (!trackHover) return
      // Anchor the coordinate mapping to the background hit rect (the exact
      // plot area); the handler itself lives on the plot group so marks bubble.
      const anchor = event.currentTarget.querySelector('[data-plot-hit]') ?? event.currentTarget
      const mapped = mapPointerToPlotPoint(
        event.clientX,
        event.clientY,
        anchor.getBoundingClientRect(),
        innerRect
      )
      if (!mapped) return
      plotScan.schedule({
        x: mapped.x,
        y: mapped.y,
        clientX: event.clientX,
        clientY: event.clientY
      })
    },
    [innerRect, plotScan, trackHover]
  )

  useEffect(() => () => plotScan.cancel(), [plotScan])

  const handlePointKeydown = useCallback(
    (event: React.KeyboardEvent<SVGElement>, seriesIndex: number, pointIndex: number) => {
      if (isSeriesHidden(seriesIndex)) return
      if (isChartNavigationKey(event.key)) {
        event.preventDefault()
        const next = nextChartPointRef({ seriesIndex, pointIndex }, event.key, getFlatPoints())
        if (!next) return
        queryChartPointElement(
          event.currentTarget.ownerSVGElement,
          getSeriesKeys()[next.seriesIndex],
          next.pointIndex
        )?.focus()
        setHoveredPointInfo(next)
        return
      }
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        event.stopPropagation()
        onPointActivate(seriesIndex, pointIndex)
      } else if (event.key === 'Escape' && trackHover) {
        handlePlotMouseLeave()
      }
    },
    [
      getFlatPoints,
      getSeriesKeys,
      handlePlotMouseLeave,
      onPointActivate,
      trackHover,
      isSeriesHidden
    ]
  )

  return {
    hoveredPointInfo:
      hoveredPointInfo && !isSeriesHidden(hoveredPointInfo.seriesIndex) ? hoveredPointInfo : null,
    tooltipPosition,
    handlePointMouseEnter,
    handlePointMouseMove,
    handlePlotMouseLeave,
    handlePointBlur,
    showPointTooltipFromElement,
    handlePlotMouseMove,
    handlePointKeydown
  }
}
