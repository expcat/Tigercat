import { useRef, type HTMLAttributes, type ReactElement } from 'react'
import {
  downloadChartSvg,
  getChartLabels,
  mergeTigerLocale,
  resolveButtonClasses,
  layoutWaterfall,
  type WaterfallChartProps as CoreWaterfallChartProps,
  type WaterfallDatum
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { ChartCanvas } from './ChartCanvas'
import { isSVGSVGElementOfAnyRealm } from '../utils/node-realm'

export interface WaterfallChartProps
  extends
    CoreWaterfallChartProps,
    Omit<HTMLAttributes<HTMLDivElement>, keyof CoreWaterfallChartProps> {}

const KIND_COLOR: Record<WaterfallDatum['kind'], string> = {
  increase: 'var(--tiger-success, #16a34a)',
  decrease: 'var(--tiger-error, #dc2626)',
  total: 'var(--tiger-text-secondary, #64748b)'
}

export function WaterfallChart({
  data,
  width = 480,
  height = 280,
  padding = 24,
  colors,
  title,
  desc,
  locale,
  labels: labelsOverride,
  className,
  responsive = true,
  ...rest
}: WaterfallChartProps): ReactElement {
  const config = useTigerConfig()
  const mergedLocale = mergeTigerLocale(config.locale, locale)
  const labels = getChartLabels(mergedLocale, labelsOverride)
  const hostRef = useRef<HTMLDivElement>(null)
  const laid = layoutWaterfall(data)
  let min = 0
  let max = 1
  for (const bar of laid) {
    min = Math.min(min, bar.y0, bar.y1)
    max = Math.max(max, bar.y0, bar.y1)
  }
  const span = max - min || 1
  const exportChart = () => {
    const svg = hostRef.current?.querySelector('svg')
    if (isSVGSVGElementOfAnyRealm(svg)) downloadChartSvg(svg, 'waterfall')
  }
  return (
    <div {...rest} ref={hostRef} className={className}>
      <button
        type="button"
        className={resolveButtonClasses({ variant: 'outline', size: 'sm' })}
        onClick={exportChart}>
        {labels.exportText}
      </button>
      <ChartCanvas
        width={width}
        height={height}
        title={title}
        desc={desc}
        aria-label={rest['aria-label'] || (title ? undefined : labels.waterfallChartAriaLabel)}
        responsive={responsive}
        padding={padding}>
        {(ctx) => {
          const band = laid.length > 0 ? ctx.innerRect.width / laid.length : 0
          return laid.map((bar) => {
            const topValue = Math.max(bar.y0, bar.y1)
            const bottomValue = Math.min(bar.y0, bar.y1)
            const y = ((max - topValue) / span) * ctx.innerRect.height
            const barHeight = Math.max(1, ((topValue - bottomValue) / span) * ctx.innerRect.height)
            return (
              <rect
                key={bar.index}
                data-waterfall-bar={bar.kind}
                role="img"
                aria-label={bar.label}
                x={bar.index * band + 2}
                y={y}
                width={Math.max(1, band - 4)}
                height={barHeight}
                fill={colors?.[bar.kind] ?? KIND_COLOR[bar.kind]}
              />
            )
          })
        }}
      </ChartCanvas>
    </div>
  )
}
