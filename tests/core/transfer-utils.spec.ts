import { describe, it, expect } from 'vitest'
import {
  createTransferWindowResolver,
  defaultTransferFilter,
  filterTransferItems,
  getTransferVirtualWindow,
  getTransferSelectAllState,
  hasTransferKey,
  moveTransferItems,
  partitionTransferSelection,
  splitTransferData,
  toggleTransferKey
} from '@expcat/tigercat-core'
import type { TransferItem } from '@expcat/tigercat-core'

const data: TransferItem[] = [
  { key: 'a', label: 'A' },
  { key: 'b', label: 'B' },
  { key: 'c', label: 'C', disabled: true },
  { key: 'd', label: 'D' }
]

describe('moveTransferItems', () => {
  it('moves enabled selected keys to the right (append)', () => {
    const result = moveTransferItems('right', ['d'], ['a', 'b'], data)
    expect(result.movedKeys).toEqual(['a', 'b'])
    expect(result.targetKeys).toEqual(['d', 'a', 'b'])
  })

  it('skips disabled items when moving right', () => {
    const result = moveTransferItems('right', [], ['a', 'c'], data)
    expect(result.movedKeys).toEqual(['a'])
    expect(result.targetKeys).toEqual(['a'])
  })

  it('treats 1 and "1" as the same key and does not push twice', () => {
    const numbered: TransferItem[] = [
      { key: 1, label: 'One' },
      { key: '2', label: 'Two' }
    ]
    const result = moveTransferItems('right', [1], ['1', 1], numbered)
    expect(result.movedKeys).toEqual([1])
    expect(result.targetKeys).toEqual([1])
  })

  it('removes selected keys when moving left', () => {
    const result = moveTransferItems('left', ['a', 'b', 'd'], ['b'], data)
    expect(result.movedKeys).toEqual(['b'])
    expect(result.targetKeys).toEqual(['a', 'd'])
  })

  it('skips disabled items when moving left', () => {
    const result = moveTransferItems('left', ['a', 'c'], ['c'], data)
    expect(result.movedKeys).toEqual([])
    expect(result.targetKeys).toEqual(['a', 'c'])
  })

  it('ignores selected keys not present in the data source', () => {
    const result = moveTransferItems('right', [], ['a', 'zzz'], data)
    expect(result.movedKeys).toEqual(['a'])
  })

  it('renders target items in targetKeys order', () => {
    const moved = moveTransferItems('right', [], ['d', 'a'], data)
    const { targetItems } = splitTransferData(data, moved.targetKeys)
    expect(targetItems.map((item) => item.key)).toEqual(['d', 'a'])
  })
})

describe('splitTransferData', () => {
  it('draws one row when 1 and "1" are both in the source', () => {
    const rows: TransferItem[] = [
      { key: 1, label: 'One' },
      { key: '1', label: 'One again' },
      { key: 2, label: 'Two' }
    ]
    const { sourceItems } = splitTransferData(rows, [])
    expect(sourceItems.map((item) => item.key)).toEqual([1, 2])
  })
})

describe('partitionTransferSelection', () => {
  it('keeps filtered-out keys out of the visible selection', () => {
    const visible: TransferItem[] = [{ key: 'a', label: 'A' }]
    expect(partitionTransferSelection(['a', 'b', 1, '1'], visible)).toEqual({
      visible: ['a'],
      hidden: ['b', 1]
    })
  })
})

describe('defaultTransferFilter', () => {
  it('matches description as well as label', () => {
    const item: TransferItem = { key: 'auth', label: '鉴权', description: '核心权限' }
    expect(defaultTransferFilter('核心', item)).toBe(true)
    expect(filterTransferItems([item], '监控')).toEqual([])
    expect(toggleTransferKey([1], '1')).toEqual([])
  })
})

describe('createTransferWindowResolver', () => {
  it('matches getTransferVirtualWindow at 60 scroll positions across sizes and viewports', () => {
    const items: TransferItem[] = Array.from({ length: 20000 }, (_, index) => ({
      key: index,
      label: 'Row ' + index,
      description: index % 3 === 0 ? 'Detail ' + index : ''
    }))
    const maxScroll = {
      sm: 36 * 20000 + 18 * Math.ceil(20000 / 3) - 256,
      md: 44 * 20000 + 18 * Math.ceil(20000 / 3) - 256,
      lg: 52 * 20000 + 18 * Math.ceil(20000 / 3) - 256
    }
    for (const size of ['sm', 'md', 'lg'] as const) {
      const resolveWindow = createTransferWindowResolver(items, size)
      for (let index = 0; index < 60; index++) {
        const top = Math.floor((maxScroll[size] * index) / 59)
        expect(resolveWindow(top)).toEqual(getTransferVirtualWindow(items, top, size))
      }
    }
  })
})

describe('getTransferSelectAllState and hasTransferKey', () => {
  it('matches Set/array inputs across mixed key types and consumes single-pass iterables once', () => {
    const items: TransferItem[] = [
      { key: 1, label: 'One' },
      { key: '2', label: 'Two' },
      { key: 3, label: 'Three', disabled: true },
      { key: '4', label: 'Four' }
    ]
    for (const selected of [
      [1, '2', '4'],
      ['1', 2, 4],
      [1, '1', '2', '4', 3]
    ]) {
      for (const input of [selected, new Set(selected)]) {
        const state = getTransferSelectAllState(items, input)
        expect(state.checked).toBe(true)
        expect(state.indeterminate).toBe(false)
        expect(state.enabledKeys).toEqual([1, '2', '4'])
        expect(state.enabledKeys[0]).toBe(1)
      }
    }
    expect(getTransferSelectAllState(items, ['1'])).toEqual({
      checked: false,
      indeterminate: true,
      enabledKeys: [1, '2', '4']
    })
    expect(getTransferSelectAllState(items, [1, '2', 4]).checked).toBe(true)
    expect(getTransferSelectAllState(items, new Set(['missing']))).toEqual({
      checked: false,
      indeterminate: false,
      enabledKeys: [1, '2', '4']
    })
    expect(getTransferSelectAllState([{ key: 9, label: 'Nine', disabled: true }], [9])).toEqual({
      checked: false,
      indeterminate: false,
      enabledKeys: []
    })

    let iterations = 0
    const singlePass: Iterable<string | number> = {
      *[Symbol.iterator]() {
        iterations += 1
        yield '1'
        yield '4'
        yield 2
      }
    }
    expect(getTransferSelectAllState(items, singlePass)).toEqual({
      checked: true,
      indeterminate: false,
      enabledKeys: [1, '2', '4']
    })
    expect(iterations).toBe(1)

    expect(hasTransferKey(new Set([1, '2']), '1')).toBe(true)
    expect(hasTransferKey(['1'], 1)).toBe(true)
    expect(hasTransferKey([1, 2], '3')).toBe(false)
  })

  it('computes select-all state over 30,000 items and 15,000 selected keys with disabled rows', () => {
    const items: TransferItem[] = Array.from({ length: 30000 }, (_, index) => ({
      key: index,
      label: 'Row ' + index,
      disabled: index % 10 === 0
    }))
    const selected: (string | number)[] = []
    for (let index = 1; index < 30000 && selected.length < 15000; index += 2) {
      selected.push(index % 4 === 1 ? String(index) : index)
    }
    const partial = getTransferSelectAllState(items, selected)
    expect(partial.enabledKeys).toHaveLength(27000)
    expect(partial.enabledKeys.slice(0, 3)).toEqual([1, 2, 3])
    expect(partial.checked).toBe(false)
    expect(partial.indeterminate).toBe(true)

    const allEnabledSelected = getTransferSelectAllState(items, partial.enabledKeys)
    expect(allEnabledSelected.checked).toBe(true)
    expect(allEnabledSelected.indeterminate).toBe(false)
    expect(allEnabledSelected.enabledKeys).toEqual(partial.enabledKeys)
  })
})
