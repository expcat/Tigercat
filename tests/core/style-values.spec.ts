import { describe, expect, it } from 'vitest'
import { coerceStyleValue, mergeStyleValues } from '@expcat/tigercat-core'

describe('mergeStyleValues', () => {
  it('keeps nested order and object identity, unwraps a single value and drops empty input', () => {
    const base = { color: 'red' }
    const size = { fontSize: 12 }

    // Nested arrays open up depth-first in input order. Each cssText string
    // stays one atom and every style object is the caller's own reference.
    const merged = mergeStyleValues([base, ['color: blue', [size]]], null, 'opacity: 1')
    if (!Array.isArray(merged)) throw new Error('expected an array of style atoms')

    expect(merged).toEqual([base, 'color: blue', size, 'opacity: 1'])
    expect(merged[0]).toBe(base)
    expect(merged[2]).toBe(size)

    // One valid value comes back as itself, also after skipped inputs.
    expect(mergeStyleValues(null, size)).toBe(size)
    expect(mergeStyleValues([['color: blue']])).toBe('color: blue')
    // coerceStyleValue is the side that keeps that value wrapped.
    expect(coerceStyleValue(['color: blue'])).toEqual(['color: blue'])

    // No valid input gives undefined.
    expect(mergeStyleValues()).toBeUndefined()
    expect(mergeStyleValues(null, false, 0, '', NaN, [[], { onClick: () => {} }])).toBeUndefined()
  })
})
