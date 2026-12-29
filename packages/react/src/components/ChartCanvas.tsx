import React, { useEffect, useId, useMemo, useRef, useState } from 'react'
import {
  chartCanvasBaseClasses,
  chartCanvasHostClasses,
  classNames,
  CHART_SVG_ROLE,
  createChartResizeObserverController,
  DEFAULT_CHART_PADDING,
  DEFAULT_CHART_SIZE,
  getChartInnerRect,
  isChartPlotEmpty,
  resolveResponsiveChartSize,
  sanitizeChartSize,
  type ChartCanvasProps as CoreChartCanvasProps,
  type ChartCanvasRenderContext,
  type ChartCanvasSize,
  type ChartPadding
} from '@expcat/tigercat-core'

export interface ChartCanvasProps
  extends
    CoreChartCanvasProps,
    Omit<React.SVGAttributes<SVGSVGElement>, keyof CoreChartCanvasProps | 'children'> {
  padding?: ChartPadding
  children?: React.ReactNode | ((ctx: ChartCanvasRenderContext) => React.ReactNode)
}

export const ChartCanvas: React.FC<ChartCanvasProps> = ({
  width = DEFAULT_CHART_SIZE.width,
  height = DEFAULT_CHART_SIZE.height,
  responsive = true,
  padding = DEFAULT_CHART_PADDING,
  className,
  title,
  desc,
  children,
  onResolvedSizeChange,
  ...props
}) => {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const labelId = useId()
  const [observedSize, setObservedSize] = useState<ChartCanvasSize | null>(null)
  const lastReportedSizeRef = useRef<ChartCanvasSize | null>(null)
  const resizeControllerRef = useRef(
    createChartResizeObserverController({
      onSizeChange: setObservedSize
    })
  )
  const resolvedSize = useMemo(
    () => resolveResponsiveChartSize({ width, height }, responsive ? observedSize : null),
    [width, height, responsive, observedSize]
  )
  const innerRect = useMemo(
    () => getChartInnerRect(resolvedSize.width, resolvedSize.height, padding),
    [resolvedSize.width, resolvedSize.height, padding]
  )
  const svgClasses = useMemo(() => classNames(chartCanvasBaseClasses, className), [className])
  const anchorHeight = useMemo(() => sanitizeChartSize({ width, height }).height, [width, height])
  const svgStyle = useMemo(
    () =>
      responsive ? { ...props.style, position: 'absolute' as const, top: 0, left: 0 } : props.style,
    [responsive, props.style]
  )
  const titleId = title ? `${labelId}-title` : undefined
  const descId = desc ? `${labelId}-desc` : undefined
  const accessibleName = props['aria-label'] || title
  const plotReady = !isChartPlotEmpty(innerRect)

  useEffect(() => {
    const controller = resizeControllerRef.current
    if (!responsive) {
      controller.disconnect()
      setObservedSize(null)
      return undefined
    }

    const target = hostRef.current
    if (!target) return undefined

    controller.observe(target)
    return () => controller.disconnect()
  }, [responsive])

  useEffect(() => {
    if (!onResolvedSizeChange) return
    const prev = lastReportedSizeRef.current
    if (prev && prev.width === resolvedSize.width && prev.height === resolvedSize.height) {
      return
    }
    const nextSize = { width: resolvedSize.width, height: resolvedSize.height }
    lastReportedSizeRef.current = nextSize
    onResolvedSizeChange(nextSize)
  }, [resolvedSize.width, resolvedSize.height, onResolvedSizeChange])

  const content =
    typeof children === 'function'
      ? children({ innerRect, width: resolvedSize.width, height: resolvedSize.height })
      : children

  return (
    <div
      ref={hostRef}
      className={classNames(chartCanvasHostClasses, 'relative', responsive && 'h-full')}
      data-chart-canvas-host="">
      {responsive ? (
        <span
          aria-hidden="true"
          data-chart-canvas-anchor=""
          style={{
            display: 'block',
            width: 0,
            height: anchorHeight,
            maxHeight: '100%',
            visibility: 'hidden',
            pointerEvents: 'none'
          }}
        />
      ) : null}
      <svg
        {...props}
        width={resolvedSize.width}
        height={resolvedSize.height}
        viewBox={`0 0 ${resolvedSize.width} ${resolvedSize.height}`}
        className={svgClasses}
        style={svgStyle}
        role={CHART_SVG_ROLE}
        data-chart-canvas=""
        aria-label={accessibleName}
        aria-labelledby={titleId && !props['aria-label'] ? titleId : props['aria-labelledby']}
        aria-describedby={descId ?? props['aria-describedby']}
        data-chart-plot={plotReady ? 'ready' : 'empty'}>
        {title ? <title id={titleId}>{title}</title> : null}
        {desc ? <desc id={descId}>{desc}</desc> : null}
        {plotReady ? (
          <g transform={`translate(${innerRect.x}, ${innerRect.y})`}>{content}</g>
        ) : null}
      </svg>
    </div>
  )
}

export default ChartCanvas
