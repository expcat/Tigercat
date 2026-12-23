/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import {
  TREE_SELECT_DEFAULT_HEIGHT,
  resolveTreeSelectListHeight,
  alignTreeVirtualScroll,
  getTreeSelectDisplayLabel,
  getTreeSelectDropdownMinWidth,
  getTreeSelectNodeIndentStyle,
  getTreeSelectOpenExpandedKeys,
  getTreeSelectTriggerKeyIntent,
  getTreeSelectVisibleIndex,
  getTreeVirtualAlignScrollTop,
  isTreeNodeExpandable,
  coerceTreeSelectFormValue,
  countTreeNodes,
  rememberTreeSelectLabel,
  isTreeSelectValueEmpty,
  normalizeTreeSelectValue,
  shouldApplyTreeSelectDefaultExpandAll,
  resolveTreeSelectVisibleItems,
  type TreeNode
} from '@expcat/tigercat-core'

const treeData: TreeNode[] = [
  {
    key: 'root',
    label: 'Root',
    children: [
      { key: 'child-a', label: 'Child A' },
      { key: 'child-b', label: 'Child B' }
    ]
  },
  { key: 'leaf', label: 'Leaf' }
]

describe('tree-select helpers', () => {
  it('keeps overlay-family virtual defaults', () => {
    expect(TREE_SELECT_DEFAULT_HEIGHT).toBe(256)
  })

  it('insets every row by the shared popup padding and floors the panel on the trigger', () => {
    expect(getTreeSelectDropdownMinWidth()).toBe('var(--tiger-overlay-reference-width, 0px)')
    expect(getTreeSelectNodeIndentStyle(1)).toEqual({
      paddingInlineStart: '0.75rem',
      paddingInlineEnd: '0.75rem'
    })
    expect(getTreeSelectNodeIndentStyle(2)).toEqual({
      paddingInlineStart: 'calc(0.75rem + 24px)',
      paddingInlineEnd: '0.75rem'
    })
  })

  it('resolves listHeight and ignores any legacy height alias', () => {
    expect(resolveTreeSelectListHeight()).toBe(TREE_SELECT_DEFAULT_HEIGHT)
    expect(resolveTreeSelectListHeight(undefined)).toBe(TREE_SELECT_DEFAULT_HEIGHT)
    expect(resolveTreeSelectListHeight(80)).toBe(80)
  })

  it('treats isLeaf true as not expandable even with children', () => {
    expect(
      isTreeNodeExpandable({
        key: 'n',
        label: 'N',
        isLeaf: true,
        children: [{ key: 'c', label: 'C' }]
      })
    ).toBe(false)
  })

  it('finds the visible index of a selected node', () => {
    const items = resolveTreeSelectVisibleItems({
      treeData,
      expandedKeys: new Set(['root']),
      searchQuery: ''
    })
    expect(getTreeSelectVisibleIndex(items, 'child-b')).toBe(2)
    expect(getTreeSelectVisibleIndex(items, ['leaf', 'child-a'])).toBe(1)
    expect(getTreeSelectVisibleIndex(items, 'missing')).toBe(-1)
    expect(getTreeSelectVisibleIndex(items, [])).toBe(-1)
    expect(getTreeSelectVisibleIndex(items, undefined)).toBe(-1)
    expect(getTreeSelectVisibleIndex(items, '')).toBe(-1)
  })

  it('treats empty string as empty and keeps 0 as a key', () => {
    expect(isTreeSelectValueEmpty('', false)).toBe(true)
    expect(isTreeSelectValueEmpty(null, false)).toBe(true)
    expect(isTreeSelectValueEmpty(0, false)).toBe(false)
    expect(isTreeSelectValueEmpty(undefined, false)).toBe(true)
    expect(isTreeSelectValueEmpty('', true)).toBe(true)
    expect(normalizeTreeSelectValue('', false)).toBeNull()
    expect(normalizeTreeSelectValue('', true)).toEqual([])
    expect(coerceTreeSelectFormValue('', true)).toEqual([])
    expect(coerceTreeSelectFormValue('', false)).toBeNull()
    expect(coerceTreeSelectFormValue(undefined, true)).toBeUndefined()
    expect(getTreeSelectDisplayLabel([{ key: '', label: 'Blank' }], '')).toBe('')
    expect(getTreeSelectDisplayLabel([{ key: 0, label: 'Zero' }], 0)).toBe('Zero')
  })

  it('scans the tree at most once for multiple display labels', () => {
    let keyReads = 0
    let nodeCount = 0
    const makeLevel = (prefix: string, depth: number): TreeNode[] => {
      nodeCount += 4
      return Array.from({ length: 4 }, (_, i) => {
        const key = `${prefix}-${i}`
        return {
          get key() {
            keyReads += 1
            return key
          },
          label: key.toUpperCase(),
          ...(depth > 0 ? { children: makeLevel(`${prefix}${i}`, depth - 1) } : {})
        }
      })
    }
    const data = makeLevel('k', 3)
    expect(getTreeSelectDisplayLabel(data, ['k321-0', 'k012-3', 'k123-0', 'missing'])).toBe(
      'K321-0, K012-3, K123-0, missing'
    )
    expect(nodeCount).toBe(340)
    expect(keyReads).toBeLessThanOrEqual(nodeCount)
  })

  it('keeps value order, duplicates, first DFS match, empty labels, and typed keys', () => {
    const data: TreeNode[] = [
      { key: 'outer', label: 'Outer', children: [{ key: 'dup', label: 'First in DFS' }] },
      { key: 'dup', label: 'Root later' },
      { key: 1, label: 'Numeric one' },
      { key: '1', label: '' },
      { key: 'empty-label', label: '' }
    ]
    const cache = new Map<string | number, string>([['1', 'Cached for empty string label']])
    expect(getTreeSelectDisplayLabel(data, ['1', 'dup', 1, 'dup', 'empty-label', '1'], cache)).toBe(
      ', First in DFS, Numeric one, First in DFS, , '
    )
    expect(getTreeSelectDisplayLabel(data, [])).toBe('')
  })

  it('falls back to typed then raw cache then String(key), including nullish labels and values', () => {
    const data: TreeNode[] = [
      { key: 'nullish-label', label: undefined as unknown as string },
      { key: 'null-label', label: null as unknown as string },
      { key: 'null', label: 'String null node' },
      { key: 'undefined', label: 'String undefined node' }
    ]
    const cache = new Map<string | number, string>()
    cache.set('nullish-label', 'Raw label')
    rememberTreeSelectLabel(cache, 'nullish-label', 'Typed label')
    cache.set('null-label', '')
    cache.set(9, 'Raw nine')
    rememberTreeSelectLabel(cache, 9, 'Typed nine')
    expect(
      getTreeSelectDisplayLabel(
        data,
        ['nullish-label', 'null-label', 9, 10, null, undefined, 'null'] as unknown as (
          string | number
        )[],
        cache
      )
    ).toBe('Typed label, , Typed nine, 10, null, undefined, String null node')
  })

  it('applies defaultExpandAll only when the tree becomes non-empty', () => {
    expect(shouldApplyTreeSelectDefaultExpandAll(0, countTreeNodes(treeData), true)).toBe(true)
    expect(
      shouldApplyTreeSelectDefaultExpandAll(
        countTreeNodes(treeData),
        countTreeNodes(treeData),
        true
      )
    ).toBe(false)
    expect(shouldApplyTreeSelectDefaultExpandAll(0, 0, true)).toBe(false)
    expect(shouldApplyTreeSelectDefaultExpandAll(2, 0, true)).toBe(false)
    expect(shouldApplyTreeSelectDefaultExpandAll(0, 2, false)).toBe(false)
  })

  it('expands selected ancestors when opening', () => {
    const keys = getTreeSelectOpenExpandedKeys({
      treeData,
      selectedKeys: ['child-a'],
      defaultExpandAll: false,
      expandedKeys: []
    })
    expect([...keys]).toContain('root')
  })

  it('filters visible rows and keeps ancestors', () => {
    const items = resolveTreeSelectVisibleItems({
      treeData,
      expandedKeys: new Set(),
      searchQuery: 'Child A'
    })
    expect(items.some((item) => item.key === 'child-a')).toBe(true)
    expect(items.some((item) => item.key === 'root')).toBe(true)
    expect(items.some((item) => item.key === 'leaf')).toBe(false)
  })

  it('aligns scrollTop so the active index stays in the window', () => {
    const itemHeight = 32
    const viewportHeight = 200
    expect(getTreeVirtualAlignScrollTop(0, -1, itemHeight, viewportHeight)).toBe(0)
    expect(getTreeVirtualAlignScrollTop(400, 2, itemHeight, viewportHeight)).toBe(64)
  })

  it('writes aligned scrollTop and dispatches scroll on the container', () => {
    const el = document.createElement('div')
    el.scrollTop = 0
    const handler = vi.fn()
    el.addEventListener('scroll', handler)
    const next = alignTreeVirtualScroll(el, 80, 32, 200)
    expect(next).toBe(80 * 32 + 32 - 200)
    expect(el.scrollTop).toBe(next)
    expect(handler).toHaveBeenCalledTimes(1)
  })

  it('opens from a closed trigger', () => {
    expect(
      getTreeSelectTriggerKeyIntent({
        key: 'ArrowDown',
        open: false,
        searchable: false,
        clearable: true,
        hasValue: false
      }).type
    ).toBe('open')
  })

  it('routes only navigation keys to the tree while the search input is open', () => {
    const options = {
      open: true,
      searchable: true,
      clearable: true,
      hasValue: true,
      fromSearchInput: true
    }
    for (const key of ['B', 'a', ' ', 'Backspace', 'Delete', 'Shift']) {
      expect(getTreeSelectTriggerKeyIntent({ ...options, key })).toEqual({ type: 'none' })
    }
    for (const key of ['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      expect(getTreeSelectTriggerKeyIntent({ ...options, key })).toEqual({ type: 'tree-key', key })
    }
    expect(getTreeSelectTriggerKeyIntent({ ...options, key: 'Enter' })).toEqual({
      type: 'select-active'
    })
  })
})
