/**
 * Chart utilities barrel.
 *
 * Re-exports from the split modules:
 *   - chart/color.ts  (palette, classes, shadows)
 *   - chart/scale.ts  (linear/point/band scales, padding, extent)
 *   - chart/axis.ts   (tick generation, grid dasharray)
 *   - chart/path.ts   (SVG path builders + bar/scatter geometry)
 *   - chart/format.ts (gradient id factories, stack helper)
 */

export * from './color'
export * from './scale'
export {
  getChartAxisTicks,
  getLinearChartTickValues,
  getChartGridLineDasharray,
  getChartAxisGeometry,
  getChartGridLines
} from './axis'
export type {
  ChartAxisTickGeometry,
  ChartAxisLabelGeometry,
  ChartAxisGeometry,
  ChartGridLineSpec
} from './axis'
export {
  polarToCartesian,
  getPieArcs,
  createPieArcPath,
  computePieHoverOffset,
  computePieLabelLine,
  getRadarAngles,
  createRadarSeriesPath,
  createPolygonPath,
  createPolygonRingPath,
  createCircleRingPath,
  getRadarLabelAlign,
  createLinePath,
  createAreaPath,
  clampBarWidth,
  ensureBarMinHeight,
  getBarValueLabelY,
  getScatterPointPath
} from './path'
export type { PieArcDatum, RadarPoint } from './path'
export * from './format'
export * from './layout'
export * from './polar'
export * from './a11y'
export * from './tree-visit'
