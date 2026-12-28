import { describe, expect, it, vi } from 'vitest'
import {
  createBandScale,
  createLinearScale,
  createPointScale,
  flattenChartPoints,
  formatChartTemplate,
  getBarValueLabelY,
  getScatterPointPath,
  isNumericChartDomain,
  mapPointerToPlotPoint,
  resolveCartesianSeriesScales,
  PIE_OUTSIDE_RADIUS_RATIO,
  layoutAreaSeries,
  layoutBarRects,
  layoutLineSeries,
  layoutPieSlices,
  layoutRadar,
  layoutScatterPoints,
  resolvePieRadii,
  chartMarkTabIndex,
  nextChartPointRef,
  nextChartRovingIndex,
  nextChartTreeRovingIndex,
  nextTreeMapNodeIndex,
  reverseSvgPath,
  scatterPointDisplayLabel,
  stackSeriesData
} from '@expcat/tigercat-core'

describe('layoutBarRects', () => {
  const xScale = createBandScale(['A', 'B'], [0, 100], { paddingInner: 0.2, paddingOuter: 0.1 })
  const yScale = createLinearScale([-10, 20], [100, 0])

  it('lays out positive and negative bars from the zero baseline', () => {
    const bars = layoutBarRects(
      [
        { x: 'A', y: 10 },
        { x: 'B', y: -10 }
      ],
      xScale,
      yScale,
      { palette: ['#111'], innerWidth: 100 }
    )

    expect(bars).toHaveLength(2)
    expect(bars[0].negative).toBe(false)
    expect(bars[0].y).toBeLessThan(yScale.map(0))
    expect(bars[1].negative).toBe(true)
    expect(bars[1].y).toBe(yScale.map(0))
    expect(bars[1].y + bars[1].height).toBeGreaterThan(yScale.map(0))
  })

  it('skips non-finite y and groups duplicate category x', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const bars = layoutBarRects(
      [
        { x: 'A', y: 10 },
        { x: 'A', y: 4 },
        { x: 'B', y: Number.NaN }
      ],
      xScale,
      yScale,
      { palette: ['#111'], innerWidth: 100 }
    )

    expect(bars).toHaveLength(2)
    expect(bars.map((bar) => bar.datum.y)).toEqual([10, 4])
    warn.mockRestore()
  })

  it('clamps barMaxWidth and applies barMinHeight', () => {
    const bars = layoutBarRects([{ x: 'A', y: 0.1 }], xScale, yScale, {
      palette: ['#111'],
      innerWidth: 100,
      barMaxWidth: 8,
      barMinHeight: 6
    })

    expect(bars[0].width).toBeLessThanOrEqual(8)
    expect(bars[0].height).toBeGreaterThanOrEqual(6)
  })

  it('keeps exact-zero bars in the hit order when min height is off', () => {
    const bars = layoutBarRects([{ x: 'A', y: 0 }], xScale, yScale, {
      palette: ['#111'],
      innerWidth: 100
    })
    expect(bars).toHaveLength(1)
    expect(bars[0].height).toBe(0)
  })
})

describe('getBarValueLabelY', () => {
  it('places a negative top label below the bar', () => {
    expect(getBarValueLabelY(50, 20, 'top', 8, { negative: true })).toBe(78)
  })
})

describe('layoutLineSeries', () => {
  it.each([false, true])('lets series area options override chart showArea=%s', (showArea) => {
    const series = layoutLineSeries(
      [true, false, undefined].map((showArea) => ({
        showArea,
        areaOpacity: showArea ? 0.9 : undefined,
        data: [
          { x: 'A', y: 30 },
          { x: 'B', y: 40 }
        ]
      })),
      createPointScale(['A', 'B'], [0, 100], { padding: 0 }),
      createLinearScale([0, 40], [80, 0]),
      {
        curve: 'linear',
        palette: ['#111'],
        activeIndex: null,
        showArea,
        areaOpacity: 0.2,
        strokeWidth: 2,
        showPoints: true,
        pointSize: 4,
        pointHollow: false
      }
    )
    expect(series.map((item) => item.showArea)).toEqual([true, false, showArea])
    expect(series.map((item) => item.areaOpacity)).toEqual([0.9, 0, showArea ? 0.2 : 0])
    expect(series[0].areaPath).not.toBe('')
    expect(series[1].areaPath).toBe('')
  })

  it('uses yScale.map(0) as the area baseline, not the plot bottom', () => {
    const xScale = createPointScale(['A', 'B'], [0, 100], { padding: 0 })
    const yScale = createLinearScale([30, 40], [80, 0])
    const [series] = layoutLineSeries(
      [
        {
          data: [
            { x: 'A', y: 30 },
            { x: 'B', y: 40 }
          ]
        }
      ],
      xScale,
      yScale,
      {
        curve: 'linear',
        palette: ['#111'],
        activeIndex: null,
        showArea: true,
        areaOpacity: 0.2,
        strokeWidth: 2,
        showPoints: true,
        pointSize: 4,
        pointHollow: false
      }
    )

    const baseline = yScale.map(0)
    expect(series.areaPath).toContain(`L ${series.points[1].x} ${baseline}`)
    expect(series.areaPath).not.toContain(' L 100 80')
  })

  it('sorts numeric x before connecting the line', () => {
    const xScale = createLinearScale([1, 3], [0, 100])
    const yScale = createLinearScale([0, 10], [50, 0])
    const [series] = layoutLineSeries(
      [
        {
          data: [
            { x: 3, y: 1 },
            { x: 1, y: 2 },
            { x: 2, y: 3 }
          ]
        }
      ],
      xScale,
      yScale,
      {
        curve: 'linear',
        palette: ['#111'],
        activeIndex: null,
        showArea: false,
        areaOpacity: 0.2,
        strokeWidth: 2,
        showPoints: true,
        pointSize: 4,
        pointHollow: false
      }
    )

    expect(series.points.map((point) => point.datum.x)).toEqual([1, 2, 3])
  })
})

describe('layoutAreaSeries', () => {
  it('reuses the previous top path as the next bottom seam for monotone stacks', () => {
    const xScale = createPointScale(['A', 'B', 'C'], [0, 100], { padding: 0 })
    const yScale = createLinearScale([0, 20], [100, 0])
    const series = [
      {
        data: [
          { x: 'A', y: 4 },
          { x: 'B', y: 8 },
          { x: 'C', y: 3 }
        ]
      },
      {
        data: [
          { x: 'A', y: 2 },
          { x: 'B', y: 5 },
          { x: 'C', y: 6 }
        ]
      }
    ]
    const stacked = stackSeriesData(series.map((item) => item.data))
    const laidOut = layoutAreaSeries(series, xScale, yScale, {
      curve: 'monotone',
      palette: ['#111', '#222'],
      activeIndex: null,
      showArea: true,
      areaOpacity: 0.2,
      strokeWidth: 2,
      showPoints: false,
      pointSize: 4,
      pointHollow: false,
      stacked: true,
      fillOpacity: 0.2,
      stackedData: stacked
    })

    const reversedLowerTop = reverseSvgPath(laidOut[0].linePath).replace(/^M/, 'L')
    expect(laidOut[1].areaPath).toContain(reversedLowerTop)
  })

  it('keeps only real datums as interactive points in sparse stacks', () => {
    const xScale = createPointScale(['A', 'B', 'C'], [0, 100], { padding: 0 })
    const yScale = createLinearScale([0, 20], [100, 0])
    const series = [
      {
        data: [
          { x: 'A', y: 4 },
          { x: 'B', y: 8 },
          { x: 'C', y: 3 }
        ]
      },
      {
        data: [
          { x: 'A', y: 2 },
          { x: 'C', y: 6 }
        ]
      }
    ]
    const stacked = stackSeriesData(series.map((item) => item.data))
    const laidOut = layoutAreaSeries(series, xScale, yScale, {
      curve: 'linear',
      palette: ['#111', '#222'],
      activeIndex: null,
      showArea: true,
      areaOpacity: 0.2,
      strokeWidth: 2,
      showPoints: true,
      pointSize: 4,
      pointHollow: false,
      stacked: true,
      fillOpacity: 0.2,
      stackedData: stacked
    })

    // Synthetic zero-fill slots align the band geometry but never become
    // interactive points; pointIndex is the datum's original series index.
    expect(laidOut[1].points).toHaveLength(2)
    expect(laidOut[1].points[0].datum).toBe(series[1].data[0])
    expect(laidOut[1].points[1].datum).toBe(series[1].data[1])
    expect(laidOut[1].points.map((point) => point.pointIndex)).toEqual([0, 1])
  })

  it('makes mixed-type x datums interactive at the shared stacked column', () => {
    const xScale = createPointScale(['1'], [0, 100], { padding: 0 })
    const yScale = createLinearScale([0, 10], [100, 0])
    const series = [{ data: [{ x: 1, y: 2 }] }, { data: [{ x: '1', y: 3 }] }]
    const stacked = stackSeriesData(series.map((item) => item.data))
    const laidOut = layoutAreaSeries(series, xScale, yScale, {
      curve: 'linear',
      palette: ['#111', '#222'],
      activeIndex: null,
      showArea: true,
      areaOpacity: 0.2,
      strokeWidth: 2,
      showPoints: true,
      pointSize: 4,
      pointHollow: false,
      stacked: true,
      fillOpacity: 0.2,
      stackedData: stacked
    })

    expect(laidOut[1].points).toHaveLength(1)
    expect(laidOut[1].points[0].datum).toBe(series[1].data[0])
    expect(laidOut[1].points[0].pointIndex).toBe(0)
    expect(laidOut[1].points[0].x).toBe(laidOut[0].points[0].x)
  })

  it('closes a plain area with the same top edge as its line', () => {
    const xScale = createPointScale(['A', 'B', 'C'], [0, 100], { padding: 0 })
    const yScale = createLinearScale([0, 20], [100, 0])
    const [series] = layoutAreaSeries(
      [
        {
          data: [
            { x: 'A', y: 4 },
            { x: 'B', y: 8 },
            { x: 'C', y: 3 }
          ]
        }
      ],
      xScale,
      yScale,
      {
        curve: 'monotone',
        palette: ['#111'],
        activeIndex: null,
        showArea: true,
        areaOpacity: 0.2,
        strokeWidth: 2,
        showPoints: false,
        pointSize: 4,
        pointHollow: false,
        fillOpacity: 0.2
      }
    )

    const baseline = yScale.map(0)
    const first = series.points[0]
    const last = series.points[series.points.length - 1]
    const closed = `${series.linePath} L ${last.x} ${baseline} L ${first.x} ${baseline} Z`
    expect(series.areaPath).toBe(closed)
  })
})

describe('stackSeriesData', () => {
  it('aligns missing x to zero and stacks negatives separately', () => {
    const stacked = stackSeriesData([
      [
        { x: 'Jan', y: 2 },
        { x: 'Feb', y: 4 }
      ],
      [
        { x: 'Jan', y: 3 },
        { x: 'Mar', y: -1 }
      ]
    ])

    expect(stacked[0].map((item) => item.original.x)).toEqual(['Jan', 'Feb', 'Mar'])
    expect(stacked[1][0]).toEqual({ original: { x: 'Jan', y: 3 }, y0: 2, y1: 5 })
    expect(stacked[1][2]).toEqual({ original: { x: 'Mar', y: -1 }, y0: 0, y1: -1 })
  })
})

describe('layoutScatterPoints', () => {
  const xScale = createLinearScale([0, 10], [0, 100])
  const yScale = createLinearScale([0, 10], [100, 0])

  it('skips non-finite coordinates and maps sizeScale to a clamped radius', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const points = layoutScatterPoints(
      [
        { x: 1, y: 2, size: 10, color: '#123' },
        { x: Number.NaN, y: 2 },
        { x: 4, y: 5, size: 1000 }
      ],
      xScale,
      yScale,
      {
        pointSize: 6,
        pointStyle: 'circle',
        palette: ['#000'],
        activeIndex: null,
        hoveredIndex: null,
        sizeScale: { minRadius: 4, maxRadius: 12 }
      }
    )

    expect(points).toHaveLength(2)
    expect(points[0].r).toBe(4)
    expect(points[1].r).toBe(12)
    expect(points[0].color).toBe('#123')
    warn.mockRestore()
  })

  it('keeps item.color when gradient ids are per-point', () => {
    const points = layoutScatterPoints([{ x: 1, y: 2, color: '#abc' }], xScale, yScale, {
      pointSize: 6,
      pointStyle: 'diamond',
      palette: ['#000'],
      activeIndex: null,
      hoveredIndex: null,
      gradient: true,
      gradientPrefix: 'tiger-scatter-grad-1'
    })

    expect(points[0].fill).toBe('url(#tiger-scatter-grad-1-0)')
    expect(points[0].color).toBe('#abc')
    expect(points[0].d).toBe(getScatterPointPath('diamond', 6))
  })

  it('computes a finite size domain for 1,000,000 sized points', () => {
    const count = 1_000_000
    const data = Array.from({ length: count }, (_, i) => ({
      x: i % 10,
      y: (i * 3) % 10,
      size: i === 0 ? 2 : i === count - 1 ? 80 : 10
    }))

    const points = layoutScatterPoints(data, xScale, yScale, {
      pointSize: 6,
      pointStyle: 'circle',
      palette: ['#000'],
      activeIndex: null,
      hoveredIndex: null,
      sizeScale: { minRadius: 3, maxRadius: 15 }
    })

    expect(points).toHaveLength(count)
    expect(points[0].r).toBe(3)
    expect(points[count - 1].r).toBe(15)
    expect(points[Math.floor(count / 2)].r).toBeCloseTo(3 + (8 / 78) * 12, 10)
    expect(points.every((point) => Number.isFinite(point.r))).toBe(true)
  })
})

describe('formatChartTemplate', () => {
  it('substitutes named placeholders', () => {
    expect(formatChartTemplate('Point {index}: ({x}, {y})', { index: 1, x: 2, y: 3 })).toBe(
      'Point 1: (2, 3)'
    )
  })
})

describe('resolveCartesianSeriesScales', () => {
  it('builds linear x and y when x is numeric', () => {
    const { xScale, yScale } = resolveCartesianSeriesScales({
      xValues: [0, 10],
      yValues: [2, 8],
      innerWidth: 100,
      innerHeight: 50,
      includeZero: false
    })
    expect(xScale.type).toBe('linear')
    expect(yScale.type).toBe('linear')
    expect(xScale.map(0)).toBe(0)
    expect(xScale.map(10)).toBe(100)
    expect(yScale.map(2)).toBe(50)
    expect(yScale.map(8)).toBe(0)
  })

  it('uses a point scale for categorical x and respects includeZero on y', () => {
    const { xScale, yScale } = resolveCartesianSeriesScales({
      xValues: ['a', 'b'],
      yValues: [4, 8],
      innerWidth: 100,
      innerHeight: 40,
      includeZero: true
    })
    expect(xScale.type).toBe('point')
    expect(yScale.domain[0]).toBe(0)
  })

  it('keeps explicit scales', () => {
    const xScale = createLinearScale([0, 1], [0, 10])
    const yScale = createLinearScale([0, 1], [10, 0])
    const resolved = resolveCartesianSeriesScales({
      xValues: [0, 1],
      yValues: [0, 1],
      innerWidth: 100,
      innerHeight: 100,
      xScale,
      yScale,
      includeZero: false
    })
    expect(resolved.xScale).toBe(xScale)
    expect(resolved.yScale).toBe(yScale)
  })
})

describe('mapPointerToPlotPoint', () => {
  it('maps a pointer into inner plot coordinates', () => {
    expect(
      mapPointerToPlotPoint(
        25,
        15,
        { left: 5, top: 5, width: 40, height: 20 },
        { width: 80, height: 40 }
      )
    ).toEqual({ x: 40, y: 20 })
  })

  it('returns null for a zero-size target', () => {
    expect(
      mapPointerToPlotPoint(0, 0, { left: 0, top: 0, width: 0, height: 0 }, { width: 0, height: 0 })
    ).toBeNull()
  })
})

describe('chart point roving', () => {
  it('keeps one tab stop across series and moves with arrows', () => {
    const flat = flattenChartPoints([
      {
        seriesIndex: 0,
        points: [{ pointIndex: 0 }, { pointIndex: 1 }]
      },
      {
        seriesIndex: 1,
        points: [{ pointIndex: 0 }]
      }
    ])
    expect(isNumericChartDomain([])).toBe(false)
    expect(nextChartPointRef({ seriesIndex: 0, pointIndex: 1 }, 'ArrowRight', flat)).toEqual({
      seriesIndex: 1,
      pointIndex: 0
    })
  })

  it('uses visible mark indexes for the tab stop and arrows', () => {
    const visibleIndexes = new Set([1, 4])
    expect(chartMarkTabIndex(1, 0, visibleIndexes)).toBe(0)
    expect(chartMarkTabIndex(4, 0, visibleIndexes)).toBe(-1)
    expect(chartMarkTabIndex(4, 4, visibleIndexes)).toBe(0)
    expect(nextChartRovingIndex(1, 'ArrowRight', visibleIndexes)).toBe(4)
    expect(nextChartRovingIndex(0, 'ArrowRight', visibleIndexes)).toBe(1)
    expect(nextChartRovingIndex(0, 'ArrowRight', new Set<number>())).toBeUndefined()

    const visibleNodes = [
      { index: 4, parentIndex: null, x: 0, y: 0, w: 10, h: 10 },
      { index: 5, parentIndex: 4, x: 2, y: 2, w: 6, h: 6 }
    ]
    expect(nextChartTreeRovingIndex(4, 'ArrowDown', visibleNodes, nextTreeMapNodeIndex)).toBe(5)
    expect(nextChartTreeRovingIndex(5, 'ArrowUp', visibleNodes, nextTreeMapNodeIndex)).toBe(4)
  })
})

describe('scatterPointDisplayLabel', () => {
  it('uses the locale template when the datum has no label', () => {
    expect(scatterPointDisplayLabel({ x: 10, y: 20 }, 0, 'Point {index}: ({x}, {y})')).toBe(
      'Point 1: (10, 20)'
    )
    expect(
      scatterPointDisplayLabel({ x: 10, y: 20, label: 'East' }, 0, 'Point {index}: ({x}, {y})')
    ).toBe('East')
  })
})

describe('layoutPieSlices', () => {
  const palette = ['#111', '#222', '#333']

  it('assigns proportional angles and skips non-positive values', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const slices = layoutPieSlices(
      [{ value: 1 }, { value: 0 }, { value: Number.NaN }, { value: -4 }, { value: 3 }],
      {
        cx: 50,
        cy: 50,
        innerRadius: 0,
        outerRadius: 40,
        startAngle: 0,
        endAngle: Math.PI * 2,
        padAngle: 0,
        palette
      }
    )
    expect(slices).toHaveLength(2)
    expect(slices[0].index).toBe(0)
    expect(slices[1].index).toBe(4)
    const a0 = slices[0].endAngle - slices[0].startAngle
    const a1 = slices[1].endAngle - slices[1].startAngle
    expect(a1).toBeCloseTo(a0 * 3, 5)
    expect(slices.every((slice) => slice.path && !slice.path.includes('NaN'))).toBe(true)
    warn.mockRestore()
  })

  it('draws a full circle with two half-arcs instead of a hairline gap', () => {
    const slices = layoutPieSlices([{ value: 10 }], {
      cx: 50,
      cy: 50,
      innerRadius: 0,
      outerRadius: 40,
      startAngle: 0,
      endAngle: Math.PI * 2,
      padAngle: 0,
      palette
    })
    expect(slices).toHaveLength(1)
    expect(slices[0].path.split(' A ').length).toBeGreaterThan(2)
    expect(slices[0].path).not.toContain('0.0001')
  })

  it('shrinks the default outer radius for outside labels', () => {
    const radii = resolvePieRadii({
      innerWidth: 200,
      innerHeight: 200,
      labelPosition: 'outside',
      innerRadiusRatio: 0.6
    })
    expect(radii.outerRadius).toBeCloseTo(100 * PIE_OUTSIDE_RADIUS_RATIO, 5)
    expect(radii.innerRadius).toBeCloseTo(radii.outerRadius * 0.6, 5)
    expect(radii.innerRadius).toBeLessThan(radii.outerRadius * 0.72)
  })
})

describe('layoutRadar', () => {
  it('shares one angular domain across uneven series', () => {
    const laid = layoutRadar(
      [
        {
          name: 'A',
          data: [
            { value: 1, label: 'N' },
            { value: 2, label: 'E' },
            { value: 3, label: 'S' },
            { value: 4, label: 'W' },
            { value: 5, label: 'C' }
          ]
        },
        {
          name: 'B',
          data: [
            { value: 2, label: 'N' },
            { value: 3, label: 'S' },
            { value: 1, label: 'C' }
          ]
        }
      ],
      {
        innerWidth: 200,
        innerHeight: 200,
        startAngle: -Math.PI / 2,
        levels: 5,
        gridShape: 'polygon',
        palette: ['#111', '#222']
      }
    )
    expect(laid.angles).toHaveLength(5)
    expect(laid.series[0].points).toHaveLength(5)
    expect(laid.series[1].points).toHaveLength(5)
    expect(laid.series[1].points.map((point) => point.index)).toEqual([0, 1, 2, 3, 4])
  })

  it('omits non-finite and negative vertices from the polygon', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const laid = layoutRadar(
      [{ data: [{ value: 4 }, { value: Number.NaN }, { value: -2 }, { value: 1 }] }],
      {
        innerWidth: 200,
        innerHeight: 200,
        startAngle: -Math.PI / 2,
        levels: 4,
        gridShape: 'polygon',
        palette: ['#111']
      }
    )
    expect(laid.series[0].points).toHaveLength(4)
    expect(laid.series[0].path).not.toContain('NaN')
    warn.mockRestore()
  })
})

describe('categorical domain lookup per layout', () => {
  it('indexes a non-linear domain once per layout while keeping mixed, duplicate and unknown keys aligned', () => {
    const domain = Array.from({ length: 1000 }, (_, i) => String(i))
    const xScale = createPointScale(domain, [0, 1000], { padding: 0 })
    const yScale = createLinearScale([0, 100], [100, 0])
    const someSpy = vi.spyOn(xScale.domain, 'some')
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const series = [
      {
        data: [
          ...domain.map((x, i) => ({ x, y: i % 100 })),
          { x: domain[10], y: 99 },
          { x: 'missing', y: 50 }
        ]
      },
      {
        data: [
          ...domain.slice(0, 500).map((x, i) => ({ x: i % 2 === 0 ? i : x, y: i % 50 })),
          { x: 'missing', y: 10 }
        ]
      }
    ]
    const lineOpts = {
      curve: 'linear' as const,
      palette: ['#111', '#222'],
      activeIndex: null,
      showArea: false,
      areaOpacity: 0.2,
      strokeWidth: 2,
      showPoints: true,
      pointSize: 4,
      pointHollow: false
    }
    const line = layoutLineSeries(series, xScale, yScale, lineOpts)
    const area = layoutAreaSeries(series, xScale, yScale, { ...lineOpts, fillOpacity: 0.2 })

    expect(line[0].points).toHaveLength(1000)
    expect(line[0].points[10].pointIndex).toBe(10)
    expect(line[1].points).toHaveLength(500)
    expect(line[1].points.map((point) => point.datum.y)).toEqual(
      series[1].data.slice(0, 500).map((d) => d.y)
    )
    expect(area[0].points).toHaveLength(1000)
    expect(area[1].points.map((point) => point.pointIndex)).toEqual(
      line[1].points.map((point) => point.pointIndex)
    )

    const iterations = someSpy.mock.calls.length * xScale.domain.length
    someSpy.mockRestore()

    const barScale = createBandScale(domain, [0, 1000], { paddingInner: 0.1, paddingOuter: 0.1 })
    const bars = layoutBarRects(
      [
        { x: 10, y: 5 },
        { x: '10', y: 6 },
        { x: 'unknown', y: 7 }
      ],
      barScale,
      yScale,
      { palette: ['#111'], innerWidth: 1000 }
    )
    expect(bars).toHaveLength(2)
    expect(bars[0].index).toBe(0)
    expect(bars[1].index).toBe(1)
    expect(bars[1].x - bars[0].x).toBeCloseTo(bars[0].width, 6)

    // Caller mutates scale.domain in place: the next layout must build a fresh index.
    domain.push('LATE')
    const customScale = {
      type: 'point' as const,
      domain,
      range: [0, 1000] as [number, number],
      map: (value: string | number) => (String(value) === 'LATE' ? 777 : 12)
    }
    const afterMutate = layoutLineSeries(
      [
        {
          data: [
            { x: 'LATE', y: 8 },
            { x: 'still-unknown', y: 9 }
          ]
        }
      ],
      customScale,
      yScale,
      lineOpts
    )
    expect(afterMutate[0].points).toHaveLength(1)
    expect(afterMutate[0].points[0].datum.x).toBe('LATE')
    expect(afterMutate[0].points[0].x).toBe(777)
    expect(
      warnSpy.mock.calls.some((args) => String(args[0]).includes('not in the scale domain'))
    ).toBe(true)
    warnSpy.mockRestore()

    expect(iterations).toBeLessThan(20000)
  })
})
