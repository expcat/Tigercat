import { describe, it, expect } from 'vitest'
import {
  COLOR_PICKER_PRESET_COLUMNS,
  colorPickerFieldClasses,
  colorPickerInputClasses,
  colorPickerPanelClasses,
  colorPickerSliderTrackClasses,
  colorPickerSvPlaneClasses,
  colorPickerValueClasses,
  formatColorString,
  formatHsva,
  hexToRgb,
  hsvaFromSvPointer,
  hsvToRgb,
  isColorPickerEmpty,
  isValidHex,
  parseColorParts,
  parseColorToHsva,
  resolveColorPickerDrag,
  rgbToHex,
  rgbToHex8,
  rgbToHsv,
  submittedColorPickerValue
} from '@expcat/tigercat-core'
import {
  parseColorInput,
  seedColorPickerHsva
} from '../../packages/core/src/utils/color-picker-utils'

describe('color-picker-utils — hexToRgb', () => {
  it('parses 6-digit hex with leading #', () => {
    expect(hexToRgb('#ff8800')).toEqual({ r: 255, g: 136, b: 0 })
  })

  it('parses 6-digit hex without #', () => {
    expect(hexToRgb('00ff00')).toEqual({ r: 0, g: 255, b: 0 })
  })

  it('expands 3-digit shorthand', () => {
    expect(hexToRgb('#f80')).toEqual({ r: 255, g: 136, b: 0 })
    expect(hexToRgb('#000')).toEqual({ r: 0, g: 0, b: 0 })
    expect(hexToRgb('#fff')).toEqual({ r: 255, g: 255, b: 255 })
  })

  it('parses 8-digit hex RGB channels', () => {
    expect(hexToRgb('#ff880080')).toEqual({ r: 255, g: 136, b: 0 })
  })
})

describe('color-picker-utils — rgbToHex', () => {
  it('formats integer rgb as lowercase 6-digit #hex', () => {
    expect(rgbToHex(255, 136, 0)).toBe('#ff8800')
    expect(rgbToHex(0, 0, 0)).toBe('#000000')
    expect(rgbToHex(255, 255, 255)).toBe('#ffffff')
  })

  it('writes 8-digit hex when alpha is below 1', () => {
    expect(rgbToHex8(255, 0, 0, 0.5)).toBe('#ff000080')
  })
})

describe('color-picker-utils — rgbToHsv / hsvToRgb', () => {
  it('returns h=0,s=0 for grayscale', () => {
    expect(rgbToHsv(0, 0, 0)).toEqual({ h: 0, s: 0, v: 0 })
    expect(rgbToHsv(128, 128, 128)).toEqual({ h: 0, s: 0, v: 50 })
  })

  it('round-trips primary colors', () => {
    const cases: Array<[number, number, number]> = [
      [255, 0, 0],
      [0, 255, 0],
      [0, 0, 255]
    ]
    for (const [r, g, b] of cases) {
      const hsv = rgbToHsv(r, g, b)
      expect(hsvToRgb(hsv.h, hsv.s, hsv.v)).toEqual({ r, g, b })
    }
  })
})

describe('color-picker-utils — format / parse', () => {
  it('keeps hex format when alpha is requested but opaque', () => {
    expect(formatColorString(37, 99, 235, 'hex', 1)).toBe('#2563eb')
  })

  it('emits 8-digit hex for transparent hex format', () => {
    expect(formatColorString(37, 99, 235, 'hex', 0.5)).toBe('#2563eb80')
  })

  it('emits rgb/rgba in the requested format', () => {
    expect(formatColorString(255, 0, 0, 'rgb')).toBe('rgb(255, 0, 0)')
    expect(formatColorString(255, 0, 0, 'rgb', 0.5)).toBe('rgba(255, 0, 0, 0.5)')
  })

  it('parses 4/8-digit hex alpha', () => {
    expect(parseColorParts('#f008')?.a).toBeCloseTo(0x88 / 255)
    expect(parseColorParts('#ff000080')?.a).toBeCloseTo(0x80 / 255)
  })

  it('parses space-separated rgb and hsl with slash alpha', () => {
    expect(parseColorParts('rgb(255 0 0 / 0.5)')).toMatchObject({ r: 255, g: 0, b: 0, a: 0.5 })
    const hsl = parseColorParts('hsl(0 100% 50% / 0.4)')
    expect(hsl?.a).toBe(0.4)
    expect(hsl?.r).toBe(255)
  })

  it.each([
    ['rgba(255, 0, 0, 2)', 1],
    ['rgb(255 0 0 / 2)', 1],
    ['rgba(255, 0, 0, 0)', 0],
    ['rgb(255 0 0 / 0)', 0],
    ['rgba(255, 0, 0, 50%)', 0.5],
    ['rgb(255 0 0 / 50%)', 0.5]
  ] as const)('clamps CSS alpha in %s to %s', (value, alpha) => {
    expect(parseColorParts(value)).toEqual({ r: 255, g: 0, b: 0, a: alpha })
  })

  it.each([
    'hsl(1..2 100% 50%)',
    'hsl(1..2, 100%, 50%)',
    'rgba(255, 0, 0, 1..2)',
    'rgb(255 0 0 / 1..2)'
  ])('rejects malformed decimal tokens in %s', (value) => {
    expect(parseColorParts(value)).toBeNull()
    expect(parseColorInput(value)).toBeNull()
    expect(submittedColorPickerValue(value)).toBe('')
  })

  it('expands 3-digit hex and formats in the requested format', () => {
    expect(parseColorInput('#fff')).toBe('#ffffff')
    expect(parseColorInput('#f00', 'rgb')).toBe('rgb(255, 0, 0)')
  })

  it('formats typed rgb input as rgb when format is rgb', () => {
    expect(parseColorInput('rgb(255, 0, 0)', 'rgb')).toBe('rgb(255, 0, 0)')
  })

  it('returns null for empty or invalid input', () => {
    expect(parseColorParts('')).toBeNull()
    expect(parseColorInput('not-a-color')).toBeNull()
    expect(isColorPickerEmpty('')).toBe(true)
    expect(isColorPickerEmpty(undefined)).toBe(true)
    expect(isColorPickerEmpty('foo')).toBe(true)
    expect(isColorPickerEmpty('#fff')).toBe(false)
    expect(isColorPickerEmpty('#000000')).toBe(false)
    expect(submittedColorPickerValue('foo')).toBe('')
    expect(submittedColorPickerValue('#fff')).toBe('#fff')
  })
})

describe('color-picker-utils — HSV source of truth', () => {
  it('maps a plane click to s>0 so gray can become chromatic', () => {
    const next = hsvaFromSvPointer(80, 20, { left: 0, top: 0, width: 100, height: 100 }, 200, 1)
    expect(next.s).toBeGreaterThan(0)
    expect(next.v).toBeGreaterThan(0)
    expect(next.h).toBe(200)
    const formatted = formatHsva(next, 'rgb', false)
    expect(formatted.startsWith('rgb(')).toBe(true)
    expect(parseColorToHsva(formatted)?.s).toBeGreaterThan(0)
  })

  it('does not invent red for empty or unparseable text', () => {
    expect(seedColorPickerHsva('')).toBeNull()
    expect(seedColorPickerHsva('foo')).toBeNull()
    expect(seedColorPickerHsva(undefined)).toBeNull()
    expect(parseColorToHsva('')).toBeNull()
    const parsed = seedColorPickerHsva('#00ff00')
    expect(parsed?.h).toBeGreaterThan(0)
  })

  it('previews a drag without a form value and commits once', () => {
    const next = { h: 200, s: 40, v: 80, a: 1 }
    expect(resolveColorPickerDrag('preview', next, 'hex', false)).toEqual({
      hsva: next,
      value: null
    })
    expect(resolveColorPickerDrag('commit', next, 'hex', false).value).toMatch(/^#[0-9a-f]{6}$/)
  })
})

describe('color-picker-utils — panel geometry', () => {
  it('keeps a definite panel width so the color string cannot resize the SV plane', () => {
    expect(colorPickerPanelClasses).toContain('w-56')
    expect(colorPickerPanelClasses).toContain('max-sm:w-full')
    expect(colorPickerSvPlaneClasses).toContain('w-full')
    expect(colorPickerSvPlaneClasses).toContain('overflow-hidden')
    expect(colorPickerSliderTrackClasses).toContain('w-full')
    expect(colorPickerSliderTrackClasses).toContain('min-w-0')
    expect(colorPickerInputClasses).toContain('min-w-0')
    expect(colorPickerFieldClasses).toBe('min-w-0')
    expect(colorPickerValueClasses).toContain('min-w-0')
    expect(colorPickerValueClasses).toContain('truncate')
    expect(COLOR_PICKER_PRESET_COLUMNS).toBe(6)
  })
})

describe('color-picker-utils — isValidHex', () => {
  it('accepts 3, 4, 6, and 8 digit hex', () => {
    expect(isValidHex('#fff')).toBe(true)
    expect(isValidHex('#ffff')).toBe(true)
    expect(isValidHex('#ffffff')).toBe(true)
    expect(isValidHex('#ffffffff')).toBe(true)
  })

  it('rejects junk', () => {
    expect(isValidHex('#ff')).toBe(false)
    expect(isValidHex('rgb(0,0,0)')).toBe(false)
  })
})
