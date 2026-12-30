/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import React from 'react'
import { act, render } from '@testing-library/react'
import { AreaChart } from '@expcat/tigercat-react/AreaChart'
import { BarChart } from '@expcat/tigercat-react/BarChart'
import { FunnelChart } from '@expcat/tigercat-react/FunnelChart'
import { GaugeChart } from '@expcat/tigercat-react/GaugeChart'
import { HeatmapChart } from '@expcat/tigercat-react/HeatmapChart'
import { LineChart } from '@expcat/tigercat-react/LineChart'
import { PieChart } from '@expcat/tigercat-react/PieChart'
import { RadarChart } from '@expcat/tigercat-react/RadarChart'
import { ScatterChart } from '@expcat/tigercat-react/ScatterChart'
import { SunburstChart } from '@expcat/tigercat-react/SunburstChart'
import { TreeMapChart } from '@expcat/tigercat-react/TreeMapChart'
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
  ['AreaChart', () => <AreaChart data={xy} />],
  ['BarChart', () => <BarChart data={xy} />],
  ['FunnelChart', () => <FunnelChart data={labeled} />],
  ['GaugeChart', () => <GaugeChart value={50} animated={false} />],
  [
    'HeatmapChart',
    () => <HeatmapChart data={[{ x: 'A', y: 'One', value: 1 }]} xLabels={['A']} yLabels={['One']} />
  ],
  ['LineChart', () => <LineChart data={xy} />],
  ['PieChart', () => <PieChart data={labeled} />],
  [
    'RadarChart',
    () => (
      <RadarChart
        data={[
          { label: 'A', value: 10 },
          { label: 'B', value: 20 },
          { label: 'C', value: 30 }
        ]}
      />
    )
  ],
  [
    'ScatterChart',
    () => (
      <ScatterChart
        data={[
          { x: 1, y: 10 },
          { x: 2, y: 20 }
        ]}
      />
    )
  ],
  ['SunburstChart', () => <SunburstChart data={labeled} />],
  ['TreeMapChart', () => <TreeMapChart data={labeled} />]
] as const

describe('chart responsive defaults', () => {
  afterEach(() => {
    MockResizeObserver.reset()
    vi.unstubAllGlobals()
  })

  it.each(charts)(
    '%s follows the observed container size when responsive is omitted',
    (_name, chart) => {
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const frames = installFrameScheduler()
      const { container, unmount } = render(chart())
      const svg = container.querySelector('svg[data-chart-canvas]')
      expect(svg).not.toBeNull()
      expect(MockResizeObserver.instances).toHaveLength(1)
      const observer = MockResizeObserver.instances[0]
      const host = container.querySelector('[data-chart-canvas-host]')
      expect(observer.observe).toHaveBeenCalledWith(host)

      act(() => {
        observer.trigger(480, 260)
        frames.flush()
      })
      expect(svg).toHaveAttribute('viewBox', '0 0 480 260')
      expect(svg).toHaveAttribute('width', '480')
      expect(svg).toHaveAttribute('height', '260')

      act(() => {
        observer.trigger(560, 300)
        frames.flush()
      })
      expect(svg).toHaveAttribute('viewBox', '0 0 560 300')
      expect(svg).toHaveAttribute('width', '560')
      expect(svg).toHaveAttribute('height', '300')
      unmount()
      expect(observer.disconnect).toHaveBeenCalledTimes(1)
    }
  )
})
