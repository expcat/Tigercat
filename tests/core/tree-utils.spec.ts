import { describe, expect, it } from 'vitest'
import {
  calculateCheckedState,
  createLoadGuard,
  filterTreeNodes,
  findNode,
  getAllKeys,
  getAutoExpandKeys,
  nextCheckedFromTreeRow,
  resolveOutwardCheckedKeys,
  getFirstVisibleChildKey,
  getParentKeys,
  getTreeIndentSlots,
  getTreeKeyboardAction,
  getTreeNodeClasses,
  getTreeNodeExpandIconClasses,
  getVisibleTreeItems,
  handleNodeCheck,
  isTreeNodeExpandable,
  sameTreeKey,
  treeBaseClasses,
  treeEmptyStateClasses,
  treeLoadingClasses,
  treeNodeIconClasses,
  treeNodeIndentClasses,
  treeNodeLabelClasses,
  type TreeNode
} from '@expcat/tigercat-core'
import {
  checkedSetsFromState,
  getCheckedKeysByStrategy,
  getDescendantKeys,
  getLeafKeys,
  type TreeKeyboardContext,
  treeLineClasses,
  treeNodeCheckboxClasses,
  treeNodeChildrenClasses,
  treeNodeContentClasses,
  treeNodeDisabledClasses,
  treeNodeExpandIconClasses,
  treeNodeExpandIconExpandedClasses,
  treeNodeHoverClasses,
  treeNodeSelectedClasses,
  treeNodeWrapperClasses
} from '../../packages/core/src/utils/tree-utils'

const treeData: TreeNode[] = [
  {
    key: 'root',
    label: 'Root',
    children: [
      { key: 'child-a', label: 'Child A' },
      {
        key: 'child-b',
        label: 'Child B',
        children: [
          { key: 'leaf-b1', label: 'Leaf B1' },
          { key: 'leaf-b2', label: 'Leaf B2', isLeaf: true }
        ]
      }
    ]
  },
  { key: 'standalone', label: 'Standalone', disabled: true }
]

describe('tree-utils classes', () => {
  it('exports stable class constants', () => {
    expect(treeBaseClasses).toContain('w-full')
    expect(treeNodeWrapperClasses).toBe('select-none')
    expect(treeNodeContentClasses).toContain('tiger-motion-aware')
    expect(treeNodeContentClasses).toContain('motion-reduce:transition-none')
    expect(treeNodeHoverClasses).toContain('--tiger-tree-node-hover')
    expect(treeNodeSelectedClasses).toContain('tiger-primary')
    expect(treeNodeDisabledClasses).toContain('cursor-not-allowed')
    expect(treeNodeIndentClasses).toContain('w-6')
    expect(treeNodeExpandIconClasses).toContain('transition-transform')
    expect(treeNodeExpandIconExpandedClasses).toContain('rotate-90')
    expect(treeNodeCheckboxClasses).toContain('me-2')
    expect(treeNodeIconClasses).toContain('me-2')
    expect(treeNodeLabelClasses).toContain('truncate')
    expect(treeNodeChildrenClasses).toBe('ms-6')
    expect(treeLoadingClasses).toContain('ms-2')
    expect(treeLoadingClasses).toContain('animate-spin')
    expect(treeEmptyStateClasses).toContain('text-center')
    expect(treeLineClasses).toContain('border-s')
    expect(treeLineClasses).not.toContain('border-l')
    expect(treeNodeChildrenClasses).not.toContain('ml-6')
  })

  it('lands tree root chrome on registered surface/text, not locked white or bg/fill aliases', () => {
    expect(treeBaseClasses).toContain('--tiger-tree-bg')
    expect(treeBaseClasses).toContain('--tiger-text')
    expect(treeBaseClasses).toContain('w-full')
    expect(treeBaseClasses).toContain('--tiger-radius-md')
    expect(treeBaseClasses).not.toContain('bg-white')
    expect(treeBaseClasses).not.toContain('--tiger-fill')
    expect(treeBaseClasses).not.toContain('--tiger-bg')
  })

  it('lands node hover on registered surface-muted, not locked gray-50', () => {
    expect(treeNodeHoverClasses).toContain('--tiger-tree-node-hover')
    expect(treeNodeHoverClasses).not.toContain('--tiger-fill')
    expect(treeNodeHoverClasses).not.toContain('hover:bg-gray-50')
    expect(treeNodeHoverClasses).not.toContain('bg-gray-50')
  })

  it('lands empty/line chrome on secondary text and border tokens', () => {
    expect(treeEmptyStateClasses).toContain('--tiger-text-secondary')
    expect(treeEmptyStateClasses).not.toContain('text-gray-500')
    expect(treeLineClasses).toContain('--tiger-border')
    expect(treeLineClasses).not.toContain('border-gray-300')
  })

  it('combines node state classes', () => {
    expect(getTreeNodeClasses(false, false)).toContain(treeNodeHoverClasses)
    expect(getTreeNodeClasses(false, false)).toContain('cursor-pointer')
    expect(getTreeNodeClasses(true, false, true)).toContain(treeNodeSelectedClasses)
    expect(getTreeNodeClasses(true, false, true)).toContain('w-full')
    expect(getTreeNodeClasses(false, true)).toContain(treeNodeDisabledClasses)
    expect(getTreeNodeClasses(false, true)).not.toContain(treeNodeHoverClasses)
    expect(getTreeNodeClasses(false, false, false, { interactive: false })).toContain(
      'cursor-default'
    )
  })

  it('emits the disabled tree node classes once, before the block width', () => {
    expect(getTreeNodeClasses(false, true, true).split(' ')).toEqual([
      ...treeNodeContentClasses.split(' '),
      'relative',
      ...treeNodeDisabledClasses.split(' '),
      'w-full'
    ])
  })

  it('rotates the expand icon only when expanded, and flips in RTL when collapsed', () => {
    expect(getTreeNodeExpandIconClasses(true)).toContain(treeNodeExpandIconExpandedClasses)
    expect(getTreeNodeExpandIconClasses(false)).toContain('rtl:rotate-180')
    expect(getTreeNodeExpandIconClasses(true)).not.toContain('rtl:rotate-180')
  })
})

describe('tree-utils traversal', () => {
  it('flattens visible tree items according to expanded keys', () => {
    expect(getVisibleTreeItems(treeData).map((item) => item.key)).toEqual(['root', 'standalone'])

    const expanded = new Set<string | number>(['root', 'child-b'])
    expect(
      getVisibleTreeItems(treeData, expanded).map((item) => [item.key, item.level, item.parentKey])
    ).toEqual([
      ['root', 1, undefined],
      ['child-a', 2, 'root'],
      ['child-b', 2, 'root'],
      ['leaf-b1', 3, 'child-b'],
      ['leaf-b2', 3, 'child-b'],
      ['standalone', 1, undefined]
    ])
  })

  it('returns no rows when a search matched set is empty', () => {
    const expanded = new Set<string | number>(['root', 'child-b'])
    expect(getVisibleTreeItems(treeData, expanded, new Set()).map((item) => item.key)).toEqual([])
    expect(getVisibleTreeItems(treeData, expanded, []).map((item) => item.key)).toEqual([])
  })

  it('returns the expanded tree when matched keys are omitted', () => {
    const expanded = new Set<string | number>(['root'])
    expect(getVisibleTreeItems(treeData, expanded, undefined).map((item) => item.key)).toEqual([
      'root',
      'child-a',
      'child-b',
      'standalone'
    ])
  })

  it('filters visible tree items to matched keys', () => {
    const expanded = new Set<string | number>(['root', 'child-b'])
    const matched = new Set<string | number>(['root', 'child-b', 'leaf-b2'])

    expect(getVisibleTreeItems(treeData, expanded, matched).map((item) => item.key)).toEqual([
      'root',
      'child-b',
      'leaf-b2'
    ])
  })

  it('keeps numeric and string keys as different nodes', () => {
    const data: TreeNode[] = [
      {
        key: 1,
        label: 'One',
        children: [{ key: '1-1', label: 'Nested' }]
      }
    ]
    expect(sameTreeKey(1, '1')).toBe(false)
    expect(findNode(data, '1')).toBeNull()
    expect(findNode(data, 1)?.label).toBe('One')
    expect(getParentKeys(data, '1-1')).toEqual([1])
    const items = getVisibleTreeItems(data, new Set([1]))
    expect(items.map((item) => item.key)).toEqual([1, '1-1'])
  })

  it('keeps 1-based levels and last-child flags for indent lines', () => {
    const expanded = new Set<string | number>(['root', 'child-b'])
    const items = getVisibleTreeItems(treeData, expanded)
    const leaf = items.find((item) => item.key === 'leaf-b2')
    expect(leaf?.level).toBe(3)
    expect(leaf?.isLastChild).toBe(true)
    expect(leaf?.ancestorLast).toEqual([false, true])
    const slots = getTreeIndentSlots(leaf!, true)
    expect(slots).toHaveLength(2)
    expect(slots[1]?.truncate).toBe(true)
  })

  it('treats empty children as loadable when isLeaf is not true', () => {
    expect(isTreeNodeExpandable({ key: 'n', label: 'N', children: [] }, true)).toBe(true)
    expect(isTreeNodeExpandable({ key: 'n', label: 'N', isLeaf: false, children: [] }, true)).toBe(
      true
    )
    expect(
      isTreeNodeExpandable({
        key: 'n',
        label: 'N',
        isLeaf: true,
        children: [{ key: 'c', label: 'C' }]
      })
    ).toBe(false)
  })

  it('collects all keys, leaf keys, parents, descendants, and found nodes', () => {
    expect(getAllKeys(treeData)).toEqual([
      'root',
      'child-a',
      'child-b',
      'leaf-b1',
      'leaf-b2',
      'standalone'
    ])
    expect(getLeafKeys(treeData)).toEqual(['child-a', 'leaf-b1', 'leaf-b2', 'standalone'])
    expect(findNode(treeData, 'child-b')?.label).toBe('Child B')
    expect(findNode(treeData, 'missing')).toBeNull()
    expect(getParentKeys(treeData, 'leaf-b2')).toEqual(['root', 'child-b'])
    expect(getParentKeys(treeData, 'missing')).toEqual([])
    expect(getDescendantKeys(findNode(treeData, 'root')!)).toEqual([
      'child-a',
      'child-b',
      'leaf-b1',
      'leaf-b2'
    ])
    expect(getDescendantKeys({ key: 'leaf', label: 'Leaf' })).toEqual([])
  })
})

describe('tree-utils checked state', () => {
  it('returns strict checked state without cascading', () => {
    expect(calculateCheckedState(treeData, ['child-b'], true)).toEqual({
      checked: ['child-b'],
      halfChecked: []
    })
  })

  it('checks complete parent subtrees and half-checks partial parents', () => {
    expect(calculateCheckedState(treeData, ['child-b'])).toEqual({
      checked: ['child-b', 'leaf-b1', 'leaf-b2'],
      halfChecked: ['root']
    })

    expect(calculateCheckedState(treeData, ['leaf-b1'])).toEqual({
      checked: ['leaf-b1'],
      halfChecked: ['child-b', 'root']
    })
  })

  it('handles node check and uncheck in strict and cascading modes', () => {
    expect(handleNodeCheck(treeData, 'child-b', true, [])).toEqual({
      checked: ['child-b', 'leaf-b1', 'leaf-b2'],
      halfChecked: ['root']
    })
    expect(handleNodeCheck(treeData, 'child-b', false, ['child-b', 'leaf-b1'])).toEqual({
      checked: [],
      halfChecked: []
    })
    expect(handleNodeCheck(treeData, 'child-b', true, [], true)).toEqual({
      checked: ['child-b'],
      halfChecked: []
    })
    expect(handleNodeCheck(treeData, 'child-b', false, ['child-b'], true)).toEqual({
      checked: [],
      halfChecked: []
    })
    expect(handleNodeCheck(treeData, 'missing', true, ['standalone'])).toEqual({
      checked: ['standalone'],
      halfChecked: []
    })
  })

  it('filters checked keys by strategy', () => {
    const checkedState = calculateCheckedState(treeData, ['root', 'standalone'])

    expect(getCheckedKeysByStrategy(checkedState, treeData, 'all')).toEqual(checkedState.checked)
    expect(getCheckedKeysByStrategy(checkedState, treeData, 'parent')).toEqual([
      'root',
      'standalone'
    ])
    expect(getCheckedKeysByStrategy(checkedState, treeData, 'child')).toEqual([
      'child-a',
      'leaf-b1',
      'leaf-b2',
      'standalone'
    ])
  })

  it('returns partial leaves for parent/child strategy under a half-checked ancestor', () => {
    const oneLeaf = calculateCheckedState(treeData, ['leaf-b1'])
    expect(getCheckedKeysByStrategy(oneLeaf, treeData, 'child')).toEqual(['leaf-b1'])
    expect(getCheckedKeysByStrategy(oneLeaf, treeData, 'parent')).toEqual(['leaf-b1'])

    const mid = calculateCheckedState(treeData, ['child-b'])
    expect(getCheckedKeysByStrategy(mid, treeData, 'parent')).toEqual(['child-b'])
    expect(getCheckedKeysByStrategy(mid, treeData, 'child')).toEqual(['leaf-b1', 'leaf-b2'])
  })

  it('keeps a half-checked parent indeterminate while parent strategy reports only full parents', () => {
    const visual = calculateCheckedState(treeData, ['leaf-b1'])
    expect(visual.halfChecked).toEqual(expect.arrayContaining(['child-b', 'root']))
    expect(getCheckedKeysByStrategy(visual, treeData, 'parent')).toEqual(['leaf-b1'])
    const outward = resolveOutwardCheckedKeys(visual, treeData, 'parent', false)
    const again = calculateCheckedState(treeData, outward)
    expect(again.halfChecked).toEqual(expect.arrayContaining(['child-b', 'root']))
    expect(again.checked).toContain('leaf-b1')
    expect(again.checked).not.toContain('root')
  })

  it('does not apply check strategy when checkStrictly is set', () => {
    const strict = handleNodeCheck(treeData, 'root', true, [], true)
    expect(resolveOutwardCheckedKeys(strict, treeData, 'child', true)).toEqual(strict.checked)
    expect(resolveOutwardCheckedKeys(strict, treeData, 'child', true)).toEqual(['root'])
  })

  it('completes the enabled branch when a half-checked parent is checked', () => {
    const partial = calculateCheckedState(treeData, ['leaf-b1'])
    const rootHalf = partial.halfChecked.includes('root')
    expect(rootHalf).toBe(true)
    const next = handleNodeCheck(
      treeData,
      'root',
      nextCheckedFromTreeRow(false, true),
      partial.checked,
      false
    )
    expect(next.halfChecked).toEqual([])
    expect(next.checked).toEqual(
      expect.arrayContaining(['root', 'child-a', 'child-b', 'leaf-b1', 'leaf-b2'])
    )
    expect(next.checked).not.toContain('standalone')
  })

  it('skips disabled descendants when cascading a check', () => {
    const data: TreeNode[] = [
      {
        key: 'p',
        label: 'P',
        children: [
          { key: 'ok', label: 'OK' },
          { key: 'off', label: 'Off', disabled: true }
        ]
      }
    ]
    const next = handleNodeCheck(data, 'p', true, [])
    expect(next.checked).toContain('p')
    expect(next.checked).toContain('ok')
    expect(next.checked).not.toContain('off')
  })

  it('creates set lookups from checked state', () => {
    const sets = checkedSetsFromState({ checked: ['a'], halfChecked: ['b'] })

    expect(sets.checkedSet.has('a')).toBe(true)
    expect(sets.halfCheckedSet.has('b')).toBe(true)
  })
})

describe('tree-utils filtering', () => {
  it('returns no matches for empty filter values', () => {
    expect(filterTreeNodes(treeData, '').size).toBe(0)
  })

  it('matches nodes and their ancestors with the default filter', () => {
    expect(Array.from(filterTreeNodes(treeData, 'leaf b2'))).toEqual(['leaf-b2', 'child-b', 'root'])
  })

  it('keeps children of a matched parent in subtree mode', () => {
    const matched = filterTreeNodes(treeData, 'Child B')
    expect(matched.has('child-b')).toBe(true)
    expect(matched.has('leaf-b1')).toBe(true)
    expect(matched.has('leaf-b2')).toBe(true)
    expect(matched.has('child-a')).toBe(false)

    const matchOnly = filterTreeNodes(treeData, 'Child B', undefined, 'match-only')
    expect(matchOnly.has('child-b')).toBe(true)
    expect(matchOnly.has('leaf-b1')).toBe(false)
  })

  it('supports custom filter functions and auto-expand key derivation', () => {
    const matched = filterTreeNodes(
      treeData,
      'Disabled',
      (value, node) => value === 'Disabled' && Boolean(node.disabled)
    )

    expect(Array.from(matched)).toEqual(['standalone'])
    expect(Array.from(getAutoExpandKeys(treeData, new Set(['leaf-b1', 'child-a'])))).toEqual([
      'root',
      'child-b'
    ])
  })

  it('expands the first DFS path for each typed key in match order', () => {
    const data: TreeNode[] = [
      {
        key: 1,
        label: 'First',
        children: [{ key: 'group', label: 'A', children: [{ key: 2, label: 'Original' }] }]
      },
      {
        key: '1',
        label: 'Second',
        children: [
          {
            key: 'group',
            label: 'B',
            children: [
              { key: 2, label: 'Duplicate' },
              { key: '2', label: 'String' }
            ]
          }
        ]
      }
    ]

    expect([...getAutoExpandKeys(data, ['2', 2])]).toEqual(['1', 'group', 1])
  })
})

describe('createLoadGuard', () => {
  it('suppresses same-key loads by token and retires all handles on invalidate', () => {
    const guard = createLoadGuard()
    const first = guard.begin('node-a')
    const second = guard.begin('node-a')

    expect(guard.isCurrent(first)).toBe(false)
    expect(guard.isCurrent(second)).toBe(true)

    guard.invalidate()
    expect(guard.isCurrent(second)).toBe(false)

    const third = guard.begin('node-a')
    expect(guard.isCurrent(third)).toBe(true)
    expect(third.epoch).toBeGreaterThan(second.epoch)
    expect(guard.isCurrent(second)).toBe(false)
  })
})

describe('getFirstVisibleChildKey', () => {
  const expanded = new Set<string | number>(['root', 'child-b'])
  const visible = getVisibleTreeItems(treeData, expanded)

  it('returns the first visible child of an expanded node', () => {
    expect(getFirstVisibleChildKey(visible, 'root')).toBe('child-a')
    expect(getFirstVisibleChildKey(visible, 'child-b')).toBe('leaf-b1')
  })

  it('returns undefined for leaves and unknown keys', () => {
    expect(getFirstVisibleChildKey(visible, 'child-a')).toBeUndefined()
    expect(getFirstVisibleChildKey(visible, 'leaf-b2')).toBeUndefined()
    expect(getFirstVisibleChildKey(visible, 'missing')).toBeUndefined()
  })

  it('skips disabled children', () => {
    const data: TreeNode[] = [
      {
        key: 'p',
        label: 'P',
        children: [
          { key: 'c1', label: 'C1', disabled: true },
          { key: 'c2', label: 'C2' }
        ]
      }
    ]
    const items = getVisibleTreeItems(data, new Set(['p']))
    expect(getFirstVisibleChildKey(items, 'p')).toBe('c2')
  })
})

describe('getTreeKeyboardAction', () => {
  // Expanded tree, disabled `standalone` excluded from the focus ring.
  const focusableKeys: (string | number)[] = ['root', 'child-a', 'child-b', 'leaf-b1', 'leaf-b2']

  const makeCtx = (overrides: Partial<TreeKeyboardContext>): TreeKeyboardContext => ({
    key: 'ArrowDown',
    nodeKey: 'root',
    currentKey: 'root',
    focusableKeys,
    parentKey: undefined,
    firstChildKey: undefined,
    isExpandable: false,
    isExpanded: false,
    isParentExpanded: false,
    isChecked: false,
    selectable: false,
    checkable: false,
    ...overrides
  })

  it('returns null for keys the tree does not handle', () => {
    expect(getTreeKeyboardAction(makeCtx({ key: 'a' }))).toBeNull()
    expect(getTreeKeyboardAction(makeCtx({ key: 'Tab' }))).toBeNull()
  })

  describe('linear navigation', () => {
    it('moves down and up within the focus ring', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'ArrowDown', currentKey: 'root' }))).toEqual({
        type: 'focus',
        key: 'child-a'
      })
      expect(getTreeKeyboardAction(makeCtx({ key: 'ArrowUp', currentKey: 'child-a' }))).toEqual({
        type: 'focus',
        key: 'root'
      })
    })

    it('stays on the current key at the boundaries', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'ArrowUp', currentKey: 'root' }))).toEqual({
        type: 'focus',
        key: 'root'
      })
      expect(getTreeKeyboardAction(makeCtx({ key: 'ArrowDown', currentKey: 'leaf-b2' }))).toEqual({
        type: 'focus',
        key: 'leaf-b2'
      })
    })

    it('jumps to the first/last focusable key', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'Home', currentKey: 'leaf-b2' }))).toEqual({
        type: 'focus',
        key: 'root'
      })
      expect(getTreeKeyboardAction(makeCtx({ key: 'End', currentKey: 'root' }))).toEqual({
        type: 'focus',
        key: 'leaf-b2'
      })
    })
  })

  describe('ArrowRight', () => {
    it('expands a collapsed expandable node', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({ key: 'ArrowRight', nodeKey: 'child-b', isExpandable: true, isExpanded: false })
        )
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })

    it('focuses the first child of an expanded node', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'ArrowRight',
            nodeKey: 'child-b',
            currentKey: 'child-b',
            isExpandable: true,
            isExpanded: true,
            firstChildKey: 'leaf-b1'
          })
        )
      ).toEqual({ type: 'focus', key: 'leaf-b1' })
    })

    it('is a no-op on a leaf', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'ArrowRight', nodeKey: 'leaf-b1' }))).toEqual({
        type: 'none'
      })
    })

    it('swaps into/out keys in RTL', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'ArrowLeft',
            nodeKey: 'child-b',
            isExpandable: true,
            isExpanded: false,
            dir: 'rtl'
          })
        )
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'ArrowRight',
            nodeKey: 'child-b',
            isExpandable: true,
            isExpanded: true,
            dir: 'rtl'
          })
        )
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })
  })

  describe('ArrowLeft', () => {
    it('collapses an expanded expandable node', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({ key: 'ArrowLeft', nodeKey: 'child-b', isExpandable: true, isExpanded: true })
        )
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })

    it('focuses the parent of a leaf', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'ArrowLeft',
            nodeKey: 'leaf-b1',
            currentKey: 'leaf-b1',
            parentKey: 'child-b'
          })
        )
      ).toEqual({ type: 'focus', key: 'child-b' })
    })

    it('stays on the current key when there is no parent', () => {
      expect(
        getTreeKeyboardAction(makeCtx({ key: 'ArrowLeft', nodeKey: 'root', currentKey: 'root' }))
      ).toEqual({ type: 'focus', key: 'root' })
    })
  })

  describe('Escape', () => {
    it('collapses an expanded expandable node', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({ key: 'Escape', nodeKey: 'child-b', isExpandable: true, isExpanded: true })
        )
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })

    it('collapses and focuses an expanded parent from a leaf', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'Escape',
            nodeKey: 'leaf-b1',
            parentKey: 'child-b',
            isParentExpanded: true
          })
        )
      ).toEqual({ type: 'collapseAndFocus', collapseKey: 'child-b', focusKey: 'child-b' })
    })

    it('only focuses the parent when it is already collapsed', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({
            key: 'Escape',
            nodeKey: 'leaf-b1',
            parentKey: 'child-b',
            isParentExpanded: false
          })
        )
      ).toEqual({ type: 'collapseAndFocus', collapseKey: undefined, focusKey: 'child-b' })
    })

    it('is a no-op on a root leaf', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'Escape', nodeKey: 'root' }))).toEqual({
        type: 'none'
      })
    })
  })

  describe('Enter and Space', () => {
    it('selects on Enter when selectable', () => {
      expect(
        getTreeKeyboardAction(makeCtx({ key: 'Enter', nodeKey: 'child-a', selectable: true }))
      ).toEqual({ type: 'select', key: 'child-a' })
    })

    it('toggles expand on Enter when not selectable but expandable', () => {
      expect(
        getTreeKeyboardAction(makeCtx({ key: 'Enter', nodeKey: 'child-b', isExpandable: true }))
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })

    it('is a no-op on Enter for a non-selectable leaf', () => {
      expect(getTreeKeyboardAction(makeCtx({ key: 'Enter', nodeKey: 'leaf-b1' }))).toEqual({
        type: 'none'
      })
    })

    it('checks on Space when checkable', () => {
      expect(
        getTreeKeyboardAction(
          makeCtx({ key: ' ', nodeKey: 'child-a', checkable: true, isChecked: false })
        )
      ).toEqual({ type: 'check', key: 'child-a', checked: true })
    })

    it('toggles expand on Space when not checkable but expandable', () => {
      expect(
        getTreeKeyboardAction(makeCtx({ key: ' ', nodeKey: 'child-b', isExpandable: true }))
      ).toEqual({ type: 'toggleExpand', key: 'child-b' })
    })
  })
})
