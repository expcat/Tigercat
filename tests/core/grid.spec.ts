import { describe, it, expect, vi, beforeEach } from 'vitest'
import {
  getColMergedStyleVars,
  getColOrderStyleVars,
  getColStyleVars,
  getRowAlignJustifyVars,
  getRowGutterStyleVars,
  hasGutter,
  LAYOUT_GRID_CSS,
  resetDevWarnCache,
  resolveGutter
} from '@expcat/tigercat-core'
import { resolveActiveGridBreakpoint } from '../../packages/core/src/utils/layout-grid-styles'

describe('grid gutter css variable helpers', () => {
  it('detects numeric and tuple gutters', () => {
    expect(hasGutter(0)).toBe(false)
    expect(hasGutter(16)).toBe(true)
    expect(hasGutter([0, 0])).toBe(false)
    expect(hasGutter([0, 24])).toBe(true)
  })

  it('keeps a numeric gutter on the horizontal axis only', () => {
    expect(resolveGutter(16)).toEqual({ x: 16, y: 0 })
    expect(getRowGutterStyleVars(16)).toEqual({
      '--tiger-row-gutter-x-base': '16px'
    })
    expect(getRowGutterStyleVars([16, 24])).toEqual({
      '--tiger-row-gutter-x-base': '16px',
      '--tiger-row-gutter-y-base': '24px'
    })
    expect(getRowGutterStyleVars([16, 0])).toEqual({
      '--tiger-row-gutter-x-base': '16px'
    })
    expect(getRowGutterStyleVars([0, 16])).toEqual({
      '--tiger-row-gutter-y-base': '16px'
    })
  })

  it('clamps negative gutter CSS variables to zero', () => {
    expect(getRowGutterStyleVars([-8, 12])).toEqual({
      '--tiger-row-gutter-y-base': '12px'
    })
  })

  it('writes responsive gutter maps as breakpoint variables', () => {
    expect(getRowGutterStyleVars({ xs: [4, 2], md: [24, 12] })).toEqual({
      '--tiger-row-gutter-x-base': '4px',
      '--tiger-row-gutter-x-md': '24px',
      '--tiger-row-gutter-y-base': '2px',
      '--tiger-row-gutter-y-md': '12px'
    })
    // the smallest authored breakpoint is the base, even when it is not xs
    expect(getRowGutterStyleVars({ md: 8 })).toEqual({
      '--tiger-row-gutter-x-base': '8px',
      '--tiger-row-gutter-y-base': '0px'
    })
  })
})

describe('grid col css variable helpers', () => {
  beforeEach(() => resetDevWarnCache())

  it('stores span as grid units and hides span 0', () => {
    expect(getColStyleVars(12, 6)).toEqual({
      '--tiger-col-span': '12',
      '--tiger-col-display-base': 'block',
      '--tiger-col-offset': '6'
    })
    expect(getColStyleVars(0, 0)).toEqual({
      '--tiger-col-span': '0',
      '--tiger-col-display-base': 'none',
      '--tiger-col-offset': '0'
    })
    expect(getColStyleVars()).toEqual({})
  })

  it('writes an explicit 0 offset at larger breakpoints', () => {
    expect(getColStyleVars({ xs: 24, sm: 12, lg: 6 }, { xs: 4, md: 0 })).toEqual({
      '--tiger-col-span': '24',
      '--tiger-col-display-base': 'block',
      '--tiger-col-span-sm': '12',
      '--tiger-col-display-sm': 'block',
      '--tiger-col-span-lg': '6',
      '--tiger-col-display-lg': 'block',
      '--tiger-col-offset': '4',
      '--tiger-col-offset-md': '0'
    })
  })

  it('clamps invalid span and offset values with a single warning', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    expect(getColStyleVars(25, -1)).toEqual({
      '--tiger-col-span': '24',
      '--tiger-col-display-base': 'block',
      '--tiger-col-offset': '0'
    })

    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('skips span width vars when flex is set', () => {
    expect(getColMergedStyleVars(24, 0, undefined, '120px')).toEqual({
      '--tiger-col-display-base': 'block',
      '--tiger-col-offset': '0',
      '--tiger-col-flex': '120px'
    })
    resetDevWarnCache()
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(getColMergedStyleVars(undefined, undefined, undefined, '1_1_auto')).toEqual({
      '--tiger-col-flex': '1_1_auto'
    })
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('preserves span visibility without span widths in flex mode', () => {
    expect(LAYOUT_GRID_CSS).toMatch(
      /\.tiger-col\.tiger-col-flex\s*\{\s*display: var\(--tiger-col-display, block\);/
    )
    expect(getColMergedStyleVars(0, undefined, undefined, '120px')).toEqual({
      '--tiger-col-display-base': 'none',
      '--tiger-col-flex': '120px'
    })
    expect(
      getColMergedStyleVars({ xs: 24, md: 0, lg: 12 }, undefined, undefined, '1 1 auto')
    ).toEqual({
      '--tiger-col-display-base': 'block',
      '--tiger-col-display-md': 'none',
      '--tiger-col-display-lg': 'block',
      '--tiger-col-flex': '1 1 auto'
    })
  })

  it('creates order variables for numeric and responsive values', () => {
    expect(getColOrderStyleVars()).toEqual({})
    expect(getColOrderStyleVars(3)).toEqual({ '--tiger-col-order': '3' })
    expect(getColOrderStyleVars({ xs: 2, md: -1, xl: 5 })).toEqual({
      '--tiger-col-order': '2',
      '--tiger-col-order-md': '-1',
      '--tiger-col-order-xl': '5'
    })
  })
})

describe('grid row alignment helpers', () => {
  it('maps align and justify onto row CSS variables', () => {
    expect(getRowAlignJustifyVars('top', 'start')).toEqual({
      '--tiger-row-align-base': 'flex-start',
      '--tiger-row-justify-base': 'flex-start'
    })
    expect(getRowAlignJustifyVars('middle', 'center')['--tiger-row-align-base']).toBe('center')
    expect(getRowAlignJustifyVars('bottom', 'end')['--tiger-row-align-base']).toBe('flex-end')
    expect(getRowAlignJustifyVars('stretch', 'space-between')['--tiger-row-justify-base']).toBe(
      'space-between'
    )
  })

  it('maps responsive align and justify onto breakpoint variables', () => {
    expect(getRowAlignJustifyVars({ xs: 'top', md: 'bottom' }, { xs: 'start', md: 'end' })).toEqual(
      {
        '--tiger-row-align-base': 'flex-start',
        '--tiger-row-align-md': 'flex-end',
        '--tiger-row-justify-base': 'flex-start',
        '--tiger-row-justify-md': 'flex-end'
      }
    )
  })
})

describe('grid breakpoint map', () => {
  it('picks the active breakpoint from the theme map, not a hardcoded 768', () => {
    expect(
      resolveActiveGridBreakpoint(800, { xs: 0, sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 })
    ).toBe('md')
    expect(
      resolveActiveGridBreakpoint(800, { xs: 0, sm: 640, md: 900, lg: 1024, xl: 1280, '2xl': 1536 })
    ).toBe('sm')
  })
})
