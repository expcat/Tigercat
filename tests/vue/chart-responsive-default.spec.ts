/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { render } from '@testing-library/vue'
import { h, nextTick } from 'vue'
import { AreaChart } from '@expcat/tigercat-vue/AreaChart'
import { BarChart } from '@expcat/tigercat-vue/BarChart'
import { FunnelChart } from '@expcat/tigercat-vue/FunnelChart'
import { GaugeChart } from '@expcat/tigercat-vue/GaugeChart'
import { HeatmapChart } from '@expcat/tigercat-vue/HeatmapChart'
import { LineChart } from '@expcat/tigercat-vue/LineChart'
import { PieChart } from '@expcat/tigercat-vue/PieChart'
import { RadarChart } from '@expcat/tigercat-vue/RadarChart'
import { ScatterChart } from '@expcat/tigercat-vue/ScatterChart'
import { SunburstChart } from '@expcat/tigercat-vue/SunburstChart'
import { TreeMapChart } from '@expcat/tigercat-vue/TreeMapChart'
import { MockResizeObserver } from '../utils/mock-observers'
import { installFrameScheduler } from '../utils/frame-scheduler'

const xy = [
  { x: 'A', y: 10 },
  { x: 'B', y: 20 }
]
const labeled = [
  { label: 'A', value: 20 },
  { label: 'B', value: 10 }
]
const charts = [
  ['AreaChart', () => h(AreaChart, { data: xy })],
  ['BarChart', () => h(BarChart, { data: xy })],
  ['FunnelChart', () => h(FunnelChart, { data: labeled })],
  ['GaugeChart', () => h(GaugeChart, { value: 50, animated: false })],
  [
    'HeatmapChart',
    () =>
      h(HeatmapChart, { data: [{ x: 'A', y: 'One', value: 1 }], xLabels: ['A'], yLabels: ['One'] })
  ],
  ['LineChart', () => h(LineChart, { data: xy })],
  ['PieChart', () => h(PieChart, { data: labeled })],
  [
    'RadarChart',
    () =>
      h(RadarChart, {
        data: [
          { label: 'A', value: 10 },
          { label: 'B', value: 20 },
          { label: 'C', value: 30 }
        ]
      })
  ],
  [
    'ScatterChart',
    () =>
      h(ScatterChart, {
        data: [
          { x: 1, y: 10 },
          { x: 2, y: 20 }
        ]
      })
  ],
  ['SunburstChart', () => h(SunburstChart, { data: labeled })],
  ['TreeMapChart', () => h(TreeMapChart, { data: labeled })]
] as const

describe('chart responsive defaults', () => {
  afterEach(() => {
    MockResizeObserver.reset()
    vi.unstubAllGlobals()
  })

  it.each(charts)(
    '%s follows the observed container size when responsive is omitted',
    async (_name, chart) => {
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const frames = installFrameScheduler()
      const { container, unmount } = render({ render: chart })
      const svg = container.querySelector('svg[data-chart-canvas]')
      expect(svg).not.toBeNull()
      expect(MockResizeObserver.instances).toHaveLength(1)
      const observer = MockResizeObserver.instances[0]
      const host = container.querySelector('[data-chart-canvas-host]')
      expect(observer.observe).toHaveBeenCalledWith(host)

      observer.trigger(480, 260)
      frames.flush()
      await nextTick()
      expect(svg).toHaveAttribute('viewBox', '0 0 480 260')
      expect(svg).toHaveAttribute('width', '480')
      expect(svg).toHaveAttribute('height', '260')

      observer.trigger(560, 300)
      frames.flush()
      await nextTick()
      expect(svg).toHaveAttribute('viewBox', '0 0 560 300')
      expect(svg).toHaveAttribute('width', '560')
      expect(svg).toHaveAttribute('height', '300')
      unmount()
      expect(observer.disconnect).toHaveBeenCalledTimes(1)
    }
  )
})
