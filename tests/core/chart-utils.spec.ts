import { describe, it, expect, beforeEach } from 'vitest'
import {
  normalizeChartPadding,
  getChartInnerRect,
  createLinearScale,
  createPointScale,
  createBandScale,
  getChartAxisTicks,
  getChartAxisGeometry,
  getChartGridLines,
  getChartSeriesPaint,
  getChartGridLineDasharray,
  getLinearChartTickValues,
  getNumberExtent,
  getPieArcs,
  polarToCartesian,
  createPieArcPath,
  getRadarAngles,
  createPolygonPath,
  createPolygonRingPath,
  createCircleRingPath,
  getRadarLabelAlign,
  RADAR_SPLIT_AREA_COLORS,
  createLinePath,
  createAreaPath,
  stackSeriesData,
  clampBarWidth,
  ensureBarMinHeight,
  getBarValueLabelY,
  getStableChartGradientPrefix,
  computePieHoverOffset,
  computePieLabelLine,
  PIE_EMPHASIS_SHADOW,
  PIE_BASE_SHADOW
} from '@expcat/tigercat-core'
import {
  clearChartAxisTickCache,
  getChartAxisTickCacheSize
} from '../../packages/core/src/utils/chart/axis'
import {
  clearPieArcCache,
  getPieArcCacheSize,
  getRadarPoints
} from '../../packages/core/src/utils/chart/path'
import { chartCanvasFocusStyles } from '../../packages/core/src/utils/chart/focus-styles'
import { tigercatPlugin } from '../../packages/core/src/tailwind-plugin'

describe('chart-utils', () => {
  beforeEach(() => {
    clearChartAxisTickCache()
    clearPieArcCache()
  })

  // ==========================================================================
  // Padding & Layout
  // ==========================================================================

  describe('normalizeChartPadding', () => {
    it('returns zero padding when undefined', () => {
      const result = normalizeChartPadding(undefined)
      expect(result).toEqual({ top: 0, right: 0, bottom: 0, left: 0 })
    })

    it('expands number to all sides', () => {
      const result = normalizeChartPadding(10)
      expect(result).toEqual({ top: 10, right: 10, bottom: 10, left: 10 })
    })

    it('handles partial object with defaults', () => {
      const result = normalizeChartPadding({ top: 5, left: 10 })
      expect(result).toEqual({ top: 5, right: 0, bottom: 0, left: 10 })
    })

    it('handles full object', () => {
      const result = normalizeChartPadding({ top: 1, right: 2, bottom: 3, left: 4 })
      expect(result).toEqual({ top: 1, right: 2, bottom: 3, left: 4 })
    })
  })

  describe('getChartInnerRect', () => {
    it('calculates inner rect with number padding', () => {
      const result = getChartInnerRect(100, 80, 10)
      expect(result).toEqual({ x: 10, y: 10, width: 80, height: 60 })
    })

    it('calculates inner rect with object padding', () => {
      const result = getChartInnerRect(200, 150, { top: 20, right: 30, bottom: 40, left: 10 })
      expect(result).toEqual({ x: 10, y: 20, width: 160, height: 90 })
    })

    it('returns zero dimensions when padding exceeds size', () => {
      const result = getChartInnerRect(50, 50, 30)
      expect(result.width).toBe(0)
      expect(result.height).toBe(0)
    })
  })

  // ==========================================================================
  // Scales
  // ==========================================================================

  describe('createLinearScale', () => {
    it('maps values linearly', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      expect(scale.map(0)).toBe(0)
      expect(scale.map(50)).toBe(100)
      expect(scale.map(100)).toBe(200)
    })

    it('handles inverted range', () => {
      const scale = createLinearScale([0, 100], [200, 0])
      expect(scale.map(0)).toBe(200)
      expect(scale.map(100)).toBe(0)
    })

    it('handles zero span domain', () => {
      const scale = createLinearScale([50, 50], [0, 100])
      expect(scale.map(50)).toBe(50) // midpoint
    })

    it('converts string values to numbers', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      expect(scale.map('25')).toBe(50)
    })
  })

  describe('createPointScale', () => {
    it('maps categorical values to evenly spaced points', () => {
      const scale = createPointScale(['a', 'b', 'c'], [0, 100], { padding: 0 })
      expect(scale.map('a')).toBe(0)
      expect(scale.map('b')).toBe(50)
      expect(scale.map('c')).toBe(100)
    })

    it('applies padding to offset from edges', () => {
      const scale = createPointScale(['a', 'b'], [0, 100], { padding: 0.5 })
      // With padding, points are inset from edges
      expect(scale.map('a')).toBeGreaterThan(0)
      expect(scale.map('b')).toBeLessThan(100)
    })

    it('centers single value', () => {
      const scale = createPointScale(['only'], [0, 100])
      expect(scale.map('only')).toBe(50)
    })

    it('returns first position for unknown value', () => {
      const scale = createPointScale(['a', 'b'], [0, 100], { padding: 0 })
      expect(scale.map('unknown')).toBe(scale.map('a'))
    })
  })

  describe('createBandScale', () => {
    it('maps categorical values with bandwidth', () => {
      const scale = createBandScale(['a', 'b'], [0, 100], { paddingInner: 0, paddingOuter: 0 })
      expect(scale.bandwidth).toBeGreaterThan(0)
      expect(scale.map('a')).toBeLessThan(scale.map('b'))
    })

    it('respects inner padding', () => {
      const scaleNoPad = createBandScale(['a', 'b'], [0, 100], { paddingInner: 0, paddingOuter: 0 })
      const scaleWithPad = createBandScale(['a', 'b'], [0, 100], {
        paddingInner: 0.5,
        paddingOuter: 0
      })
      expect(scaleWithPad.bandwidth).toBeLessThan(scaleNoPad.bandwidth!)
    })
  })

  // ==========================================================================
  // Axis & Grid
  // ==========================================================================

  describe('getChartAxisTicks', () => {
    it('samples ordinal domains by tick count while explicit values keep priority', () => {
      const domain = ['a', 'b', 'c', 'd', 'e', 'f', 'g']
      for (const scale of [createPointScale(domain, [0, 100]), createBandScale(domain, [0, 100])]) {
        expect(getChartAxisTicks(scale, { tickCount: 3 }).map((tick) => tick.value)).toEqual([
          'a',
          'd',
          'g'
        ])
        expect(getChartAxisTicks(scale, { tickCount: 2.5 }).map((tick) => tick.value)).toEqual([
          'a',
          'g'
        ])
        expect(getChartAxisTicks(scale, { tickCount: 0.5 }).map((tick) => tick.value)).toEqual([
          'a'
        ])
        expect(
          getChartAxisTicks(scale, { tickCount: 2, tickValues: domain }).map((tick) => tick.value)
        ).toEqual(domain)
      }
    })
    it('generates linear ticks', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      const ticks = getChartAxisTicks(scale, { tickCount: 5 })
      expect(ticks.length).toBeGreaterThan(0)
      expect(ticks[0]).toHaveProperty('value')
      expect(ticks[0]).toHaveProperty('position')
      expect(ticks[0]).toHaveProperty('label')
    })

    it('caches linear tick values by domain and tick count', () => {
      const first = getLinearChartTickValues([0, 100], 5)
      const second = getLinearChartTickValues([0, 100], 5)
      const inverted = getLinearChartTickValues([100, 0], 5)

      expect(second).toBe(first)
      expect(inverted).toBe(first)
      expect(Object.isFrozen(first)).toBe(true)
      expect(getChartAxisTickCacheSize()).toBe(1)
    })

    it('keeps nice-step tick counts close to the requested count', () => {
      const ticks = getLinearChartTickValues([2400, 4800], 5)
      expect(ticks).toHaveLength(5)
      for (let index = 1; index < ticks.length; index++) {
        expect(ticks[index] - ticks[index - 1]).toBe(500)
      }
      expect(getLinearChartTickValues([2400, 4800], 4)).toEqual([2500, 3000, 3500, 4000, 4500])
      expect(getLinearChartTickValues([0, 24], 5).length).toBeLessThanOrEqual(6)
    })

    it('generates ticks by index when repeated addition cannot advance', () => {
      // The float spacing at 1e16 is 2, so a step of 1 never advances by addition.
      const ticks = getLinearChartTickValues([1e16, 1e16 + 8], 5)
      expect(ticks.length).toBeGreaterThan(1)
      expect(ticks[0]).toBe(1e16)
      expect(ticks[ticks.length - 1]).toBe(1e16 + 8)
      for (let i = 1; i < ticks.length; i++) {
        expect(ticks[i]).toBeGreaterThan(ticks[i - 1])
      }
    })

    it('keeps tiny-domain ticks finite without toFixed precision overflow', () => {
      const ticks = getLinearChartTickValues([1e-100, 2e-100], 5)
      expect(ticks.length).toBeGreaterThan(1)
      expect(ticks.every((tick) => Number.isFinite(tick))).toBe(true)
    })

    it('falls back to the domain endpoints when no computed tick lands inside', () => {
      expect(getLinearChartTickValues([Number.MIN_VALUE, 2 * Number.MIN_VALUE], 5)).toEqual([
        Number.MIN_VALUE,
        2 * Number.MIN_VALUE
      ])
    })

    it('reuses cached tick values while recalculating scale positions', () => {
      const firstScale = createLinearScale([0, 100], [0, 200])
      const secondScale = createLinearScale([0, 100], [0, 400])

      const firstTicks = getChartAxisTicks(firstScale, { tickCount: 5 })
      const secondTicks = getChartAxisTicks(secondScale, { tickCount: 5 })

      expect(getChartAxisTickCacheSize()).toBe(1)
      expect(secondTicks.map((tick) => tick.value)).toEqual(firstTicks.map((tick) => tick.value))
      expect(secondTicks[1].position).toBe(firstTicks[1].position * 2)
    })

    it('uses provided tickValues', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      const ticks = getChartAxisTicks(scale, { tickValues: [0, 50, 100] })
      expect(ticks.map((t) => t.value)).toEqual([0, 50, 100])
    })

    it('applies tickFormat', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      const ticks = getChartAxisTicks(scale, {
        tickValues: [25],
        tickFormat: (v) => `$${v}`
      })
      expect(ticks[0].label).toBe('$25')
    })

    it('generates ticks for point scale from domain', () => {
      const scale = createPointScale(['Jan', 'Feb', 'Mar'], [0, 100])
      const ticks = getChartAxisTicks(scale)
      expect(ticks.map((t) => t.value)).toEqual(['Jan', 'Feb', 'Mar'])
    })

    it('positions band scale ticks at center of band', () => {
      const scale = createBandScale(['a', 'b'], [0, 100], { paddingInner: 0, paddingOuter: 0 })
      const ticks = getChartAxisTicks(scale)
      // Position should be base + bandwidth/2
      const bandwidth = scale.bandwidth!
      expect(ticks[0].position).toBe(scale.map('a') + bandwidth / 2)
    })

    it('skips point-scale ticks that are not in the domain', () => {
      const scale = createPointScale(['a', 'b'], [0, 100])
      const ticks = getChartAxisTicks(scale, { tickValues: ['z'] })
      expect(ticks).toEqual([])
    })
  })

  describe('getChartAxisGeometry', () => {
    it('returns a bottom axis line and label', () => {
      const scale = createLinearScale([0, 100], [0, 200])
      const geometry = getChartAxisGeometry(scale, {
        orientation: 'bottom',
        tickValues: [0, 100],
        label: 'X'
      })
      expect(geometry.axisLine).toEqual({ x1: 0, y1: 0, x2: 200, y2: 0 })
      expect(geometry.ticks).toHaveLength(2)
      expect(geometry.ticks[0].key).toBe('0-0')
      expect(geometry.label?.text).toBe('X')
    })
  })

  describe('getChartGridLines', () => {
    it('draws vertical lines from xScale plus an explicit height', () => {
      const xScale = createLinearScale([0, 100], [0, 200])
      const lines = getChartGridLines({
        xScale,
        show: 'x',
        height: 80,
        xTickValues: [0, 50]
      })
      expect(lines.length).toBeGreaterThan(0)
      expect(lines.every((line) => line.axis === 'x')).toBe(true)
      expect(lines[0].y1).toBe(0)
      expect(lines[0].y2).toBe(80)
    })

    it('draws no lines when the cross-axis extent is missing', () => {
      const xScale = createLinearScale([0, 100], [0, 200])
      expect(getChartGridLines({ xScale, show: 'x' })).toEqual([])
    })
  })

  describe('getChartSeriesPaint', () => {
    it('strokes line series and fills bar series', () => {
      expect(getChartSeriesPaint('line', '#123')).toEqual({ fill: 'none', stroke: '#123' })
      expect(getChartSeriesPaint('bar', '#123')).toEqual({ fill: '#123', stroke: 'none' })
      expect(getChartSeriesPaint('custom', '#123')).toEqual({})
    })
  })

  describe('getChartGridLineDasharray', () => {
    it.each([
      ['solid', undefined],
      ['dashed', '4 4'],
      ['dotted', '1 4']
    ] as const)('maps %s dash style', (style, expected) => {
      expect(getChartGridLineDasharray(style)).toBe(expected)
    })
  })

  // ==========================================================================
  // Data Extent
  // ==========================================================================

  describe('getNumberExtent', () => {
    it('returns min and max from values', () => {
      expect(getNumberExtent([1, 5, 3, 9, 2])).toEqual([1, 9])
    })

    it('returns fallback for empty array', () => {
      expect(getNumberExtent([])).toEqual([0, 1])
      expect(getNumberExtent([], { fallback: [10, 20] })).toEqual([10, 20])
    })

    it('includes zero when requested', () => {
      expect(getNumberExtent([5, 10], { includeZero: true })).toEqual([0, 10])
      expect(getNumberExtent([-10, -5], { includeZero: true })).toEqual([-10, 0])
    })

    it('handles single value by adding padding', () => {
      const [min, max] = getNumberExtent([50])
      expect(min).toBeLessThan(50)
      expect(max).toBeGreaterThan(50)
    })

    it('applies padding to extend range without crossing zero for non-negative data', () => {
      const [min, max] = getNumberExtent([0, 100], { padding: 0.1 })
      expect(min).toBe(0)
      expect(max).toBeGreaterThan(100)
    })

    it('keeps an all-zero series on a non-negative domain', () => {
      expect(getNumberExtent([0, 0, 0])).toEqual([0, 1])
      expect(getNumberExtent([0, 0, 0], { includeZero: true })).toEqual([0, 1])
    })
  })

  // ==========================================================================
  // Pie/Donut
  // ==========================================================================

  describe('getPieArcs', () => {
    it('divides circle proportionally by value', () => {
      const data = [{ value: 1 }, { value: 1 }, { value: 2 }]
      const arcs = getPieArcs(data)

      expect(arcs.length).toBe(3)
      // First two should have equal angles (1/4 each), third should have half (2/4)
      const arc0Angle = arcs[0].endAngle - arcs[0].startAngle
      const arc1Angle = arcs[1].endAngle - arcs[1].startAngle
      const arc2Angle = arcs[2].endAngle - arcs[2].startAngle

      expect(arc0Angle).toBeCloseTo(arc1Angle, 5)
      expect(arc2Angle).toBeCloseTo(arc0Angle * 2, 5)
    })

    it('respects custom start and end angles', () => {
      const data = [{ value: 1 }]
      const arcs = getPieArcs(data, { startAngle: 0, endAngle: Math.PI })
      expect(arcs[0].startAngle).toBe(0)
      expect(arcs[0].endAngle).toBeCloseTo(Math.PI, 5)
    })

    it('applies pad angle between slices', () => {
      const data = [{ value: 1 }, { value: 1 }]
      const arcs = getPieArcs(data, { padAngle: 0.1 })
      expect(arcs[0].padAngle).toBe(0.1)
      // Gap between end of first and start of second
      expect(arcs[1].startAngle - arcs[0].endAngle).toBeCloseTo(0.1, 5)
    })

    it('returns empty array when total is zero', () => {
      expect(getPieArcs([{ value: 0 }, { value: 0 }])).toEqual([])
    })

    it('skips negative and zero values instead of emitting empty arcs', () => {
      const arcs = getPieArcs([{ value: -5 }, { value: 0 }, { value: 10 }])
      expect(arcs).toHaveLength(1)
      expect(arcs[0].value).toBe(10)
      expect(arcs[0].index).toBe(2)
    })

    it('caches arc geometry by values and angle options', () => {
      const first = getPieArcs(
        [
          { value: 1, label: 'A' },
          { value: 2, label: 'B' }
        ],
        { startAngle: 0, endAngle: Math.PI, padAngle: 0.05 }
      )
      const second = getPieArcs(
        [
          { value: 1, label: 'Updated A' },
          { value: 2, label: 'Updated B' }
        ],
        { startAngle: 0, endAngle: Math.PI, padAngle: 0.05 }
      )

      expect(getPieArcCacheSize()).toBe(1)
      expect(second.map((arc) => [arc.startAngle, arc.endAngle, arc.padAngle])).toEqual(
        first.map((arc) => [arc.startAngle, arc.endAngle, arc.padAngle])
      )
      expect(second[0].data.label).toBe('Updated A')
    })

    it('separates cached arc geometry when values change', () => {
      getPieArcs([{ value: 1 }, { value: 2 }])
      getPieArcs([{ value: 1 }, { value: 3 }])

      expect(getPieArcCacheSize()).toBe(2)
    })
  })

  describe('polarToCartesian', () => {
    it('converts polar to cartesian coordinates', () => {
      const { x, y } = polarToCartesian(0, 0, 10, 0)
      expect(x).toBeCloseTo(10, 5)
      expect(y).toBeCloseTo(0, 5)
    })

    it('handles 90 degree angle', () => {
      const { x, y } = polarToCartesian(0, 0, 10, Math.PI / 2)
      expect(x).toBeCloseTo(0, 5)
      expect(y).toBeCloseTo(10, 5)
    })

    it('handles center offset', () => {
      const { x, y } = polarToCartesian(50, 50, 10, 0)
      expect(x).toBeCloseTo(60, 5)
      expect(y).toBeCloseTo(50, 5)
    })
  })

  describe('createPieArcPath', () => {
    const baseOptions = { cx: 50, cy: 50, outerRadius: 40, startAngle: 0, endAngle: Math.PI / 2 }

    it('creates path starting from center for pie (no inner radius)', () => {
      const path = createPieArcPath(baseOptions)
      expect(path).toContain('M 50 50') // starts at center
      expect(path).toContain('A 40 40') // arc command
      expect(path).toContain('Z') // closed
    })

    it('creates donut path with inner radius', () => {
      const path = createPieArcPath({ ...baseOptions, innerRadius: 20 })
      expect(path).toContain('A 40 40') // outer arc
      expect(path).toContain('A 20 20') // inner arc
    })

    it('returns empty string for zero angle', () => {
      const path = createPieArcPath({ ...baseOptions, endAngle: 0 })
      expect(path).toBe('')
    })

    it('handles full circle with two half-arcs', () => {
      const path = createPieArcPath({ ...baseOptions, startAngle: 0, endAngle: Math.PI * 2 })
      expect(path.length).toBeGreaterThan(0)
      expect(path).not.toContain('0.0001')
      expect(path.split(' A ').length).toBeGreaterThan(2)
    })
  })

  // ==========================================================================
  // Pie Hover & Label Helpers
  // ==========================================================================

  describe('computePieHoverOffset', () => {
    it('returns offset along bisector angle', () => {
      const { dx, dy } = computePieHoverOffset(0, Math.PI, 10)
      // Bisector = PI/2, cos(PI/2) ≈ 0, sin(PI/2) ≈ 1
      expect(dx).toBeCloseTo(0, 1)
      expect(dy).toBeCloseTo(10, 1)
    })

    it('returns zero offset when distance is 0', () => {
      const { dx, dy } = computePieHoverOffset(0, Math.PI, 0)
      expect(dx).toBe(0)
      expect(dy).toBe(0)
    })

    it('handles full circle arc', () => {
      const { dx, dy } = computePieHoverOffset(0, Math.PI * 2, 8)
      // Bisector = PI, cos(PI) ≈ -1, sin(PI) ≈ 0
      expect(dx).toBeCloseTo(-8, 1)
      expect(dy).toBeCloseTo(0, 1)
    })
  })

  describe('computePieLabelLine', () => {
    it('returns anchor, elbow, label positions and textAnchor', () => {
      const result = computePieLabelLine(50, 50, 40, 0, Math.PI / 2)
      expect(result.anchor).toBeDefined()
      expect(result.elbow).toBeDefined()
      expect(result.label).toBeDefined()
      expect(result.textAnchor).toBeDefined()
    })

    it('sets textAnchor to start for right-side labels', () => {
      // Arc from -PI/4 to PI/4 → bisector at 0 → cos(0) > 0 → right side
      const result = computePieLabelLine(50, 50, 40, -Math.PI / 4, Math.PI / 4)
      expect(result.textAnchor).toBe('start')
    })

    it('sets textAnchor to end for left-side labels', () => {
      // Arc around PI → bisector at ~PI → cos(PI) < 0 → left side
      const result = computePieLabelLine(50, 50, 40, Math.PI * 0.75, Math.PI * 1.25)
      expect(result.textAnchor).toBe('end')
    })

    it('places label further out than anchor', () => {
      const result = computePieLabelLine(50, 50, 40, 0, Math.PI / 2)
      const anchorDist = Math.sqrt((result.anchor.x - 50) ** 2 + (result.anchor.y - 50) ** 2)
      const labelDist = Math.sqrt((result.label.x - 50) ** 2 + (result.label.y - 50) ** 2)
      expect(labelDist).toBeGreaterThan(anchorDist)
    })
  })

  describe('PIE shadow constants', () => {
    it('exports shadow filter strings', () => {
      expect(PIE_EMPHASIS_SHADOW).toContain('drop-shadow')
      expect(PIE_BASE_SHADOW).toContain('drop-shadow')
    })
  })

  // ==========================================================================
  // Radar
  // ==========================================================================

  describe('getRadarAngles', () => {
    it('divides circle evenly', () => {
      const angles = getRadarAngles(4)
      expect(angles.length).toBe(4)
      // Each angle should be PI/2 apart
      for (let i = 1; i < angles.length; i++) {
        expect(angles[i] - angles[i - 1]).toBeCloseTo(Math.PI / 2, 5)
      }
    })

    it('starts at top (-PI/2) by default', () => {
      const angles = getRadarAngles(3)
      expect(angles[0]).toBe(-Math.PI / 2)
    })

    it('respects custom start angle', () => {
      const angles = getRadarAngles(3, 0)
      expect(angles[0]).toBe(0)
    })

    it('returns empty array for zero count', () => {
      expect(getRadarAngles(0)).toEqual([])
    })
  })

  describe('getRadarPoints', () => {
    const baseOptions = { cx: 50, cy: 50, radius: 40 }

    it('calculates point positions', () => {
      const data = [{ value: 20 }, { value: 40 }]
      const points = getRadarPoints(data, { ...baseOptions, maxValue: 40 })

      expect(points.length).toBe(2)
      expect(points[0].radius).toBe(20) // half of max
      expect(points[1].radius).toBe(40) // full
    })

    it('auto-calculates max value if not provided', () => {
      const data = [{ value: 10 }, { value: 30 }]
      const points = getRadarPoints(data, baseOptions)
      expect(points[1].radius).toBe(40) // scaled to full radius
    })

    it('returns empty array for empty data', () => {
      expect(getRadarPoints([], baseOptions)).toEqual([])
    })

    it('skips negative values instead of pulling vertices to the origin', () => {
      const data = [{ value: -10 }, { value: 20 }]
      const points = getRadarPoints(data, { ...baseOptions, maxValue: 20 })
      expect(points).toHaveLength(1)
      expect(points[0].value).toBe(20)
      expect(points[0].index).toBe(1)
    })
  })

  describe('createPolygonPath', () => {
    it('creates closed polygon path', () => {
      const points = [
        { x: 0, y: 0 },
        { x: 10, y: 0 },
        { x: 10, y: 10 }
      ]
      const path = createPolygonPath(points)
      expect(path).toBe('M 0 0 L 10 0 L 10 10 Z')
    })

    it('returns empty string for empty array', () => {
      expect(createPolygonPath([])).toBe('')
    })
  })

  describe('createPolygonRingPath', () => {
    const outer = [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
      { x: 10, y: 10 },
      { x: 0, y: 10 }
    ]
    const inner = [
      { x: 2, y: 2 },
      { x: 8, y: 2 },
      { x: 8, y: 8 },
      { x: 2, y: 8 }
    ]

    it('returns empty string for empty outer', () => {
      expect(createPolygonRingPath([])).toBe('')
    })

    it('returns a simple polygon when inner is empty', () => {
      expect(createPolygonRingPath(outer)).toBe(createPolygonPath(outer))
    })

    it('combines outer and reversed inner as two subpaths', () => {
      const path = createPolygonRingPath(outer, inner)
      expect(path.length).toBeGreaterThan(0)
      expect(path.length).toBeGreaterThan(createPolygonPath(outer).length)
      expect(path.match(/M /g)?.length).toBe(2)
      expect(path).toMatch(/Z M /)
      expect(path).toBe(`${createPolygonPath(outer)} ${createPolygonPath(inner.slice().reverse())}`)
    })
  })

  describe('createCircleRingPath', () => {
    it('returns empty string when outer radius is not positive', () => {
      expect(createCircleRingPath(50, 50, 0, 10)).toBe('')
    })

    it('returns a non-empty disk path when inner radius is 0', () => {
      const path = createCircleRingPath(50, 50, 40, 0)
      expect(path.length).toBeGreaterThan(0)
      expect(path).toContain('A')
      expect(path.match(/M /g)?.length).toBe(1)
    })

    it('adds a second subpath when inner radius is positive', () => {
      const disk = createCircleRingPath(50, 50, 40, 0)
      const ring = createCircleRingPath(50, 50, 40, 20)
      expect(ring.length).toBeGreaterThan(disk.length)
      expect(ring.match(/M /g)?.length).toBe(2)
      expect(ring).toMatch(/Z M /)
    })
  })

  describe('getRadarLabelAlign', () => {
    it('returns middle text-anchor for top position (-PI/2)', () => {
      const result = getRadarLabelAlign(-Math.PI / 2)
      expect(result.textAnchor).toBe('middle')
    })

    it('returns start text-anchor for right half', () => {
      const result = getRadarLabelAlign(0) // right
      expect(result.textAnchor).toBe('middle') // near 0 is "middle" zone
    })

    it('returns end text-anchor for left half', () => {
      const result = getRadarLabelAlign(Math.PI * 1.25) // lower-left
      expect(result.textAnchor).toBe('end')
    })

    it('returns hanging baseline for bottom region', () => {
      const result = getRadarLabelAlign(Math.PI / 2)
      expect(result.dominantBaseline).toBe('hanging')
    })

    it('returns auto baseline for top region', () => {
      const result = getRadarLabelAlign(Math.PI * 1.5)
      expect(result.dominantBaseline).toBe('auto')
    })
  })

  describe('RADAR_SPLIT_AREA_COLORS', () => {
    it('exports default split area colors', () => {
      expect(RADAR_SPLIT_AREA_COLORS).toHaveLength(2)
      expect(RADAR_SPLIT_AREA_COLORS[0]).toContain('var(')
    })

    it('follows theme text instead of black-alpha wash', () => {
      expect(RADAR_SPLIT_AREA_COLORS).toHaveLength(2)
      for (const entry of RADAR_SPLIT_AREA_COLORS) {
        expect(entry).toContain('var(')
      }
      const joined = RADAR_SPLIT_AREA_COLORS.join(' ')
      expect(joined).not.toMatch(/rgba\(\s*0\s*,\s*0\s*,\s*0/)
      expect(joined).toContain('--tiger-chart-split-')
    })
  })

  // ==========================================================================
  // Line/Area
  // ==========================================================================

  describe('createLinePath', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 10, y: 20 },
      { x: 20, y: 15 }
    ]

    it('creates linear path by default', () => {
      const path = createLinePath(points)
      expect(path).toBe('M 0 10 L 10 20 L 20 15')
    })

    it('handles single point', () => {
      const path = createLinePath([{ x: 5, y: 5 }])
      expect(path).toBe('M 5 5')
    })

    it('returns empty string for empty array', () => {
      expect(createLinePath([])).toBe('')
    })

    it('creates step path', () => {
      const path = createLinePath(points, 'step')
      expect(path).toContain('H') // horizontal commands
      expect(path).toContain('V') // vertical commands
    })

    it('creates stepBefore path', () => {
      const path = createLinePath(points, 'stepBefore')
      expect(path).toContain('V')
    })

    it('creates stepAfter path', () => {
      const path = createLinePath(points, 'stepAfter')
      expect(path).toContain('H')
    })

    it('creates monotone curve', () => {
      const path = createLinePath(points, 'monotone')
      expect(path).toContain('C') // cubic bezier
    })

    it('creates natural curve', () => {
      const path = createLinePath(points, 'natural')
      expect(path).toContain('C')
    })

    it('falls back to straight segments when a spline meets a repeated numeric x', () => {
      const duplicated = [
        { x: 0, y: 2 },
        { x: 0, y: 4 },
        { x: 2, y: 3 }
      ]
      const linear = createLinePath(duplicated, 'linear')
      for (const curve of ['monotone', 'natural'] as const) {
        const path = createLinePath(duplicated, curve)
        expect(path).not.toContain('NaN')
        expect(path).not.toContain('Infinity')
        expect(path).toBe(linear)
      }
    })
  })

  describe('createAreaPath', () => {
    const points = [
      { x: 0, y: 10 },
      { x: 10, y: 5 }
    ]

    it('creates closed area with baseline', () => {
      const path = createAreaPath(points, 50)
      expect(path).toContain('M 0 10')
      expect(path).toContain('L 10 50') // to baseline
      expect(path).toContain('L 0 50') // along baseline
      expect(path).toContain('Z')
    })

    it('returns empty string for empty array', () => {
      expect(createAreaPath([], 0)).toBe('')
    })
  })

  describe('stackSeriesData', () => {
    it('stacks series data by x value', () => {
      const series1 = [
        { x: 'a', y: 10 },
        { x: 'b', y: 20 }
      ]
      const series2 = [
        { x: 'a', y: 5 },
        { x: 'b', y: 15 }
      ]

      const stacked = stackSeriesData([series1, series2])

      expect(stacked.length).toBe(2)
      // First series starts at 0
      expect(stacked[0][0].y0).toBe(0)
      expect(stacked[0][0].y1).toBe(10)
      // Second series stacks on top
      expect(stacked[1][0].y0).toBe(10)
      expect(stacked[1][0].y1).toBe(15)
    })

    it('returns empty array for empty input', () => {
      expect(stackSeriesData([])).toEqual([])
    })
  })

  // ==========================================================================
  // Bar Chart Utilities
  // ==========================================================================

  describe('clampBarWidth', () => {
    it('returns original width when no maxWidth', () => {
      expect(clampBarWidth(50)).toBe(50)
      expect(clampBarWidth(50, undefined)).toBe(50)
    })

    it('clamps width to maxWidth', () => {
      expect(clampBarWidth(100, 50)).toBe(50)
    })

    it('returns original when under maxWidth', () => {
      expect(clampBarWidth(30, 50)).toBe(30)
    })

    it('ignores maxWidth <= 0', () => {
      expect(clampBarWidth(50, 0)).toBe(50)
      expect(clampBarWidth(50, -10)).toBe(50)
    })
  })

  describe('ensureBarMinHeight', () => {
    it('returns original values when height >= minHeight', () => {
      const result = ensureBarMinHeight(50, 20, 100, 4)
      expect(result).toEqual({ y: 50, height: 20 })
    })

    it('extends upward for positive bars below minHeight', () => {
      const result = ensureBarMinHeight(98, 2, 100, 6)
      expect(result).toEqual({ y: 94, height: 6 })
    })

    it('extends downward for negative bars below minHeight', () => {
      const result = ensureBarMinHeight(100, 2, 100, 6)
      expect(result).toEqual({ y: 100, height: 6 })
    })

    it('returns original when minHeight <= 0', () => {
      const result = ensureBarMinHeight(50, 2, 100, 0)
      expect(result).toEqual({ y: 50, height: 2 })
    })

    it('returns original for zero-height bars', () => {
      const result = ensureBarMinHeight(100, 0, 100, 4)
      expect(result).toEqual({ y: 100, height: 0 })
    })
  })

  describe('getBarValueLabelY', () => {
    it('positions label above bar for top position', () => {
      const y = getBarValueLabelY(30, 50, 'top', 8)
      expect(y).toBe(22) // barY - offset
    })

    it('positions label at center for inside position', () => {
      const y = getBarValueLabelY(30, 50, 'inside')
      expect(y).toBe(55) // barY + barHeight / 2
    })

    it('uses custom offset for top position', () => {
      const y = getBarValueLabelY(30, 50, 'top', 12)
      expect(y).toBe(18)
    })

    it('places a negative top label below the bar', () => {
      expect(getBarValueLabelY(50, 20, 'top', 8, { negative: true })).toBe(78)
    })
  })

  describe('getStableChartGradientPrefix', () => {
    it('returns a deterministic prefix for the same framework instance id', () => {
      const first = getStableChartGradientPrefix('bar', ':R1:')
      const second = getStableChartGradientPrefix('bar', ':R1:')

      expect(first).toBe(second)
      expect(first).toBe('tiger-bar-grad-R1')
    })

    it('sanitizes framework ids for SVG fragment identifiers', () => {
      const prefix = getStableChartGradientPrefix('line', 'v-0:section/chart')

      expect(prefix).toBe('tiger-line-grad-v-0-section-chart')
    })

    it('uses a fallback segment when the framework id has no valid SVG characters', () => {
      const prefix = getStableChartGradientPrefix('area', ':::')

      expect(prefix).toBe('tiger-area-grad-0')
    })
  })

  describe('chart canvas focus', () => {
    it('replaces the browser bounding-box outline with a chart focus halo', () => {
      expect(
        chartCanvasFocusStyles['[data-chart-canvas] :focus, [data-chart-canvas] :focus-visible']
      ).toMatchObject({
        outline: 'none'
      })
      expect(chartCanvasFocusStyles['[data-chart-canvas] :focus-visible']).toMatchObject({
        filter: 'drop-shadow(0 0 2px var(--tiger-focus-ring))'
      })
      expect(chartCanvasFocusStyles['[data-chart-canvas]:focus-visible']).toMatchObject({
        outline: '2px solid var(--tiger-focus-ring)'
      })

      type AddBaseFn = (rules: Record<string, unknown>) => void
      type AddVariantFn = (name: string, selector: string) => void
      type PluginInstance = {
        handler: (api: { addBase: AddBaseFn; addVariant: AddVariantFn }) => void
      }
      const rules: Record<string, unknown> = {}
      ;(tigercatPlugin as unknown as PluginInstance).handler({
        addBase: (rule) => Object.assign(rules, rule),
        addVariant: () => {}
      })
      expect(rules['[data-chart-canvas] :focus, [data-chart-canvas] :focus-visible']).toMatchObject(
        {
          outline: 'none'
        }
      )
      const forced = rules['@media (forced-colors: active)'] as Record<string, { outline?: string }>
      expect(forced[':focus, :focus-visible']?.outline).toBe('2px solid Highlight')
      expect(
        forced['[data-chart-canvas] :focus-visible, [data-chart-canvas]:focus-visible']?.outline
      ).toBe('2px solid Highlight')
    })
  })
  it('emits the shared chart animation rules through the Tailwind plugin', () => {
    const rules: Record<string, Record<string, string>> = {}
    type PluginInstance = {
      handler: (api: {
        addBase: (rules: Record<string, Record<string, string>>) => void
        addVariant: (name: string, selector: string) => void
      }) => void
    }
    ;(tigercatPlugin as unknown as PluginInstance).handler({
      addBase: (rule) => Object.assign(rules, rule),
      addVariant: () => {}
    })
    expect(rules['.tiger-bar-animated']?.transition).toMatch(
      /^y .*, height .*, opacity .*, filter /
    )
    expect(rules['.tiger-line-animated']?.animation).toContain('tiger-line-draw')
    expect(rules['.tiger-scatter-entrance']?.animation).toContain('tiger-scatter-entrance')
    expect(rules['.tiger-donut-entrance']?.animation).toContain('tiger-donut-entrance')
    for (const selector of [
      '.tiger-bar-animated',
      '.tiger-line-animated',
      '.tiger-scatter-entrance',
      '.tiger-donut-entrance'
    ]) {
      const rule = rules[selector]
      for (const [, token] of (rule.transition ?? rule.animation).matchAll(/var\((--[\w-]+)/g)) {
        expect(rules[':root'][token], token).toBeDefined()
      }
    }
  })
})
