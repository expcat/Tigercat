/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { h, nextTick, reactive } from 'vue'
import * as core from '@expcat/tigercat-core'
import type { TreeNode, TreeNodeKey } from '@expcat/tigercat-core'
import { Tree } from '@expcat/tigercat-vue/Tree'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { axe, renderWithProps, expectNoA11yViolations } from '../utils'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'

const sampleTreeData = [
  {
    key: '1',
    label: 'Parent 1',
    children: [
      { key: '1-1', label: 'Child 1-1' },
      { key: '1-2', label: 'Child 1-2' }
    ]
  },
  {
    key: '2',
    label: 'Parent 2',
    children: [{ key: '2-1', label: 'Child 2-1' }]
  }
]

describe('Tree', () => {
  it('keeps one lazy load in flight when the same row is clicked twice', async () => {
    let resolveLoad!: (children: TreeNode[]) => void
    const loadData = vi.fn(
      () =>
        new Promise<TreeNode[]>((resolve) => {
          resolveLoad = resolve
        })
    )
    const { getByRole, findByRole, emitted } = render(Tree, {
      props: { treeData: [{ key: 'lazy', label: 'Lazy', isLeaf: false }], loadData }
    })
    const row = getByRole('treeitem', { name: 'Lazy' })
    await fireEvent.click(row)
    await fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(emitted().select).toBeUndefined()

    resolveLoad([{ key: 'leaf', label: 'Loaded leaf', isLeaf: true }])
    expect(await findByRole('treeitem', { name: 'Loaded leaf' })).toBeInTheDocument()
  })

  it('reuses matches without watching autoExpandParent and refilters for a new predicate', async () => {
    const filterFn = vi.fn((query: string, node: TreeNode) => node.label.includes(query))
    const { rerender, emitted } = render(Tree, {
      props: {
        treeData: sampleTreeData,
        searchValue: 'Child 1-1',
        expandedKeys: ['2'],
        autoExpandParent: false,
        filterFn
      }
    })
    expect(filterFn).toHaveBeenCalledTimes(5)
    await rerender({ autoExpandParent: true })
    expect(emitted()['update:expandedKeys']).toBeUndefined()
    expect(filterFn).toHaveBeenCalledTimes(5)

    const nextFilter = vi.fn((query: string, node: TreeNode) => node.label.includes(query))
    await rerender({ filterFn: nextFilter })
    expect(nextFilter).toHaveBeenCalledTimes(5)
    expect(emitted()['update:expandedKeys']).toEqual([[['2', '1']]])
    await rerender({ expandedKeys: ['2', '1'] })
    expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    await rerender({ searchValue: '' })
    expect(emitted()['update:expandedKeys']).toEqual([[['2', '1']], [['2']]])
  })

  describe('Rendering', () => {
    it('should render tree roles', () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData
        }
      })

      expect(container.querySelector('[role="tree"]')).toBeTruthy()

      const items = container.querySelectorAll('[role="treeitem"]')
      expect(items.length).toBeGreaterThan(0)
      expect(items[0].getAttribute('aria-level')).toBe('1')
    })

    it('should render empty state when no data', () => {
      const { getByText } = renderWithProps(Tree, {
        treeData: []
      })

      expect(getByText('No data')).toBeInTheDocument()
    })
    it('should not show children by default', () => {
      render(Tree, {
        props: {
          treeData: sampleTreeData
        }
      })

      expect(screen.getByText('Parent 1')).toBeInTheDocument()
      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()
    })

    it('should show all children when defaultExpandAll is true', () => {
      render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true
        }
      })

      expect(screen.getByText('Parent 1')).toBeInTheDocument()
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      expect(screen.getByText('Child 1-2')).toBeInTheDocument()
      expect(screen.getByText('Child 2-1')).toBeInTheDocument()
    })

    it('renders node icons and connector lines', () => {
      const iconData = [
        {
          key: '1',
          label: 'Parent 1',
          icon: h('span', { 'data-testid': 'tree-icon' }, 'I'),
          children: [{ key: '1-1', label: 'Child 1-1' }]
        }
      ]
      const { container } = render(Tree, {
        props: { treeData: iconData, defaultExpandAll: true, showLine: true }
      })

      expect(screen.getByTestId('tree-icon')).toBeInTheDocument()
      expect(container.querySelector('[class*="border-s"]')).toBeTruthy()
    })
  })

  describe('Expand/Collapse', () => {
    it('reuses row DOM by treeKeyId and keeps uncontrolled inputs on their own rows when rows shift', async () => {
      const nodeA: TreeNode = {
        key: 'a',
        label: 'Branch A',
        icon: h('input', { 'aria-label': 'input-a' }),
        children: [{ key: 'a1', label: 'Child A1', icon: h('input', { 'aria-label': 'input-a1' }) }]
      }
      const nodeB: TreeNode = {
        key: 'b',
        label: 'Leaf B',
        icon: h('input', { 'aria-label': 'input-b' })
      }
      const nodeNum: TreeNode = {
        key: 1,
        label: 'Numeric 1',
        icon: h('input', { 'aria-label': 'input-num-1' })
      }
      const { container, rerender } = render(Tree, {
        props: { treeData: [nodeA, nodeB, nodeNum] }
      })
      const rowByKey = (key: string) =>
        container.querySelector(`[data-tiger-treeitem-key="${key}"]`) as HTMLElement
      const inputIn = (row: HTMLElement) => row.querySelector('input') as HTMLInputElement
      const inputValues = () =>
        Array.from(container.querySelectorAll<HTMLInputElement>('[role="treeitem"] input')).map(
          (el) => el.value
        )

      const rowABefore = rowByKey('s:a')
      const rowBBefore = rowByKey('s:b')
      const rowNumBefore = rowByKey('n:1')
      const inputB = inputIn(rowBBefore)
      const inputNum = inputIn(rowNumBefore)
      inputB.value = 'typed-in-b'
      inputNum.value = 'typed-in-num'

      const toggleA = rowByKey('s:a').querySelector('button') as HTMLButtonElement
      await fireEvent.click(toggleA)
      await nextTick()

      expect(rowByKey('s:b')).toBe(rowBBefore)
      expect(inputIn(rowByKey('s:b'))).toBe(inputB)
      expect(inputB.value).toBe('typed-in-b')
      expect(rowByKey('n:1')).toBe(rowNumBefore)
      expect(inputIn(rowByKey('n:1'))).toBe(inputNum)
      expect(inputNum.value).toBe('typed-in-num')
      expect(inputValues()).toEqual(['', '', 'typed-in-b', 'typed-in-num'])

      await fireEvent.click(toggleA)
      await nextTick()
      expect(rowByKey('s:b')).toBe(rowBBefore)
      expect(inputIn(rowByKey('s:b'))).toBe(inputB)
      expect(inputValues()).toEqual(['', 'typed-in-b', 'typed-in-num'])

      await rerender({ treeData: [nodeNum, nodeA, nodeB] })
      await nextTick()
      expect(rowByKey('s:a')).toBe(rowABefore)
      expect(rowByKey('s:b')).toBe(rowBBefore)
      expect(inputIn(rowByKey('s:b'))).toBe(inputB)
      expect(rowByKey('n:1')).toBe(rowNumBefore)
      expect(inputIn(rowByKey('n:1'))).toBe(inputNum)
      expect(inputValues()).toEqual(['typed-in-num', '', 'typed-in-b'])

      rowBBefore.focus()
      await fireEvent.keyDown(rowBBefore, { key: 'ArrowUp' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(rowABefore)
    })

    it('should expand node when clicking expand icon', async () => {
      const { getByText, queryByText } = render(Tree, {
        props: {
          treeData: sampleTreeData
        }
      })

      expect(queryByText('Child 1-1')).not.toBeInTheDocument()

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await fireEvent.click(expandIcon)
        await nextTick()
      }

      expect(getByText('Child 1-1')).toBeInTheDocument()
    })
    it('should emit expand event when node expands', async () => {
      const onExpand = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          onExpand
        }
      })

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await fireEvent.click(expandIcon)
        await nextTick()
      }

      expect(onExpand).toHaveBeenCalled()
    })
  })

  describe('Keyboard', () => {
    it('should move focus with ArrowDown', async () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true
        }
      })

      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]

      items[0].focus()
      expect(document.activeElement).toBe(items[0])

      await fireEvent.keyDown(items[0], { key: 'ArrowDown' })
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(items[1])
    })

    it('should expand node with ArrowRight', async () => {
      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData
        }
      })

      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()

      const parentLabel = getByText('Parent 1')
      const parentItem = parentLabel.closest('[role="treeitem"]') as HTMLElement | null

      expect(parentItem).toBeTruthy()

      parentItem?.focus()
      await fireEvent.keyDown(parentItem!, { key: 'ArrowRight' })
      await nextTick()

      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    })

    it('should navigate only visible items when filtering', async () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          searchValue: 'Child 1',
          autoExpandParent: true
        }
      })

      expect(screen.queryByText('Parent 2')).not.toBeInTheDocument()

      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]
      expect(items.length).toBeGreaterThanOrEqual(2)

      items[0].focus()
      expect(document.activeElement).toBe(items[0])

      await fireEvent.keyDown(items[0], { key: 'ArrowDown' })
      await nextTick()
      await nextTick()

      expect(document.activeElement).toBe(items[1])
    })

    it('should keep focus after lazy-load expand', async () => {
      const onLoadData = vi.fn(async () => [{ key: '1-1', label: 'Child 1-1' }])

      const lazyTreeData = [{ key: '1', label: 'Parent 1' }]

      const { container } = render(Tree, {
        props: {
          treeData: lazyTreeData,
          loadData: onLoadData
        }
      })

      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]

      items[0].focus()
      expect(document.activeElement).toBe(items[0])

      await fireEvent.keyDown(items[0], { key: 'ArrowRight' })

      await nextTick()
      await nextTick()

      expect(onLoadData).toHaveBeenCalled()
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      expect(document.activeElement).toBe(items[0])
    })

    it('should support multiple selection with Enter', async () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          selectionMode: 'multiple'
        }
      })

      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]

      items[0].focus()
      await fireEvent.keyDown(items[0], { key: 'Enter' })
      await nextTick()

      await fireEvent.keyDown(items[0], { key: 'ArrowDown' })
      await nextTick()
      await fireEvent.keyDown(items[1], { key: 'Enter' })
      await nextTick()

      expect(items[0].getAttribute('aria-selected')).toBe('true')
      expect(items[1].getAttribute('aria-selected')).toBe('true')
    })

    it('should not cascade check when checkStrictly is true (Space)', async () => {
      const onCheck = vi.fn()

      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          checkable: true,
          checkStrictly: true,
          onCheck
        }
      })

      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]

      items[0].focus()
      await fireEvent.keyDown(items[0], { key: ' ' })
      await nextTick()
      await nextTick()

      expect(items[0].getAttribute('aria-checked')).toBe('true')
      expect(items[1].getAttribute('aria-checked')).toBe('false')
      expect(onCheck).toHaveBeenCalled()

      const lastCall = onCheck.mock.calls.at(-1)
      const checkedKeys = (lastCall?.[0] as Array<string | number>) ?? []
      expect(checkedKeys).toContain('1')
      expect(checkedKeys).not.toContain('1-1')
    })

    it('handles Home, End, ArrowUp, ArrowLeft, Escape, and expandable Space paths', async () => {
      const { container } = render(Tree, {
        props: { treeData: sampleTreeData, defaultExpandAll: true, selectable: false }
      })
      const items = Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]

      items[2].focus()
      await fireEvent.keyDown(items[2], { key: 'Home' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(items[0])

      await fireEvent.keyDown(items[0], { key: 'End' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(items[4])

      await fireEvent.keyDown(items[4], { key: 'ArrowUp' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(items[3])

      await fireEvent.keyDown(items[3], { key: 'ArrowLeft' })
      await nextTick()
      expect(screen.queryByText('Child 2-1')).not.toBeInTheDocument()

      const child = screen.getByText('Child 1-1').closest('[role="treeitem"]') as HTMLElement
      child.focus()
      await fireEvent.keyDown(child, { key: 'Escape' })
      await nextTick()
      await nextTick()
      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()

      const parent = screen.getByText('Parent 1').closest('[role="treeitem"]') as HTMLElement
      parent.focus()
      await fireEvent.keyDown(parent, { key: ' ' })
      await nextTick()
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    })

    it('uses Enter to expand when selection is disabled', async () => {
      const { container } = render(Tree, {
        props: { treeData: sampleTreeData, selectionMode: 'none' }
      })
      const parent = container.querySelector('[role="treeitem"]') as HTMLElement
      parent.focus()

      await fireEvent.keyDown(parent, { key: 'Enter' })
      await nextTick()

      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      expect(parent).not.toHaveAttribute('aria-selected')
    })

    it('ignores bubbled keydown from nested trees and honors custom root role', async () => {
      const innerTree = h(Tree, {
        treeData: [
          { key: 'i1', label: 'InnerOne' },
          { key: 'shared', label: 'InnerShared', disabled: true },
          { key: 'iz', label: 'ZooInner' }
        ],
        'data-testid': 'inner-tree'
      })
      const { container } = render(Tree, {
        props: {
          treeData: [
            { key: 'o1', label: 'OuterOne', icon: h('div', {}, [innerTree]) },
            { key: 'shared', label: 'OuterShared' },
            { key: 'oz', label: 'ZebraOuter' }
          ]
        },
        attrs: { role: 'treegrid' }
      })
      const outerTreeEl = container.querySelector('[role="treegrid"]') as HTMLElement
      const innerTreeEl = container.querySelector(
        '[data-testid="inner-tree"] [role="tree"]'
      ) as HTMLElement

      const innerOne = innerTreeEl.querySelector('[data-tiger-treeitem-key="s:i1"]') as HTMLElement
      innerOne.focus()
      await fireEvent.keyDown(innerOne, { key: 'z' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(
        innerTreeEl.querySelector('[data-tiger-treeitem-key="s:iz"]')
      )

      const innerDisabled = innerTreeEl.querySelector(
        '[data-tiger-treeitem-key="s:shared"]'
      ) as HTMLElement
      innerDisabled.focus()
      await fireEvent.keyDown(innerDisabled, { key: 'ArrowDown' })
      await nextTick()
      expect(document.activeElement).toBe(innerDisabled)

      const notPrevented = innerDisabled.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      )
      await nextTick()
      expect(notPrevented).toBe(true)
      const outerShared = outerTreeEl.querySelector(
        ':scope > [data-tiger-treeitem-key="s:shared"]'
      ) as HTMLElement
      expect(outerShared.getAttribute('aria-selected')).toBe('false')

      const outerFirst = outerTreeEl.querySelector(
        ':scope > [data-tiger-treeitem-key="s:o1"]'
      ) as HTMLElement
      outerFirst.focus()
      await fireEvent.keyDown(outerFirst, { key: 'ArrowDown' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(outerShared)
    })

    it('leaves native inline controls to themselves and keeps expand toggle working', async () => {
      const { container } = render(Tree, {
        props: {
          treeData: [
            {
              key: 'r1',
              label: 'RowOne',
              icon: h('div', {}, [
                h('button', { type: 'button', 'data-inline-btn': '' }, 'Action'),
                h('input', { 'data-inline-input': '' })
              ]),
              children: [{ key: 'r1-1', label: 'ChildOne' }]
            },
            { key: 'r2', label: 'RowTwo' },
            { key: 'z1', label: 'Zebra' }
          ]
        }
      })
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:r1"]') as HTMLElement
      const row2 = container.querySelector('[data-tiger-treeitem-key="s:r2"]') as HTMLElement
      const btn = container.querySelector('[data-inline-btn]') as HTMLElement
      const input = container.querySelector('[data-inline-input]') as HTMLInputElement

      const pressOn = (el: HTMLElement, key: string): boolean => {
        el.focus()
        return el.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        )
      }

      expect(pressOn(btn, 'ArrowDown')).toBe(true)
      expect(document.activeElement).toBe(btn)
      expect(pressOn(btn, 'Enter')).toBe(true)
      expect(row1.getAttribute('aria-selected')).toBe('false')

      expect(pressOn(input, 'z')).toBe(true)
      await nextTick()
      expect(document.activeElement).toBe(input)

      const expandBtn = row1.querySelector('button[aria-hidden="true"]') as HTMLElement
      expandBtn.focus()
      await fireEvent.keyDown(expandBtn, { key: 'ArrowRight' })
      await nextTick()
      expect(row1.getAttribute('aria-expanded')).toBe('true')

      row1.focus()
      await fireEvent.keyDown(row1, { key: 'ArrowDown' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'ChildOne' }))
      row2.focus()
      await fireEvent.keyDown(row2, { key: 'z' })
      await nextTick()
      await nextTick()
      expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Zebra' }))
    })

    it('ignores Ctrl/Alt/Meta typeahead characters while keeping Shift and plain letters', async () => {
      const pushed: string[] = []
      const originalCreate = core.createTypeaheadHighlight
      const spy = vi.spyOn(core, 'createTypeaheadHighlight').mockImplementation((timeout) => {
        const instance = originalCreate(timeout)
        return {
          ...instance,
          push(character, labels, fromIndex, disabled, now) {
            pushed.push(character)
            return instance.push(character, labels, fromIndex, disabled, now)
          }
        }
      })
      const windowKeyDown = vi.fn()
      window.addEventListener('keydown', windowKeyDown)
      try {
        const { container } = render(Tree, {
          props: {
            treeData: [
              { key: 'alpha', label: 'Alpha' },
              { key: 'beta', label: 'Beta' }
            ]
          }
        })
        const alpha = container.querySelector('[data-tiger-treeitem-key="s:alpha"]') as HTMLElement
        const beta = container.querySelector('[data-tiger-treeitem-key="s:beta"]') as HTMLElement
        alpha.focus()
        for (const modifier of ['ctrlKey', 'altKey', 'metaKey'] as const) {
          pushed.length = 0
          const notPrevented = alpha.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: 'b',
              [modifier]: true,
              bubbles: true,
              cancelable: true
            })
          )
          await nextTick()
          expect(notPrevented).toBe(true)
          expect(pushed).toEqual([])
          expect(document.activeElement).toBe(alpha)
        }
        expect(windowKeyDown).toHaveBeenCalledTimes(3)

        alpha.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'B',
            shiftKey: true,
            bubbles: true,
            cancelable: true
          })
        )
        await nextTick()
        await nextTick()
        expect(document.activeElement).toBe(beta)

        windowKeyDown.mockClear()
        beta.dispatchEvent(
          new KeyboardEvent('keydown', {
            key: 'a',
            metaKey: true,
            bubbles: true,
            cancelable: true
          })
        )
        await nextTick()
        expect(windowKeyDown).toHaveBeenCalledTimes(1)
        expect(document.activeElement).toBe(beta)
        await fireEvent.keyDown(beta, { key: 'Home' })
        await nextTick()
        await nextTick()
        expect(document.activeElement).toBe(alpha)
        await fireEvent.keyDown(alpha, { key: 'b' })
        await nextTick()
        await nextTick()
        expect(document.activeElement).toBe(beta)
      } finally {
        window.removeEventListener('keydown', windowKeyDown)
        spy.mockRestore()
      }
    })

    it('leaves ARIA custom controls and contenteditable alone while keeping row keys working', async () => {
      const customControls: Array<[string, Record<string, unknown>]> = [
        ['div', { role: 'button', tabindex: 0 }],
        ['div', { role: 'checkbox', tabindex: 0, 'aria-checked': 'false' }],
        ['span', { role: 'switch', tabindex: 0, 'aria-checked': 'false' }],
        ['span', { role: 'link', tabindex: 0 }],
        ['div', { role: 'option', tabindex: 0 }],
        ['div', { role: 'tab', tabindex: 0 }],
        ['div', { role: 'menuitem', tabindex: 0 }],
        ['div', { role: 'slider', tabindex: 0 }],
        ['div', { role: 'combobox', tabindex: 0 }],
        ['div', { contenteditable: 'true', 'data-ce': 'true' }],
        ['summary', {}]
      ]
      const icon = h(
        'div',
        {},
        customControls.map(([tag, props], index) =>
          h(tag, { ...props, key: index, 'data-custom': String(index) }, `C${index}`)
        )
      )
      const onSelect = vi.fn()
      const onCheck = vi.fn()
      const { container } = render(Tree, {
        props: {
          treeData: [
            { key: 'r1', label: 'Alpha', icon, children: [{ key: 'c1', label: 'ChildOne' }] },
            { key: 'r2', label: 'Beta' },
            { key: 'z1', label: 'Zebra' }
          ],
          selectable: true,
          checkable: true,
          onSelect,
          onCheck
        }
      })
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:r1"]') as HTMLElement
      const press = async (el: HTMLElement, key: string): Promise<boolean> => {
        el.focus()
        const notPrevented = el.dispatchEvent(
          new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
        )
        await nextTick()
        await nextTick()
        return notPrevented
      }

      for (let index = 0; index < customControls.length; index++) {
        const control = row1.querySelector(`[data-custom="${index}"]`) as HTMLElement
        for (const key of ['ArrowDown', 'z', 'Enter', ' ']) {
          expect(await press(control, key)).toBe(true)
          expect(document.activeElement).toBe(control)
        }
      }
      expect(onSelect).not.toHaveBeenCalled()
      expect(onCheck).not.toHaveBeenCalled()
      expect(row1.getAttribute('aria-checked')).toBe('false')

      const expandBtn = row1.querySelector('button[aria-hidden="true"]') as HTMLElement
      expect(
        await press(expandBtn.querySelector('svg') as unknown as HTMLElement, 'ArrowRight')
      ).toBe(false)
      expect(row1.getAttribute('aria-expanded')).toBe('true')

      expect(await press(row1, 'ArrowDown')).toBe(false)
      expect(document.activeElement).toBe(
        container.querySelector('[data-tiger-treeitem-key="s:c1"]')
      )
      expect(await press(row1, 'Enter')).toBe(false)
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(await press(row1, ' ')).toBe(false)
      expect(onCheck).toHaveBeenCalledTimes(1)
      expect(await press(row1, 'z')).toBe(false)
      expect(document.activeElement).toBe(
        container.querySelector('[data-tiger-treeitem-key="s:z1"]')
      )
    })

    it('keeps focus on inline input and button across geometry updates and row keys', async () => {
      const data = [
        { key: 'r1', label: 'Alpha' },
        {
          key: 'r2',
          label: 'Beta',
          icon: h('div', [
            h('input', { 'aria-label': 'vue-inline-name' }),
            h('button', { type: 'button', 'aria-label': 'vue-inline-action' }, 'Act')
          ])
        },
        { key: 'r3', label: 'Gamma' }
      ]
      const { container, rerender } = render(Tree, { props: { treeData: data, itemHeight: 32 } })
      const rows = () =>
        Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]
      const input = container.querySelector('[aria-label="vue-inline-name"]') as HTMLInputElement
      const button = container.querySelector(
        '[aria-label="vue-inline-action"]'
      ) as HTMLButtonElement
      const settle = async () => {
        await nextTick()
        await nextTick()
        await Promise.resolve()
      }

      rows()[0].focus()
      await settle()
      input.focus()
      await settle()
      expect(document.activeElement).toBe(input)

      await rerender({ treeData: data, itemHeight: 40 })
      await settle()
      expect(document.activeElement).toBe(input)

      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      await settle()
      expect(document.activeElement).toBe(input)

      button.focus()
      await settle()
      expect(document.activeElement).toBe(button)

      rows()[0].focus()
      rows()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
      await settle()
      expect(document.activeElement).toBe(rows()[1])
    })
  })

  describe('Selection', () => {
    it('should select node when selectable is true', async () => {
      const onSelect = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          selectable: true,
          onSelect
        }
      })

      await fireEvent.click(getByText('Parent 1'))
      await nextTick()

      expect(onSelect).toHaveBeenCalled()
    })

    it('should not select node when selectable is false', async () => {
      const onSelect = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          selectable: false,
          onSelect
        }
      })

      await fireEvent.click(getByText('Parent 1'))
      await nextTick()

      expect(onSelect).not.toHaveBeenCalled()
    })

    it('should not select disabled node', async () => {
      const onSelect = vi.fn()
      const dataWithDisabled = [
        { key: '1', label: 'Node 1', disabled: true },
        { key: '2', label: 'Node 2' }
      ]

      const { getByText } = render(Tree, {
        props: {
          treeData: dataWithDisabled,
          selectable: true,
          onSelect
        }
      })

      await fireEvent.click(getByText('Node 1'))
      await nextTick()

      expect(onSelect).not.toHaveBeenCalled()
    })

    it('uses multiple as multi-select when selectionMode is omitted', () => {
      render(Tree, {
        props: {
          treeData: sampleTreeData,
          multiple: true
        }
      })

      expect(screen.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
    })
  })

  describe('Checkable', () => {
    it('should render checkboxes when checkable is true', () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true
        }
      })

      const checkboxes = container.querySelectorAll('[data-tiger-tree-check]')
      expect(checkboxes.length).toBeGreaterThan(0)
    })

    it('should check node when clicking checkbox', async () => {
      const onCheck = vi.fn()

      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true,
          onCheck
        }
      })

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await fireEvent.click(checkbox)
        await nextTick()
      }

      expect(onCheck).toHaveBeenCalled()
    })

    it('should check all children when checking parent (cascade mode)', async () => {
      const onCheck = vi.fn()

      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true,
          checkStrictly: false,
          defaultExpandAll: true,
          onCheck
        }
      })

      const checkboxes = container.querySelectorAll('[data-tiger-tree-check]')
      const parentCheckbox = checkboxes[0] as HTMLInputElement

      await fireEvent.click(parentCheckbox)
      await nextTick()

      expect(onCheck).toHaveBeenCalled()
      // In cascade mode, checking parent should include children
      const checkedKeys = onCheck.mock.calls[0][0]
      expect(checkedKeys.length).toBeGreaterThan(1)
    })

    it('should only check parent when checkStrictly is true', async () => {
      const onCheck = vi.fn()

      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true,
          checkStrictly: true,
          onCheck
        }
      })

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await fireEvent.click(checkbox)
        await nextTick()
      }

      expect(onCheck).toHaveBeenCalled()
      const checkedKeys = onCheck.mock.calls[0][0]
      expect(checkedKeys).toHaveLength(1)
    })

    it('should not check disabled node', async () => {
      const onCheck = vi.fn()
      const dataWithDisabled = [
        { key: '1', label: 'Node 1', disabled: true },
        { key: '2', label: 'Node 2' }
      ]

      const { container } = render(Tree, {
        props: {
          treeData: dataWithDisabled,
          checkable: true,
          onCheck
        }
      })

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await fireEvent.click(checkbox)
        await nextTick()
      }

      expect(onCheck).not.toHaveBeenCalled()
    })
  })

  describe('Filter', () => {
    it('should filter nodes based on filter value', async () => {
      const { getByText, queryByText, rerender } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          searchValue: ''
        }
      })

      expect(getByText('Parent 1')).toBeInTheDocument()
      expect(getByText('Parent 2')).toBeInTheDocument()

      await rerender({
        searchValue: 'Parent 1'
      })
      await nextTick()

      expect(getByText('Parent 1')).toBeInTheDocument()
      expect(queryByText('Parent 2')).not.toBeInTheDocument()
    })
  })

  describe('Block Node', () => {
    it('should apply block node styles when blockNode is true', () => {
      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          blockNode: true
        }
      })

      const node = getByText('Parent 1').closest('[role="treeitem"]')
      expect(node).toBeTruthy()
    })
  })

  describe('Events', () => {
    it('ignores row clicks from inline controls and nested trees', async () => {
      const onNodeClick = vi.fn()
      const onSelect = vi.fn()
      const loadData = vi.fn(() => Promise.resolve([]))
      const innerTree = h(Tree, {
        treeData: [{ key: 'inner-1', label: 'InnerNode' }],
        'data-testid': 'inner-tree'
      })
      const { container, getByText } = render(Tree, {
        props: {
          treeData: [
            {
              key: 'p1',
              label: 'OuterOne',
              icon: h('div', {}, [
                h('button', { type: 'button', 'data-c': 'btn' }, 'Act'),
                h('a', { href: '#x', 'data-c': 'link' }, 'Go'),
                h('input', { id: 'o337-cb', type: 'checkbox', 'data-c': 'input' }),
                h('label', { for: 'o337-cb', 'data-c': 'label' }, 'Lab'),
                h('label', { 'data-c': 'orphan-label' }, 'Plain'),
                innerTree
              ]),
              children: [{ key: 'p1-c1', label: 'ChildP1' }]
            },
            { key: 'r2', label: 'SecondRow', isLeaf: true },
            {
              key: 'lazy',
              label: 'LazyRow',
              isLeaf: false,
              icon: h('button', { type: 'button', 'data-c': 'lazy-btn' }, 'Load')
            }
          ],
          expandOnClick: true,
          selectable: true,
          checkable: true,
          loadData,
          onNodeClick,
          onSelect
        }
      })
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:p1"]') as HTMLElement
      const row2 = container.querySelector('[data-tiger-treeitem-key="s:r2"]') as HTMLElement
      await fireEvent.click(getByText('SecondRow'))
      await nextTick()
      expect(onSelect).toHaveBeenCalledTimes(1)
      onNodeClick.mockClear()
      onSelect.mockClear()
      for (const name of ['btn', 'link', 'input', 'label', 'orphan-label']) {
        const el = container.querySelector(`[data-c="${name}"]`) as HTMLElement
        const notPrevented = el.dispatchEvent(
          new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        )
        if (name === 'input') {
          expect(notPrevented).toBe(true)
        } else if (name === 'label' || name === 'orphan-label') {
          // Preventing mousedown skips fallback focus on the row root; label for=input
          // moves focus straight to its control while an orphan label keeps focus put.
          expect(notPrevented).toBe(false)
          if (name === 'label') {
            ;(container.querySelector('#o337-cb') as HTMLElement).focus()
            await nextTick()
          }
        }
        await fireEvent.click(el)
      }
      const innerRow = container.querySelector(
        '[data-testid="inner-tree"] [data-tiger-treeitem-key="s:inner-1"]'
      ) as HTMLElement
      await fireEvent.click(innerRow)
      await fireEvent.click(container.querySelector('[data-c="lazy-btn"]') as HTMLElement)
      await nextTick()

      expect(onNodeClick).not.toHaveBeenCalled()
      expect(onSelect).not.toHaveBeenCalled()
      expect(loadData).not.toHaveBeenCalled()
      expect(row1.getAttribute('aria-expanded')).toBe('false')
      expect(row1.getAttribute('aria-selected')).toBe('false')
      expect(row1.getAttribute('tabindex')).toBe('-1')
      expect(row2.getAttribute('aria-selected')).toBe('true')
      expect(row2.getAttribute('tabindex')).toBe('0')
    })

    it('keeps row text, managed toggle, checkbox and row-root clicks working', async () => {
      const onNodeClick = vi.fn()
      const onSelect = vi.fn()
      const onCheck = vi.fn()
      const { container, getByText } = render(Tree, {
        props: {
          treeData: [
            { key: 'p1', label: 'OuterOne', children: [{ key: 'c1', label: 'ChildOne' }] }
          ],
          expandOnClick: true,
          selectable: true,
          checkable: true,
          onNodeClick,
          onSelect,
          onCheck
        }
      })
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:p1"]') as HTMLElement
      await fireEvent.click(getByText('OuterOne'))
      await nextTick()
      expect(onNodeClick).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(row1.getAttribute('aria-expanded')).toBe('true')
      expect(row1.getAttribute('aria-selected')).toBe('true')
      expect(row1.getAttribute('tabindex')).toBe('0')

      const expandBtn = row1.querySelector('button[aria-hidden="true"]') as HTMLElement
      await fireEvent.click(expandBtn.querySelector('svg') as SVGElement)
      await nextTick()
      expect(row1.getAttribute('aria-expanded')).toBe('false')

      await fireEvent.click(row1.querySelector('[data-tiger-tree-check]') as HTMLElement)
      await nextTick()
      expect(onCheck).toHaveBeenCalledTimes(1)
      expect(row1.getAttribute('aria-checked')).toBe('true')
      expect(onNodeClick).toHaveBeenCalledTimes(1)

      row1.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }))
      await nextTick()
      expect(onNodeClick).toHaveBeenCalledTimes(2)
    })
    it('should emit node-click event when node is clicked', async () => {
      const onNodeClick = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          onNodeClick
        }
      })

      await fireEvent.click(getByText('Parent 1'))
      await nextTick()

      expect(onNodeClick).toHaveBeenCalled()
    })

    it('should emit node-expand event when node expands', async () => {
      const onNodeExpand = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          onNodeExpand
        }
      })

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await fireEvent.click(expandIcon)
        await nextTick()
      }

      expect(onNodeExpand).toHaveBeenCalled()
    })

    it('should emit node-collapse event when node collapses', async () => {
      const onNodeCollapse = vi.fn()

      const { getByText } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          onNodeCollapse
        }
      })

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await fireEvent.click(expandIcon)
        await nextTick()
      }

      expect(onNodeCollapse).toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('places custom role on the tree container with working keyboard, labelling and nested ownership', async () => {
      const innerTree = h(Tree, {
        treeData: [
          { key: 'i1', label: 'InnerOne' },
          { key: 'shared', label: 'InnerTwo' }
        ],
        selectable: true
      })
      const { container } = render(Tree, {
        props: {
          treeData: [
            { key: 'o1', label: 'OuterOne', icon: innerTree },
            { key: 'shared', label: 'OuterTwo' },
            { key: 'o3', label: 'OuterThree' }
          ],
          searchable: true,
          multiple: true,
          selectable: true
        },
        attrs: {
          role: 'treegrid',
          id: 'outer-tree',
          'data-custom': 'yes',
          'aria-labelledby': 'outer-label',
          'aria-label': 'ignored-label'
        }
      })

      expect(container.querySelectorAll('[role="treegrid"]')).toHaveLength(1)
      const outerGrid = container.querySelector('[role="treegrid"]') as HTMLElement
      expect(outerGrid.querySelector(':scope > [role="tree"]')).toBeNull()
      expect(
        Array.from(outerGrid.querySelectorAll<HTMLElement>('[role="tree"]')).every(
          (el) => el.closest('[data-tiger-treeitem-key]') != null
        )
      ).toBe(true)
      const wrapper = container.firstElementChild as HTMLElement
      expect(wrapper.hasAttribute('role')).toBe(false)
      expect(wrapper.getAttribute('id')).toBe('outer-tree')
      expect(wrapper.getAttribute('data-custom')).toBe('yes')
      expect(outerGrid.parentElement).toBe(wrapper)
      expect(outerGrid.getAttribute('aria-labelledby')).toBe('outer-label')
      expect(outerGrid.hasAttribute('aria-label')).toBe(false)
      expect(outerGrid.getAttribute('aria-multiselectable')).toBe('true')
      expect(wrapper.querySelector('input[type="search"]')?.closest('[role]')).toBeNull()

      const outerRows = Array.from(
        outerGrid.querySelectorAll<HTMLElement>(':scope > [data-tiger-treeitem-key]')
      )
      expect(outerRows).toHaveLength(3)
      outerRows[0].focus()
      await fireEvent.keyDown(outerRows[0], { key: 'ArrowDown' })
      await nextTick()
      expect(document.activeElement).toBe(outerRows[1])
      await fireEvent.keyDown(outerRows[1], { key: 'End' })
      await nextTick()
      expect(document.activeElement).toBe(outerRows[2])
      await fireEvent.keyDown(outerRows[2], { key: 'Home' })
      await nextTick()
      expect(document.activeElement).toBe(outerRows[0])

      const innerTreeEl = outerRows[0].querySelector('[data-tiger-tree-root]') as HTMLElement
      expect(innerTreeEl.getAttribute('role')).toBe('tree')
      const innerRows = Array.from(
        innerTreeEl.querySelectorAll<HTMLElement>('[data-tiger-treeitem-key]')
      )
      innerRows[0].focus()
      await fireEvent.keyDown(innerRows[0], { key: 'ArrowDown' })
      await nextTick()
      expect(document.activeElement).toBe(innerRows[1])
      fireEvent.keyDown(innerRows[1], { key: 'Enter' })
      await nextTick()
      expect(innerRows[1].getAttribute('aria-selected')).toBe('true')
      expect(outerRows[1].getAttribute('aria-selected')).toBe('false')

      const plain = render(Tree, { props: { treeData: sampleTreeData } })
      const defaultTree = plain.container.querySelector('[data-tiger-tree-root]') as HTMLElement
      expect(defaultTree.getAttribute('role')).toBe('tree')
      expect(plain.container.firstElementChild?.hasAttribute('role')).toBe(false)

      const empty = render(Tree, {
        props: { treeData: [] },
        attrs: { role: 'treegrid' }
      })
      expect(empty.container.querySelector('[role="treegrid"]')).toBeNull()
      expect(empty.container.firstElementChild?.hasAttribute('role')).toBe(false)

      // treegrid per ARIA expects row children while Tree rows are treeitem; verify
      // no other axe rules fail (such as nesting a second role=tree inside treegrid).
      const results = await axe(container, {
        rules: {
          'aria-required-children': { enabled: false },
          'aria-required-parent': { enabled: false }
        }
      })
      expect(results.violations).toEqual([])
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true,
          defaultExpandAll: true,
          searchable: true
        }
      })

      await expectNoA11yViolations(container)
    })

    it('names the tree from the locale object', () => {
      render({
        components: { Tree, ConfigProvider },
        template:
          '<ConfigProvider :locale="locale"><Tree :tree-data="treeData" /></ConfigProvider>',
        setup: () => ({ locale: zhCN, treeData: sampleTreeData })
      })
      expect(screen.getByRole('tree')).toHaveAttribute('aria-label', '树')
    })
  })

  describe('Controlled Mode', () => {
    it('should work in controlled mode for expanded keys', async () => {
      const onExpand = vi.fn()

      const { getByText, queryByText, rerender } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          expandedKeys: [] as (string | number)[],
          onExpand
        }
      })

      expect(queryByText('Child 1-1')).not.toBeInTheDocument()

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await fireEvent.click(expandIcon)
        await nextTick()
      }

      expect(onExpand).toHaveBeenCalled()

      // Manually update expandedKeys
      await rerender({ expandedKeys: ['1'] })
      await nextTick()

      expect(getByText('Child 1-1')).toBeInTheDocument()
    })

    it('should work in controlled mode for checked keys', async () => {
      const onCheck = vi.fn()

      const { container, rerender } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          checkable: true,
          checkedKeys: [] as (string | number)[],
          onCheck
        }
      })

      const checkbox = container.querySelector('[data-tiger-tree-check]') as HTMLElement
      expect(checkbox.getAttribute('data-checked')).toBe('false')

      await fireEvent.click(checkbox)
      await nextTick()

      expect(onCheck).toHaveBeenCalled()

      // Manually update checkedKeys
      await rerender({ checkedKeys: ['1'] })
      await nextTick()

      const updatedCheckbox = container.querySelector('[data-tiger-tree-check]') as HTMLElement
      expect(updatedCheckbox.getAttribute('data-checked')).toBe('true')
    })

    it('supports controlled selected keys and multiple selection mode', () => {
      render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          selectionMode: 'multiple',
          selectedKeys: ['1', '1-1']
        }
      })

      expect(screen.getByText('Parent 1').closest('[role="treeitem"]')).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(screen.getByText('Child 1-1').closest('[role="treeitem"]')).toHaveAttribute(
        'aria-selected',
        'true'
      )
      expect(screen.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
    })
  })

  describe('Drag and drop', () => {
    it('proposes a drop once and waits for the parent to apply the new tree', async () => {
      const onUpdate = vi.fn<(tree: TreeNode[]) => void>()
      const onDrop = vi.fn()
      const { getAllByRole, rerender } = render(Tree, {
        props: {
          treeData: sampleTreeData,
          defaultExpandAll: true,
          draggable: true,
          'onUpdate:treeData': onUpdate,
          onDrop
        }
      })
      const items = getAllByRole('treeitem')

      await fireEvent.dragStart(items[1])
      await fireEvent.dragOver(items[2])
      await fireEvent.drop(items[2])

      expect(onUpdate).toHaveBeenCalledTimes(1)
      expect(onUpdate).toHaveBeenCalledBefore(onDrop)
      const [treeData] = onUpdate.mock.calls[0]
      expect(onDrop).toHaveBeenCalledExactlyOnceWith({
        dragKey: '1-1',
        dropKey: '1-2',
        dropPosition: 'inside',
        treeData
      })
      expect(getAllByRole('treeitem')[1]).toHaveTextContent('Child 1-1')

      await rerender({ treeData })
      expect(getAllByRole('treeitem')[1]).toHaveTextContent('Child 1-2')
      expect(getAllByRole('treeitem')[2]).toHaveAttribute('aria-level', '3')
    })

    it('ignores self drops and disabled draggable nodes', async () => {
      const disabledData = [
        { key: 'disabled', label: 'Disabled', disabled: true },
        { key: 'target', label: 'Target' }
      ]
      const { container, emitted } = render(Tree, {
        props: { treeData: disabledData, draggable: true }
      })
      const items = container.querySelectorAll('[role="treeitem"]')

      expect(items[0]).not.toHaveAttribute('draggable')
      await fireEvent.dragStart(items[1])
      await fireEvent.drop(items[1])
      await fireEvent.dragEnd(items[1])

      expect(emitted().drop).toBeUndefined()
    })
  })

  // v0.6.0 — searchable
  describe('Searchable (v0.6.0)', () => {
    it.each([
      { locale: undefined, label: 'Search' },
      { locale: zhCN, label: '搜索' }
    ])('names the search input as $label', ({ locale, label }) => {
      renderWithProps(Tree, {
        treeData: sampleTreeData,
        searchable: true,
        locale
      })
      expect(screen.getByRole('searchbox', { name: label })).toHaveAttribute('aria-label', label)
    })
    it('filters tree nodes when typing in search input', async () => {
      renderWithProps(Tree, {
        treeData: sampleTreeData,
        searchable: true,
        defaultExpandAll: true
      })
      const input = screen.getByRole('searchbox')

      await fireEvent.update(input, 'Child 1-1')
      await nextTick()
      await nextTick()

      expect(input).toHaveValue('Child 1-1')
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      expect(screen.queryByText('Parent 2')).not.toBeInTheDocument()
    })
  })

  describe('Virtual scrolling', () => {
    it('renders only a subset of items when virtual is enabled', () => {
      const largeTree = Array.from({ length: 500 }, (_, i) => ({
        key: `n-${i}`,
        label: `Node ${i}`
      }))

      const { container } = renderWithProps(Tree, {
        treeData: largeTree,
        virtual: true,
        height: 200,
        itemHeight: 32
      })

      const items = container.querySelectorAll('[role="treeitem"]')
      expect(items.length).toBeGreaterThan(0)
      expect(items.length).toBeLessThan(50)
    })

    it('does not recompute the tree view when only focus moves under virtualization', async () => {
      const largeTree = Array.from({ length: 1000 }, (_, i) => ({
        key: `n-${i}`,
        label: `Node ${i + 1}`
      }))
      const viewSpy = vi.spyOn(core, 'resolveTreeView')
      const { container } = render(Tree, {
        props: { treeData: largeTree, virtual: true, height: 400, itemHeight: 40 }
      })
      const first = container.querySelector<HTMLElement>('[role="treeitem"]')!
      first.focus()
      await nextTick()
      const baseCalls = viewSpy.mock.calls.length
      for (let i = 0; i < 30; i += 1) {
        const active = document.activeElement as HTMLElement
        active.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
        await nextTick()
      }
      const items = container.querySelectorAll('[role="treeitem"]')
      const focused = document.activeElement as HTMLElement
      const recomputeCalls = viewSpy.mock.calls.length - baseCalls
      viewSpy.mockRestore()
      expect(recomputeCalls).toBe(0)
      expect(focused.getAttribute('data-tiger-treeitem-key')).toBe('s:n-30')
      expect(focused.tabIndex).toBe(0)
      expect(items.length).toBe(20)
    })
  })

  it('reports the full loaded keys in completion order before the parent writes back', async () => {
    const pending = new Map<TreeNodeKey, (children: TreeNode[]) => void>()
    const events: unknown[] = []
    const { getByRole } = render(Tree, {
      props: {
        treeData: [
          { key: '1', label: 'A', isLeaf: false },
          { key: 1, label: 'B', isLeaf: false }
        ],
        loadedKeys: ['existing', 'existing'],
        loadData: (node: TreeNode) =>
          new Promise<TreeNode[]>((resolve) => pending.set(node.key, resolve)),
        onLoad: (node: TreeNode, children: TreeNode[]) => events.push(['load', node.key, children]),
        'onUpdate:loadedKeys': (keys: TreeNodeKey[]) => events.push(['keys', keys]),
        'onUpdate:treeData': () => events.push('tree')
      }
    })
    await fireEvent.click(getByRole('treeitem', { name: 'A' }))
    await fireEvent.click(getByRole('treeitem', { name: 'B' }))
    const children = [{ key: 'child', label: 'Child', isLeaf: true }]
    pending.get(1)!(children)
    pending.get('1')!([])
    await nextTick()

    expect(events).toEqual([
      ['load', 1, children],
      ['keys', ['existing', 1]],
      'tree',
      ['load', '1', []],
      ['keys', ['existing', 1, '1']],
      'tree'
    ])
  })

  it('omits failed loads and discards both cached and pending keys on tree replacement', async () => {
    let finishLate!: (children: TreeNode[]) => void
    const late = new Promise<TreeNode[]>((resolve) => {
      finishLate = resolve
    })
    const loadData = (node: TreeNode): Promise<TreeNode[]> => {
      if (node.key === 'failed') return Promise.reject(new Error('failed'))
      return node.key === 'late' ? late : Promise.resolve([])
    }
    const { getByRole, rerender, emitted } = render(Tree, {
      props: {
        treeData: ['a', 'late', 'failed', 'b'].map((key) => ({ key, label: key, isLeaf: false })),
        loadData
      }
    })
    for (const name of ['a', 'late', 'failed', 'b']) {
      await fireEvent.click(getByRole('treeitem', { name }))
    }
    await rerender({ treeData: [{ key: 'new', label: 'New', isLeaf: false }], loadData })
    finishLate([])
    await fireEvent.click(getByRole('treeitem', { name: 'New' }))
    expect(emitted()['update:loadedKeys']).toEqual([[['a']], [['a', 'b']], [['new']]])
    expect(emitted().load).toHaveLength(3)
  })

  it('discards a completed lazy cache when treeData is replaced', async () => {
    let resolveLoad!: (children: { key: string; label: string; isLeaf?: boolean }[]) => void
    const loadData = vi.fn(
      () =>
        new Promise<{ key: string; label: string; isLeaf?: boolean }[]>((resolve) => {
          resolveLoad = resolve
        })
    )
    const props = {
      treeData: [{ key: '1', label: 'Parent 1', isLeaf: false }],
      loadData,
      selectionMode: 'single' as const
    }
    const { getByRole, rerender } = render(Tree, { props })
    await fireEvent.click(getByRole('treeitem', { name: 'Parent 1' }))
    expect(loadData).toHaveBeenCalledTimes(1)
    resolveLoad([{ key: '1-1', label: 'Child 1-1', isLeaf: true }])
    await nextTick()
    await nextTick()
    expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    await rerender({ ...props, treeData: [{ key: '1', label: 'Replacement', isLeaf: false }] })
    await nextTick()
    await nextTick()
    expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()
    await fireEvent.click(getByRole('treeitem', { name: 'Replacement' }))
    expect(loadData).toHaveBeenCalledTimes(2)
  })

  it('keeps the loaded state when the parent echoes the emitted tree', async () => {
    let resolveLoad!: (children: { key: string; label: string; isLeaf?: boolean }[]) => void
    const loadData = vi.fn(
      () =>
        new Promise<{ key: string; label: string; isLeaf?: boolean }[]>((resolve) => {
          resolveLoad = resolve
        })
    )
    type LazyNode = { key: string; label: string; isLeaf?: boolean; children?: unknown[] }
    let echoed: LazyNode[] | undefined
    const props = {
      treeData: [{ key: '1', label: 'Parent 1', isLeaf: false }] as LazyNode[],
      loadData,
      selectionMode: 'single' as const,
      'onUpdate:treeData': (next: LazyNode[]) => {
        echoed = next
      }
    }
    const { getByRole, rerender } = render(Tree, { props })
    await fireEvent.click(getByRole('treeitem', { name: 'Parent 1' }))
    expect(loadData).toHaveBeenCalledTimes(1)
    resolveLoad([])
    await nextTick()
    await nextTick()
    await rerender({ ...props, treeData: reactive(echoed!) })
    await fireEvent.click(getByRole('treeitem', { name: 'Parent 1' }))
    expect(loadData).toHaveBeenCalledTimes(1)
  })
  it('marks only the pending row busy when typed key ids collide', async () => {
    for (const [numKey, strKey] of [
      [1, 'n:1'],
      ['x', 's:x']
    ]) {
      let resolveLoad!: (children: TreeNode[]) => void
      const loadData = vi.fn(
        () =>
          new Promise<TreeNode[]>((resolve) => {
            resolveLoad = resolve
          })
      )
      const treeData: TreeNode[] = [
        { key: numKey, label: 'Branch A', isLeaf: false },
        { key: strKey, label: 'Branch B', isLeaf: false }
      ]
      const { getByText, unmount } = render(Tree, { props: { treeData, loadData } })
      await fireEvent.click(getByText('Branch A').closest('[role="treeitem"]')!)
      await vi.waitFor(() => expect(loadData).toHaveBeenCalledTimes(1))
      const rowA = getByText('Branch A').closest('[role="treeitem"]')!
      const rowB = getByText('Branch B').closest('[role="treeitem"]')!
      expect(rowA.getAttribute('aria-busy')).toBe('true')
      expect(rowA.querySelector('svg.animate-spin')).not.toBeNull()
      expect(rowB.getAttribute('aria-busy')).toBeNull()
      expect(rowB.querySelector('svg.animate-spin')).toBeNull()
      resolveLoad([{ key: 'child', label: 'Loaded child', isLeaf: true }])
      await vi.waitFor(() => expect(rowA.getAttribute('aria-busy')).toBeNull())
      expect(rowB.getAttribute('aria-busy')).toBeNull()
      unmount()
    }
  })
})
