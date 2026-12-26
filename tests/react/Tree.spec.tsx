/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as TigerCore from '@expcat/tigercat-core'
import type { TreeNode, TreeNodeKey } from '@expcat/tigercat-core'
import { Tree } from '@expcat/tigercat-react/Tree'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { axe, expectNoA11yViolations } from '../utils/react'
import { installFrameScheduler } from '../utils/frame-scheduler'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import React from 'react'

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
    const onSelect = vi.fn()
    const { getByRole } = render(
      <Tree
        treeData={[{ key: 'lazy', label: 'Lazy', isLeaf: false }]}
        loadData={loadData}
        onSelect={onSelect}
      />
    )
    const row = getByRole('treeitem', { name: 'Lazy' })
    fireEvent.click(row)
    fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(onSelect).not.toHaveBeenCalled()

    await act(async () => resolveLoad([{ key: 'leaf', label: 'Loaded leaf', isLeaf: true }]))
    expect(getByRole('treeitem', { name: 'Loaded leaf' })).toBeInTheDocument()
  })

  it('reuses matches across controlled expansion and restores the pre-search keys', () => {
    const filterFn = vi.fn((query: string, node: TreeNode) => node.label.includes(query))
    const onExpandedKeysChange = vi.fn()
    const props = {
      treeData: sampleTreeData,
      searchValue: 'Child 1-1',
      filterFn,
      onExpandedKeysChange
    }
    const { rerender } = render(<Tree {...props} expandedKeys={['2']} />)
    expect(filterFn).toHaveBeenCalledTimes(5)
    expect(onExpandedKeysChange).toHaveBeenCalledWith(['2', '1'])
    expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()

    rerender(<Tree {...props} expandedKeys={['2', '1']} />)
    expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    expect(filterFn).toHaveBeenCalledTimes(5)
    rerender(<Tree {...props} expandedKeys={['2', '1']} searchValue="" />)
    expect(onExpandedKeysChange.mock.calls).toEqual([[['2', '1']], [['2']]])
  })

  describe('Rendering', () => {
    it('should render tree roles', () => {
      render(<Tree treeData={sampleTreeData} />)

      expect(screen.getByRole('tree')).toBeInTheDocument()
      expect(screen.getAllByRole('treeitem').length).toBeGreaterThan(0)
    })

    it('should render empty state when no data', () => {
      const { getByText } = render(<Tree treeData={[]} />)

      expect(getByText('No data')).toBeInTheDocument()
    })
    it('should not show children by default', () => {
      render(<Tree treeData={sampleTreeData} />)

      expect(screen.getByText('Parent 1')).toBeInTheDocument()
      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()
    })

    it('should show all children when defaultExpandAll is true', () => {
      render(<Tree treeData={sampleTreeData} defaultExpandAll />)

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
          icon: <span data-testid="tree-icon">I</span>,
          children: [{ key: '1-1', label: 'Child 1-1' }]
        }
      ]
      const { container } = render(<Tree treeData={iconData} defaultExpandAll showLine />)

      expect(screen.getByTestId('tree-icon')).toBeInTheDocument()
      expect(container.querySelector('[class*="border-s"]')).toBeTruthy()
    })
  })

  describe('Expand/Collapse', () => {
    it('should expand node when clicking expand icon', async () => {
      const user = userEvent.setup()
      const { getByText, queryByText } = render(<Tree treeData={sampleTreeData} />)

      expect(queryByText('Child 1-1')).not.toBeInTheDocument()

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await user.click(expandIcon)
      }

      await waitFor(() => {
        expect(getByText('Child 1-1')).toBeInTheDocument()
      })
    })
    it('should emit onExpand event when node expands', async () => {
      const user = userEvent.setup()
      const onExpand = vi.fn()

      const { getByText } = render(<Tree treeData={sampleTreeData} onExpand={onExpand} />)

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await user.click(expandIcon)
      }

      await waitFor(() => {
        expect(onExpand).toHaveBeenCalled()
      })
    })
  })

  describe('Keyboard', () => {
    it('should move focus with ArrowDown', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} defaultExpandAll />)

      const items = screen.getAllByRole('treeitem')
      act(() => {
        items[0].focus()
      })
      expect(document.activeElement).toBe(items[0])

      await user.keyboard('{ArrowDown}')

      await waitFor(() => {
        expect(document.activeElement).toBe(items[1])
      })
    })

    it('should expand node with ArrowRight', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} />)
      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()

      const items = screen.getAllByRole('treeitem')
      act(() => {
        items[0].focus()
      })
      expect(document.activeElement).toBe(items[0])

      await user.keyboard('{ArrowRight}')

      await waitFor(() => {
        expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      })
    })

    it('should navigate only visible items when filtering', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} searchValue="Child 1" autoExpandParent />)

      expect(screen.queryByText('Parent 2')).not.toBeInTheDocument()

      const items = screen.getAllByRole('treeitem')
      expect(items.length).toBeGreaterThanOrEqual(2)

      act(() => {
        items[0].focus()
      })
      expect(document.activeElement).toBe(items[0])

      await user.keyboard('{ArrowDown}')

      await waitFor(() => {
        expect(document.activeElement).toBe(items[1])
      })
    })

    it('should keep focus after lazy-load expand', async () => {
      const user = userEvent.setup()
      const onLoadData = vi.fn(async () => [{ key: '1-1', label: 'Child 1-1' }])

      const lazyTreeData = [{ key: '1', label: 'Parent 1' }]

      render(<Tree treeData={lazyTreeData} loadData={onLoadData} defaultExpandedKeys={[]} />)

      const parentItem = screen.getAllByRole('treeitem')[0]
      act(() => {
        parentItem.focus()
      })
      expect(document.activeElement).toBe(parentItem)

      await user.keyboard('{ArrowRight}')

      await waitFor(() => {
        expect(onLoadData).toHaveBeenCalled()
        expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      })

      expect(document.activeElement).toBe(parentItem)
    })

    it('should support multiple selection with Enter', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} defaultExpandAll selectionMode="multiple" />)

      const items = screen.getAllByRole('treeitem')
      act(() => {
        items[0].focus()
      })
      await user.keyboard('{Enter}')

      await user.keyboard('{ArrowDown}{Enter}')

      await waitFor(() => {
        expect(items[0]).toHaveAttribute('aria-selected', 'true')
        expect(items[1]).toHaveAttribute('aria-selected', 'true')
      })
    })

    it('should not cascade check when checkStrictly is true (Space)', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()

      render(
        <Tree
          treeData={sampleTreeData}
          defaultExpandAll
          checkable
          checkStrictly
          onCheck={onCheck}
        />
      )

      const items = screen.getAllByRole('treeitem')
      act(() => {
        items[0].focus()
      })
      await user.keyboard(' ')

      await waitFor(() => {
        expect(items[0]).toHaveAttribute('aria-checked', 'true')
        expect(items[1]).toHaveAttribute('aria-checked', 'false')
        expect(onCheck).toHaveBeenCalled()
      })

      const last = onCheck.mock.calls.at(-1)
      const checkedKeys = last?.[0] as Array<string | number>
      expect(checkedKeys).toContain('1')
      expect(checkedKeys).not.toContain('1-1')
    })

    it('handles Home, End, ArrowUp, ArrowLeft, Escape, and expandable Space paths', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} defaultExpandAll selectionMode="none" />)

      const items = screen.getAllByRole('treeitem')
      act(() => {
        items[2].focus()
      })

      await user.keyboard('{Home}')
      await waitFor(() => expect(document.activeElement).toBe(items[0]))

      await user.keyboard('{End}')
      await waitFor(() => expect(document.activeElement).toBe(items[4]))

      await user.keyboard('{ArrowUp}')
      await waitFor(() => expect(document.activeElement).toBe(items[3]))

      await user.keyboard('{ArrowLeft}')
      await waitFor(() => expect(screen.queryByText('Child 2-1')).not.toBeInTheDocument())

      const child = screen.getByText('Child 1-1').closest('[role="treeitem"]') as HTMLElement
      act(() => {
        child.focus()
      })
      await user.keyboard('{Escape}')
      await waitFor(() => expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument())

      const parent = screen.getByText('Parent 1').closest('[role="treeitem"]') as HTMLElement
      act(() => {
        parent.focus()
      })
      await user.keyboard(' ')
      await waitFor(() => expect(screen.getByText('Child 1-1')).toBeInTheDocument())
    })

    it('uses Enter to expand when selection is disabled', async () => {
      const user = userEvent.setup()

      render(<Tree treeData={sampleTreeData} selectionMode="none" />)
      const parent = screen.getAllByRole('treeitem')[0]
      act(() => {
        parent.focus()
      })

      await user.keyboard('{Enter}')

      await waitFor(() => {
        expect(screen.getByText('Child 1-1')).toBeInTheDocument()
        expect(parent).not.toHaveAttribute('aria-selected')
      })
    })

    it('keeps the first typeahead match and continues a multi-letter prefix', async () => {
      const user = userEvent.setup()
      render(
        <Tree
          treeData={[
            { key: 'mango', label: 'Mango' },
            { key: 'melon', label: 'Melon' },
            { key: 'banana', label: 'Banana' }
          ]}
        />
      )
      const mango = screen.getByRole('treeitem', { name: 'Mango' })
      act(() => {
        mango.focus()
      })

      await user.keyboard('m')
      await waitFor(() => expect(document.activeElement).toBe(mango))

      await user.keyboard('e')
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Melon' }))
      )
    })

    it('matches a two-character prefix and prefixes revealed after an initial miss', async () => {
      const user = userEvent.setup()
      const staticView = render(
        <Tree
          treeData={[
            { key: 'al', label: 'Almond' },
            { key: 'ap', label: 'Apricot' },
            { key: 'av', label: 'Avocado' }
          ]}
        />
      )
      act(() => {
        screen.getByRole('treeitem', { name: 'Almond' }).focus()
      })
      await user.keyboard('ap')
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Apricot' }))
      )
      staticView.unmount()

      const treeData = [
        { key: 'base', label: 'Base' },
        { key: 'branch', label: 'Branch', children: [{ key: 'apple', label: 'Apple' }] }
      ]
      const { rerender } = render(<Tree treeData={treeData} expandedKeys={[]} />)
      act(() => {
        screen.getByRole('treeitem', { name: 'Base' }).focus()
      })
      await user.keyboard('a')
      expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Base' }))

      rerender(<Tree treeData={treeData} expandedKeys={['branch']} />)
      await user.keyboard('p')
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Apple' }))
      )
    })

    it('enters typeahead once for an unmatched key and leaves default uncancelled', () => {
      const pushed: string[] = []
      const originalCreate = TigerCore.createTypeaheadHighlight
      const spy = vi.spyOn(TigerCore, 'createTypeaheadHighlight').mockImplementation((timeout) => {
        const instance = originalCreate(timeout)
        return {
          ...instance,
          push(character, labels, fromIndex, disabled, now) {
            pushed.push(character)
            return instance.push(character, labels, fromIndex, disabled, now)
          }
        }
      })
      try {
        const outerKeyDown = vi.fn()
        render(
          <div onKeyDown={outerKeyDown}>
            <Tree
              treeData={[
                { key: 'b', label: 'Banana' },
                { key: 'c', label: 'Cherry' }
              ]}
            />
          </div>
        )
        const banana = screen.getByRole('treeitem', { name: 'Banana' })
        act(() => {
          banana.focus()
        })
        pushed.length = 0
        const notPrevented = fireEvent.keyDown(banana, { key: 'z' })
        expect(notPrevented).toBe(true)
        expect(outerKeyDown).toHaveBeenCalledTimes(1)
        expect(pushed).toEqual(['z'])
      } finally {
        spy.mockRestore()
      }
    })

    it('ignores Ctrl/Alt/Meta typeahead characters while keeping Shift and plain letters', async () => {
      const pushed: string[] = []
      const originalCreate = TigerCore.createTypeaheadHighlight
      const spy = vi.spyOn(TigerCore, 'createTypeaheadHighlight').mockImplementation((timeout) => {
        const instance = originalCreate(timeout)
        return {
          ...instance,
          push(character, labels, fromIndex, disabled, now) {
            pushed.push(character)
            return instance.push(character, labels, fromIndex, disabled, now)
          }
        }
      })
      try {
        const windowKeyDown = vi.fn()
        window.addEventListener('keydown', windowKeyDown)
        render(
          <Tree
            treeData={[
              { key: 'alpha', label: 'Alpha' },
              { key: 'beta', label: 'Beta' }
            ]}
          />
        )
        const alpha = screen.getByRole('treeitem', { name: 'Alpha' })
        const beta = screen.getByRole('treeitem', { name: 'Beta' })
        try {
          act(() => alpha.focus())
          for (const modifier of ['ctrlKey', 'altKey', 'metaKey'] as const) {
            pushed.length = 0
            const notPrevented = fireEvent.keyDown(alpha, {
              key: 'b',
              [modifier]: true
            })
            expect(notPrevented).toBe(true)
            expect(pushed).toEqual([])
            expect(document.activeElement).toBe(alpha)
          }
          expect(windowKeyDown).toHaveBeenCalledTimes(3)

          fireEvent.keyDown(alpha, { key: 'b', shiftKey: true })
          await waitFor(() => expect(document.activeElement).toBe(beta))

          windowKeyDown.mockClear()
          fireEvent.keyDown(beta, { key: 'a', ctrlKey: true })
          expect(windowKeyDown).toHaveBeenCalledTimes(1)
          fireEvent.keyDown(alpha, { key: 'b' })
          await waitFor(() => expect(document.activeElement).toBe(beta))
        } finally {
          window.removeEventListener('keydown', windowKeyDown)
        }
      } finally {
        spy.mockRestore()
      }
    })

    it('leaves ARIA custom controls and contenteditable alone while keeping row keys working', async () => {
      const customControls: Array<[string, Record<string, unknown>]> = [
        ['div', { role: 'button', tabIndex: 0 }],
        ['div', { role: 'checkbox', tabIndex: 0, 'aria-checked': 'false' }],
        ['span', { role: 'switch', tabIndex: 0, 'aria-checked': 'false' }],
        ['span', { role: 'link', tabIndex: 0 }],
        ['div', { role: 'option', tabIndex: 0 }],
        ['div', { role: 'tab', tabIndex: 0 }],
        ['div', { role: 'menuitem', tabIndex: 0 }],
        ['div', { role: 'slider', tabIndex: 0 }],
        ['div', { role: 'combobox', tabIndex: 0 }],
        ['div', { contentEditable: true, 'data-ce': 'true' }],
        ['summary', {}]
      ]
      const icon = React.createElement(
        'div',
        {},
        customControls.map(([tag, props], index) =>
          React.createElement(
            tag,
            { key: index, ...props, 'data-custom': String(index) },
            props.contentEditable ? undefined : `C${index}`
          )
        )
      )
      const onSelect = vi.fn()
      const onCheck = vi.fn()
      render(
        <Tree
          treeData={[
            { key: 'r1', label: 'Alpha', icon, children: [{ key: 'c1', label: 'ChildOne' }] },
            { key: 'r2', label: 'Beta' },
            { key: 'z1', label: 'Zebra' }
          ]}
          selectable
          checkable
          onSelect={onSelect}
          onCheck={onCheck}
        />
      )
      const row1 = screen.getByRole('treeitem', { name: /Alpha/ })
      const press = (el: HTMLElement, key: string): boolean => {
        el.focus()
        return fireEvent.keyDown(el, { key })
      }

      for (let index = 0; index < customControls.length; index++) {
        const control = row1.querySelector(`[data-custom="${index}"]`) as HTMLElement
        for (const key of ['ArrowDown', 'z', 'Enter', ' ']) {
          expect(press(control, key)).toBe(true)
          await waitFor(() => expect(document.activeElement).toBe(control))
        }
      }
      expect(onSelect).not.toHaveBeenCalled()
      expect(onCheck).not.toHaveBeenCalled()
      expect(row1).toHaveAttribute('aria-checked', 'false')

      const expandBtn = row1.querySelector('button[aria-hidden="true"]') as HTMLElement
      expect(press(expandBtn.querySelector('svg') as HTMLElement, 'ArrowRight')).toBe(false)
      await waitFor(() => expect(row1).toHaveAttribute('aria-expanded', 'true'))

      expect(press(row1, 'ArrowDown')).toBe(false)
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'ChildOne' }))
      )
      expect(press(row1, 'Enter')).toBe(false)
      await waitFor(() => expect(onSelect).toHaveBeenCalledTimes(1))
      expect(press(row1, ' ')).toBe(false)
      await waitFor(() => expect(onCheck).toHaveBeenCalledTimes(1))
      expect(press(row1, 'z')).toBe(false)
      await waitFor(() =>
        expect(document.activeElement).toBe(screen.getByRole('treeitem', { name: 'Zebra' }))
      )
    })

    it('keeps focus on inline input and button across frames and updates while row keys still work', async () => {
      const renderTree = (className: string, itemHeight = 32) => (
        <Tree
          className={className}
          itemHeight={itemHeight}
          treeData={[
            { key: 'r1', label: 'Alpha' },
            {
              key: 'r2',
              label: 'Beta',
              icon: (
                <>
                  <input aria-label="inline-name" />
                  <button type="button" aria-label="inline-action">
                    Act
                  </button>
                </>
              )
            },
            { key: 'r3', label: 'Gamma' }
          ]}
        />
      )
      const { container, getByLabelText, rerender } = render(renderTree('initial'))
      const rows = () =>
        Array.from(container.querySelectorAll('[role="treeitem"]')) as HTMLElement[]
      const input = getByLabelText('inline-name') as HTMLInputElement
      const button = getByLabelText('inline-action') as HTMLButtonElement
      const twoFrames = () =>
        act(
          () =>
            new Promise<void>((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
            )
        )

      await act(async () => {
        rows()[0].focus()
      })
      expect(document.activeElement).toBe(rows()[0])

      await act(async () => {
        input.focus()
      })
      expect(document.activeElement).toBe(input)
      await twoFrames()
      expect(document.activeElement).toBe(input)

      await act(async () => {
        rerender(renderTree('updated', 40))
      })
      await twoFrames()
      expect(document.activeElement).toBe(input)

      expect(fireEvent.keyDown(input, { key: 'ArrowDown' })).toBe(true)
      await twoFrames()
      expect(document.activeElement).toBe(input)

      await act(async () => {
        button.focus()
      })
      await twoFrames()
      expect(document.activeElement).toBe(button)

      await act(async () => {
        rows()[0].focus()
      })
      fireEvent.keyDown(rows()[0], { key: 'ArrowDown' })
      await twoFrames()
      expect(document.activeElement).toBe(rows()[1])
      expect(rows()[1]).toHaveAttribute('tabindex', '0')
      expect(rows()[0]).toHaveAttribute('tabindex', '-1')

      fireEvent.keyDown(rows()[1], { key: 'End' })
      await twoFrames()
      expect(document.activeElement).toBe(rows()[2])

      fireEvent.keyDown(rows()[2], { key: 'Home' })
      await twoFrames()
      expect(document.activeElement).toBe(rows()[0])
    })

    it('protects inline focus landing between queued frames and falls back after unmount', async () => {
      const frames = installFrameScheduler()
      try {
        const withSpan = [
          { key: 'r1', label: 'Alpha' },
          { key: 'r2', label: 'Beta', icon: <span tabIndex={0} data-inline-span="" /> }
        ]
        const { container, rerender } = render(<Tree treeData={withSpan} />)
        const rows = container.querySelectorAll('[role="treeitem"]') as NodeListOf<HTMLElement>
        await act(async () => {
          rows[0].focus()
        })
        act(() => frames.flush())

        fireEvent.keyDown(rows[0], { key: 'ArrowDown' })
        const span = container.querySelector('[data-inline-span]') as HTMLElement
        await act(async () => {
          span.focus()
        })
        expect(document.activeElement).toBe(span)
        act(() => {
          frames.flush()
          frames.flush()
          frames.flush()
        })
        expect(document.activeElement).toBe(span)

        await act(async () => {
          rerender(
            <Tree
              itemHeight={40}
              treeData={[
                { key: 'r1', label: 'Alpha' },
                { key: 'r2', label: 'Beta' }
              ]}
            />
          )
          frames.flush()
        })
        const updatedRows = container.querySelectorAll(
          '[role="treeitem"]'
        ) as NodeListOf<HTMLElement>
        expect(container.contains(span)).toBe(false)
        expect(document.activeElement).toBe(updatedRows[1])
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })

  describe('Selection', () => {
    it('should select node when selectable is true', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()

      const { getByText } = render(
        <Tree treeData={sampleTreeData} selectable onSelect={onSelect} />
      )

      await user.click(getByText('Parent 1'))

      await waitFor(() => {
        expect(onSelect).toHaveBeenCalled()
      })
    })

    it('should not select node when selectable is false', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()

      const { getByText } = render(
        <Tree treeData={sampleTreeData} selectable={false} onSelect={onSelect} />
      )

      await user.click(getByText('Parent 1'))
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('should not select disabled node', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      const dataWithDisabled = [
        { key: '1', label: 'Node 1', disabled: true },
        { key: '2', label: 'Node 2' }
      ]

      const { getByText } = render(
        <Tree treeData={dataWithDisabled} selectable onSelect={onSelect} />
      )

      await user.click(getByText('Node 1'))
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('uses multiple as multi-select when selectionMode is omitted', () => {
      render(<Tree treeData={sampleTreeData} multiple />)
      expect(screen.getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
    })
  })

  describe('Checkable', () => {
    it('should render checkboxes when checkable is true', () => {
      const { container } = render(<Tree treeData={sampleTreeData} checkable />)

      const checkboxes = container.querySelectorAll('[data-tiger-tree-check]')
      expect(checkboxes.length).toBeGreaterThan(0)
    })

    it('should check node when clicking checkbox', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()

      const { container } = render(<Tree treeData={sampleTreeData} checkable onCheck={onCheck} />)

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await user.click(checkbox)
      }

      await waitFor(() => {
        expect(onCheck).toHaveBeenCalled()
      })
    })

    it('should check all children when checking parent (cascade mode)', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()

      const { container } = render(
        <Tree
          treeData={sampleTreeData}
          checkable
          checkStrictly={false}
          defaultExpandAll
          onCheck={onCheck}
        />
      )

      const checkboxes = container.querySelectorAll('[data-tiger-tree-check]')
      const parentCheckbox = checkboxes[0] as HTMLInputElement

      await user.click(parentCheckbox)

      await waitFor(() => {
        expect(onCheck).toHaveBeenCalled()
        // In cascade mode, checking parent should include children
        const checkedKeys = onCheck.mock.calls[0][0]
        expect(checkedKeys.length).toBeGreaterThan(1)
      })
    })

    it('should only check parent when checkStrictly is true', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()

      const { container } = render(
        <Tree treeData={sampleTreeData} checkable checkStrictly onCheck={onCheck} />
      )

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await user.click(checkbox)
      }

      await waitFor(() => {
        expect(onCheck).toHaveBeenCalled()
        const checkedKeys = onCheck.mock.calls[0][0]
        expect(checkedKeys).toHaveLength(1)
      })
    })

    it('should not check disabled node', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()
      const dataWithDisabled = [
        { key: '1', label: 'Node 1', disabled: true },
        { key: '2', label: 'Node 2' }
      ]

      const { container } = render(<Tree treeData={dataWithDisabled} checkable onCheck={onCheck} />)

      const checkbox = container.querySelector('[data-tiger-tree-check]')

      if (checkbox) {
        await user.click(checkbox)
      }
      expect(onCheck).not.toHaveBeenCalled()
    })
  })

  describe('Filter', () => {
    it('should filter nodes based on filter value', async () => {
      const { getByText, queryByText, rerender } = render(
        <Tree treeData={sampleTreeData} defaultExpandAll searchValue="" />
      )

      expect(getByText('Parent 1')).toBeInTheDocument()
      expect(getByText('Parent 2')).toBeInTheDocument()

      rerender(<Tree treeData={sampleTreeData} defaultExpandAll searchValue="Parent 1" />)

      await waitFor(() => {
        expect(getByText('Parent 1')).toBeInTheDocument()
        expect(queryByText('Parent 2')).not.toBeInTheDocument()
      })
    })
  })

  describe('Block Node', () => {
    it('should apply block node styles when blockNode is true', () => {
      const { getByText } = render(<Tree treeData={sampleTreeData} blockNode />)

      const node = getByText('Parent 1').closest('[role="treeitem"]')
      expect(node).toBeTruthy()
    })
  })

  describe('Events', () => {
    it('ignores row clicks from inline controls and nested trees', async () => {
      const onNodeClick = vi.fn()
      const onSelect = vi.fn()
      const loadData = vi.fn(() => Promise.resolve([]))
      const icon = (
        <div>
          <button type="button" data-c="btn">
            Act
          </button>
          <a href="#x" data-c="link">
            Go
          </a>
          <input id="o337-cb" type="checkbox" data-c="input" />
          <label htmlFor="o337-cb" data-c="label">
            Lab
          </label>
          <label data-c="orphan-label">Plain</label>
          <Tree treeData={[{ key: 'inner-1', label: 'InnerNode' }]} data-testid="inner-tree" />
        </div>
      )
      const { container } = render(
        <Tree
          treeData={[
            { key: 'p1', label: 'OuterOne', icon, children: [{ key: 'c1', label: 'ChildOne' }] },
            { key: 'r2', label: 'SecondRow', isLeaf: true },
            {
              key: 'lazy',
              label: 'LazyRow',
              isLeaf: false,
              icon: (
                <button type="button" data-c="lazy-btn">
                  Load
                </button>
              )
            }
          ]}
          expandOnClick
          selectable
          checkable
          loadData={loadData}
          onNodeClick={onNodeClick}
          onSelect={onSelect}
        />
      )
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:p1"]') as HTMLElement
      const row2 = container.querySelector('[data-tiger-treeitem-key="s:r2"]') as HTMLElement
      fireEvent.click(screen.getByText('SecondRow'))
      expect(onSelect).toHaveBeenCalledTimes(1)
      onNodeClick.mockClear()
      onSelect.mockClear()
      for (const name of ['btn', 'link', 'input', 'label', 'orphan-label']) {
        const el = container.querySelector(`[data-c="${name}"]`) as HTMLElement
        const notPrevented = fireEvent.mouseDown(el)
        if (name === 'input') {
          expect(notPrevented).toBe(true)
        } else if (name === 'label' || name === 'orphan-label') {
          expect(notPrevented).toBe(false)
          if (name === 'label') {
            fireEvent.focus(container.querySelector('#o337-cb') as HTMLElement)
          }
        }
        fireEvent.click(el)
      }
      const innerRow = container.querySelector(
        '[data-testid="inner-tree"] [data-tiger-treeitem-key="s:inner-1"]'
      ) as HTMLElement
      fireEvent.click(innerRow)
      fireEvent.click(container.querySelector('[data-c="lazy-btn"]') as HTMLElement)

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
      const { container, getByText } = render(
        <Tree
          treeData={[
            { key: 'p1', label: 'OuterOne', children: [{ key: 'c1', label: 'ChildOne' }] }
          ]}
          expandOnClick
          selectable
          checkable
          onNodeClick={onNodeClick}
          onSelect={onSelect}
          onCheck={onCheck}
        />
      )
      const row1 = container.querySelector('[data-tiger-treeitem-key="s:p1"]') as HTMLElement
      fireEvent.click(getByText('OuterOne'))
      expect(onNodeClick).toHaveBeenCalledTimes(1)
      expect(onSelect).toHaveBeenCalledTimes(1)
      expect(row1.getAttribute('aria-expanded')).toBe('true')
      expect(row1.getAttribute('aria-selected')).toBe('true')
      expect(row1.getAttribute('tabindex')).toBe('0')

      const expandBtn = row1.querySelector('button[aria-hidden="true"]') as HTMLElement
      fireEvent.click(expandBtn.querySelector('svg') as SVGElement)
      expect(row1.getAttribute('aria-expanded')).toBe('false')

      fireEvent.click(row1.querySelector('[data-tiger-tree-check]') as HTMLElement)
      expect(onCheck).toHaveBeenCalledTimes(1)
      expect(row1.getAttribute('aria-checked')).toBe('true')
      expect(onNodeClick).toHaveBeenCalledTimes(1)

      fireEvent.click(row1, { detail: 0 })
      expect(onNodeClick).toHaveBeenCalledTimes(2)
    })
    it('should emit onNodeClick event when node is clicked', async () => {
      const user = userEvent.setup()
      const onNodeClick = vi.fn()

      const { getByText } = render(<Tree treeData={sampleTreeData} onNodeClick={onNodeClick} />)

      await user.click(getByText('Parent 1'))

      await waitFor(() => {
        expect(onNodeClick).toHaveBeenCalled()
      })
    })

    it('should emit onNodeExpand event when node expands', async () => {
      const user = userEvent.setup()
      const onNodeExpand = vi.fn()

      const { getByText } = render(<Tree treeData={sampleTreeData} onNodeExpand={onNodeExpand} />)

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await user.click(expandIcon)
      }

      await waitFor(() => {
        expect(onNodeExpand).toHaveBeenCalled()
      })
    })

    it('should emit onNodeCollapse event when node collapses', async () => {
      const user = userEvent.setup()
      const onNodeCollapse = vi.fn()

      const { getByText } = render(
        <Tree treeData={sampleTreeData} defaultExpandAll onNodeCollapse={onNodeCollapse} />
      )

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await user.click(expandIcon)
      }

      await waitFor(() => {
        expect(onNodeCollapse).toHaveBeenCalled()
      })
    })
  })

  describe('Controlled Mode', () => {
    it('should work in controlled mode for expanded keys', async () => {
      const user = userEvent.setup()
      const onExpand = vi.fn()

      const { getByText, rerender } = render(
        <Tree treeData={sampleTreeData} expandedKeys={[]} onExpand={onExpand} />
      )

      expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()

      const parent1 = getByText('Parent 1')
      const expandIcon = parent1.parentElement?.querySelector('svg')

      if (expandIcon) {
        await user.click(expandIcon)
      }

      await waitFor(() => {
        expect(onExpand).toHaveBeenCalled()
      })

      // Manually update expandedKeys
      rerender(<Tree treeData={sampleTreeData} expandedKeys={['1']} onExpand={onExpand} />)

      await waitFor(() => {
        expect(getByText('Child 1-1')).toBeInTheDocument()
      })
    })

    it('should work in controlled mode for checked keys', async () => {
      const user = userEvent.setup()
      const onCheck = vi.fn()

      const { container, rerender } = render(
        <Tree treeData={sampleTreeData} checkable checkedKeys={[]} onCheck={onCheck} />
      )

      const checkbox = container.querySelector('[data-tiger-tree-check]') as HTMLElement
      expect(checkbox.getAttribute('data-checked')).toBe('false')

      await user.click(checkbox)

      await waitFor(() => {
        expect(onCheck).toHaveBeenCalled()
      })

      // Manually update checkedKeys
      rerender(<Tree treeData={sampleTreeData} checkable checkedKeys={['1']} onCheck={onCheck} />)

      await waitFor(() => {
        const updatedCheckbox = container.querySelector('[data-tiger-tree-check]') as HTMLElement
        expect(updatedCheckbox.getAttribute('data-checked')).toBe('true')
      })
    })

    it('supports controlled selected keys and multiple selection mode', () => {
      render(
        <Tree
          treeData={sampleTreeData}
          defaultExpandAll
          selectionMode="multiple"
          selectedKeys={['1', '1-1']}
        />
      )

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
    it('proposes a drop once and waits for the parent to apply the new tree', () => {
      const onTreeDataChange = vi.fn<(tree: TreeNode[]) => void>()
      const onDrop = vi.fn()
      const props = { defaultExpandAll: true, draggable: true, onTreeDataChange, onDrop }
      const { getAllByRole, rerender } = render(<Tree {...props} treeData={sampleTreeData} />)
      const items = getAllByRole('treeitem')

      fireEvent.dragStart(items[1])
      fireEvent.dragOver(items[2])
      fireEvent.drop(items[2])

      expect(onTreeDataChange).toHaveBeenCalledTimes(1)
      expect(onTreeDataChange).toHaveBeenCalledBefore(onDrop)
      const [treeData] = onTreeDataChange.mock.calls[0]
      expect(onDrop).toHaveBeenCalledExactlyOnceWith({
        dragKey: '1-1',
        dropKey: '1-2',
        dropPosition: 'inside',
        treeData
      })
      expect(getAllByRole('treeitem')[1]).toHaveTextContent('Child 1-1')

      rerender(<Tree {...props} treeData={treeData} />)
      expect(getAllByRole('treeitem')[1]).toHaveTextContent('Child 1-2')
      expect(getAllByRole('treeitem')[2]).toHaveAttribute('aria-level', '3')
    })

    it('ignores self drops and disabled draggable nodes', () => {
      const onDrop = vi.fn()
      const disabledData = [
        { key: 'disabled', label: 'Disabled', disabled: true },
        { key: 'target', label: 'Target' }
      ]
      const { container } = render(<Tree treeData={disabledData} draggable onDrop={onDrop} />)
      const items = container.querySelectorAll('[role="treeitem"]')

      expect(items[0]).not.toHaveAttribute('draggable')
      fireEvent.dragStart(items[1])
      fireEvent.drop(items[1])
      fireEvent.dragEnd(items[1])

      expect(onDrop).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it('places custom role on the tree container with working keyboard, labelling and nested ownership', async () => {
      const ref = React.createRef<HTMLDivElement>()
      const { container } = render(
        <>
          <span id="outer-label">Outer label</span>
          <Tree
            ref={ref}
            treeData={[
              {
                key: 'o1',
                label: 'OuterOne',
                icon: (
                  <Tree
                    treeData={[
                      { key: 'i1', label: 'InnerOne' },
                      { key: 'shared', label: 'InnerTwo' }
                    ]}
                    selectable
                  />
                )
              },
              { key: 'shared', label: 'OuterTwo' },
              { key: 'o3', label: 'OuterThree' }
            ]}
            searchable
            multiple
            selectable
            role="treegrid"
            id="outer-tree"
            data-custom="yes"
            aria-labelledby="outer-label"
            aria-label="ignored-label"
          />
        </>
      )

      expect(container.querySelectorAll('[role="treegrid"]')).toHaveLength(1)
      expect(container.querySelector('[role="treegrid"]')?.getAttribute('role')).toBe('treegrid')
      const outerGrid = container.querySelector('[role="treegrid"]') as HTMLElement
      expect(outerGrid.querySelector(':scope > [role="tree"]')).toBeNull()
      expect(
        Array.from(outerGrid.querySelectorAll('[role="treeitem"]')).filter(
          (el) => el.closest('[data-tiger-tree-root]') === outerGrid
        ).length
      ).toBe(3)
      const wrapper = outerGrid.parentElement as HTMLElement
      expect(wrapper.hasAttribute('role')).toBe(false)
      expect(wrapper.getAttribute('id')).toBe('outer-tree')
      expect(wrapper.getAttribute('data-custom')).toBe('yes')
      expect(ref.current).toBe(wrapper)
      expect(outerGrid.getAttribute('aria-labelledby')).toBe('outer-label')
      expect(outerGrid.hasAttribute('aria-label')).toBe(false)
      expect(outerGrid.getAttribute('aria-multiselectable')).toBe('true')
      expect(wrapper.querySelector('input[type="search"]')?.closest('[role]')).toBeNull()

      const outerRows = Array.from(
        outerGrid.querySelectorAll<HTMLElement>(':scope > [data-tiger-treeitem-key]')
      )
      outerRows[0].focus()
      fireEvent.keyDown(outerRows[0], { key: 'ArrowDown' })
      expect(document.activeElement).toBe(outerRows[1])
      fireEvent.keyDown(outerRows[1], { key: 'End' })
      expect(document.activeElement).toBe(outerRows[2])
      fireEvent.keyDown(outerRows[2], { key: 'Home' })
      expect(document.activeElement).toBe(outerRows[0])

      const innerTreeEl = outerRows[0].querySelector('[data-tiger-tree-root]') as HTMLElement
      expect(innerTreeEl.getAttribute('role')).toBe('tree')
      const innerRows = Array.from(
        innerTreeEl.querySelectorAll<HTMLElement>('[data-tiger-treeitem-key]')
      )
      innerRows[0].focus()
      fireEvent.keyDown(innerRows[0], { key: 'ArrowDown' })
      expect(document.activeElement).toBe(innerRows[1])
      fireEvent.keyDown(innerRows[1], { key: 'Enter' })
      expect(innerRows[1].getAttribute('aria-selected')).toBe('true')
      expect(outerRows[1].getAttribute('aria-selected')).toBe('false')

      const innerScope = container.querySelector('[role="tree"]') as HTMLElement
      expect(innerScope.closest('[data-tiger-treeitem-key]')).not.toBeNull()

      // treegrid per ARIA expects row children while Tree rows are treeitem; verify
      // no other axe rules fail (such as nesting a second role=tree inside treegrid).
      const results = await axe(container, {
        rules: {
          'aria-required-children': { enabled: false },
          'aria-required-parent': { enabled: false }
        }
      })
      expect(results.violations).toEqual([])

      const plain = render(<Tree treeData={sampleTreeData} />)
      const defaultTree = plain.container.querySelector('[role="tree"]') as HTMLElement
      expect(defaultTree.parentElement).toBe(plain.container.firstElementChild)
      expect(defaultTree.parentElement?.hasAttribute('role')).toBe(false)
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <Tree treeData={sampleTreeData} checkable defaultExpandAll searchable />
      )

      await expectNoA11yViolations(container)
    })

    it('names the tree from locale objects, not a hardcoded English fallback', () => {
      const { rerender } = render(
        <ConfigProvider locale={zhCN}>
          <Tree treeData={sampleTreeData} />
        </ConfigProvider>
      )
      expect(screen.getByRole('tree')).toHaveAttribute('aria-label', '树')

      rerender(
        <ConfigProvider locale={zhTW}>
          <Tree treeData={sampleTreeData} />
        </ConfigProvider>
      )
      expect(screen.getByRole('tree')).toHaveAttribute('aria-label', '樹')
    })

    it('uses the native aria-label as the tree name', () => {
      render(
        <ConfigProvider locale={zhCN}>
          <Tree treeData={sampleTreeData} aria-label="懒加载树" />
        </ConfigProvider>
      )
      expect(screen.getByRole('tree')).toHaveAttribute('aria-label', '懒加载树')
    })
  })

  // v0.6.0 — searchable
  describe('Searchable (v0.6.0)', () => {
    it.each([
      { locale: undefined, label: 'Search' },
      { locale: zhCN, label: '搜索' }
    ])('names the search input as $label', ({ locale, label }) => {
      render(<Tree treeData={sampleTreeData} searchable locale={locale} />)
      expect(screen.getByRole('searchbox', { name: label })).toHaveAttribute('aria-label', label)
    })
    it('filters when typing in search input', async () => {
      const user = userEvent.setup()
      render(<Tree treeData={sampleTreeData} searchable defaultExpandAll />)
      const input = screen.getByRole('searchbox')

      await user.type(input, 'Child 1-1')

      await waitFor(() => {
        expect(input).toHaveValue('Child 1-1')
        expect(screen.getByText('Child 1-1')).toBeInTheDocument()
        expect(screen.queryByText('Parent 2')).not.toBeInTheDocument()
      })
    })
  })

  describe('Virtual scrolling', () => {
    it('does not put the virtual scroller in the tab order', () => {
      const largeTree = Array.from({ length: 20 }, (_, i) => ({
        key: `n-${i}`,
        label: `Node ${i}`
      }))
      const { container } = render(
        <Tree treeData={largeTree} virtual height={200} itemHeight={32} />
      )
      const scroller = container.querySelector('[data-tiger-tree-virtual]')
      expect(scroller).toBeTruthy()
      expect(scroller).not.toHaveAttribute('tabindex', '0')
    })

    it('renders only a subset of items when virtual is enabled', () => {
      const largeTree = Array.from({ length: 500 }, (_, i) => ({
        key: `n-${i}`,
        label: `Node ${i}`
      }))

      const { container } = render(
        <Tree treeData={largeTree} virtual height={200} itemHeight={32} />
      )

      const items = container.querySelectorAll('[role="treeitem"]')
      expect(items.length).toBeGreaterThan(0)
      expect(items.length).toBeLessThan(50)
    })

    it('moves focus to the last virtual row with End', async () => {
      const user = userEvent.setup()
      const largeTree = Array.from({ length: 40 }, (_, i) => ({
        key: `n-${i}`,
        label: `Node ${i}`
      }))
      render(<Tree treeData={largeTree} virtual height={200} itemHeight={32} />)
      const first = screen.getByText('Node 0').closest('[role="treeitem"]') as HTMLElement
      act(() => {
        first.focus()
      })
      await user.keyboard('{End}')
      await waitFor(() => {
        expect(document.activeElement).toHaveTextContent('Node 39')
      })
    })
  })

  describe('Controller bindings', () => {
    it('does not treat numeric 1 and string "1" as the same expanded node', () => {
      render(
        <Tree
          treeData={[{ key: 1, label: 'One', children: [{ key: '1-1', label: 'Nested' }] }]}
          expandedKeys={['1']}
        />
      )
      expect(screen.queryByText('Nested')).not.toBeInTheDocument()
    })

    it('keeps a user-expanded node after treeData identity changes', async () => {
      const user = userEvent.setup()
      const first = [
        { key: '1', label: 'Parent 1', children: [{ key: '1-1', label: 'Child 1-1' }] }
      ]
      const { rerender } = render(<Tree treeData={first} />)
      const expand = screen.getByText('Parent 1').closest('[role="treeitem"]')?.querySelector('svg')
      if (expand) await user.click(expand)
      await waitFor(() => expect(screen.getByText('Child 1-1')).toBeInTheDocument())
      rerender(
        <Tree
          treeData={[
            { key: '1', label: 'Parent 1', children: [{ key: '1-1', label: 'Child 1-1' }] }
          ]}
        />
      )
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    })

    it('expands a late tree with defaultExpandAll', async () => {
      const { rerender } = render(<Tree defaultExpandAll />)
      rerender(
        <Tree
          defaultExpandAll
          treeData={[{ key: '1', label: 'Parent', children: [{ key: '1-1', label: 'Leaf' }] }]}
        />
      )
      await waitFor(() => expect(screen.getByText('Leaf')).toBeInTheDocument())
    })

    it('clears loading when loadData rejects', async () => {
      const user = userEvent.setup()
      const loadData = vi.fn(() => Promise.reject(new Error('nope')))
      render(
        <Tree treeData={[{ key: '1', label: 'Parent 1', isLeaf: false }]} loadData={loadData} />
      )
      const expand = screen.getByText('Parent 1').closest('[role="treeitem"]')?.querySelector('svg')
      if (expand) await user.click(expand)
      await waitFor(() => expect(loadData).toHaveBeenCalled())
      await waitFor(() => {
        expect(
          screen
            .getByText('Parent 1')
            .closest('[role="treeitem"]')
            ?.querySelector('svg.animate-spin')
        ).toBeNull()
      })
    })

    it('keeps a roving tab stop after clicking a disabled node', async () => {
      const user = userEvent.setup()
      render(
        <Tree
          treeData={[
            { key: '1', label: 'On' },
            { key: '2', label: 'Off', disabled: true }
          ]}
        />
      )
      await user.click(screen.getByText('Off'))
      const enabled = screen.getByText('On').closest('[role="treeitem"]')
      expect(enabled).toHaveAttribute('tabindex', '0')
    })

    it('emits leaf keys for checkStrategy child when only a grandchild is checked', async () => {
      const user = userEvent.setup()
      const onCheckedKeysChange = vi.fn()
      render(
        <Tree
          treeData={sampleTreeData}
          defaultExpandAll
          checkable
          checkStrategy="child"
          checkedKeys={['1-1']}
          onCheckedKeysChange={onCheckedKeysChange}
        />
      )
      const leaf = screen.getByText('Child 1-1').closest('[role="treeitem"]')
      expect(leaf).toHaveAttribute('aria-checked', 'true')
      const boxes = document.querySelectorAll('[data-tiger-tree-check]')
      await user.click(boxes[0] as HTMLInputElement)
      await waitFor(() => expect(onCheckedKeysChange).toHaveBeenCalled())
      const keys = onCheckedKeysChange.mock.calls.at(-1)?.[0] as Array<string | number>
      expect(keys).toEqual(expect.arrayContaining(['1-1', '1-2']))
    })

    it('shows children after searching a parent label', async () => {
      render(<Tree treeData={sampleTreeData} defaultExpandAll searchValue="Parent 1" />)
      expect(screen.getByText('Parent 1')).toBeInTheDocument()
      expect(screen.getByText('Child 1-1')).toBeInTheDocument()
      expect(screen.queryByText('Parent 2')).not.toBeInTheDocument()
    })

    it('swaps ArrowRight/Left in rtl', async () => {
      const user = userEvent.setup()
      render(
        <ConfigProvider dir="rtl">
          <Tree treeData={sampleTreeData} />
        </ConfigProvider>
      )
      const parent = screen.getAllByRole('treeitem')[0]
      act(() => {
        parent.focus()
      })
      await user.keyboard('{ArrowLeft}')
      await waitFor(() => expect(screen.getByText('Child 1-1')).toBeInTheDocument())
    })
  })

  it('accumulates loaded keys after sequential async loads', async () => {
    const onLoadedKeysChange = vi.fn()
    render(
      <Tree
        treeData={[
          { key: 'a', label: 'A', isLeaf: false },
          { key: 'b', label: 'B', isLeaf: false }
        ]}
        loadData={async () => []}
        selectionMode="single"
        onLoadedKeysChange={onLoadedKeysChange}
      />
    )

    await act(async () => {
      fireEvent.click(screen.getByRole('treeitem', { name: 'A' }))
    })
    expect(onLoadedKeysChange).toHaveBeenNthCalledWith(1, ['a'])

    await act(async () => {
      fireEvent.click(screen.getByRole('treeitem', { name: 'B' }))
    })
    expect(onLoadedKeysChange).toHaveBeenCalledTimes(2)
    expect(onLoadedKeysChange).toHaveBeenNthCalledWith(2, ['a', 'b'])
  })

  it('retains controlled loaded keys when async loads finish in one batch', async () => {
    let resolveA!: (children: TreeNode[]) => void
    let resolveB!: (children: TreeNode[]) => void
    const loadData = vi.fn(
      (node: TreeNode) =>
        new Promise<TreeNode[]>((resolve) => {
          if (node.key === 'a') resolveA = resolve
          else resolveB = resolve
        })
    )
    const onLoadedKeysChange = vi.fn()
    const treeData = [
      { key: 'a', label: 'A', isLeaf: false },
      { key: 'b', label: 'B', isLeaf: false }
    ]
    function ControlledTree() {
      const [loadedKeys, setLoadedKeys] = React.useState<TreeNodeKey[]>([])
      return (
        <>
          <Tree
            treeData={treeData}
            loadData={loadData}
            selectionMode="single"
            loadedKeys={loadedKeys}
            onLoadedKeysChange={(keys) => {
              onLoadedKeysChange(keys)
              setLoadedKeys(keys)
            }}
          />
          <output aria-label="Loaded keys">{loadedKeys.join(',')}</output>
        </>
      )
    }
    render(<ControlledTree />)
    fireEvent.click(screen.getByRole('treeitem', { name: 'A' }))
    fireEvent.click(screen.getByRole('treeitem', { name: 'B' }))
    expect(loadData).toHaveBeenCalledTimes(2)

    await act(async () => {
      resolveA([])
      resolveB([])
    })

    expect(onLoadedKeysChange.mock.calls).toEqual([[['a']], [['a', 'b']]])
    expect(screen.getByLabelText('Loaded keys')).toHaveTextContent('a,b')
  })

  it('discards a completed lazy cache when treeData is replaced', async () => {
    let resolveLoad!: (children: { key: string; label: string; isLeaf?: boolean }[]) => void
    const loadData = vi.fn(
      () =>
        new Promise<{ key: string; label: string; isLeaf?: boolean }[]>((resolve) => {
          resolveLoad = resolve
        })
    )
    const { getByRole, rerender } = render(
      <Tree
        treeData={[{ key: '1', label: 'Parent 1', isLeaf: false }]}
        loadData={loadData}
        selectionMode="single"
        aria-label="Lazy"
      />
    )
    fireEvent.click(getByRole('treeitem', { name: 'Parent 1' }))
    expect(loadData).toHaveBeenCalledTimes(1)
    await act(async () => {
      resolveLoad([{ key: '1-1', label: 'Child 1-1', isLeaf: true }])
    })
    expect(screen.getByText('Child 1-1')).toBeInTheDocument()
    rerender(
      <Tree
        treeData={[{ key: '1', label: 'Replacement', isLeaf: false }]}
        loadData={loadData}
        selectionMode="single"
        aria-label="Lazy"
      />
    )
    expect(screen.queryByText('Child 1-1')).not.toBeInTheDocument()
    fireEvent.click(getByRole('treeitem', { name: 'Replacement' }))
    expect(loadData).toHaveBeenCalledTimes(2)
  })

  it('notifies the latest tree callback when a load settles', async () => {
    let resolveLoad!: (children: { key: string; label: string; isLeaf?: boolean }[]) => void
    const loadData = () =>
      new Promise<{ key: string; label: string; isLeaf?: boolean }[]>((resolve) => {
        resolveLoad = resolve
      })
    const stale = vi.fn()
    const fresh = vi.fn()
    const initialTree = [{ key: '1', label: 'Parent 1', isLeaf: false }]
    const { getByRole, rerender } = render(
      <Tree
        treeData={initialTree}
        loadData={loadData}
        selectionMode="single"
        onTreeDataChange={stale}
        aria-label="Callback"
      />
    )
    fireEvent.click(getByRole('treeitem', { name: 'Parent 1' }))
    rerender(
      <Tree
        treeData={initialTree}
        loadData={loadData}
        selectionMode="single"
        onTreeDataChange={fresh}
        aria-label="Callback"
      />
    )
    await act(async () => {
      resolveLoad([])
    })
    expect(stale).not.toHaveBeenCalled()
    expect(fresh).toHaveBeenCalledTimes(1)
  })
  it('marks only the pending row busy when typed key ids collide', async () => {
    for (const [numKey, strKey] of [
      [1, 'n:1'],
      ['x', 's:x']
    ] as const) {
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
      const { getByText, unmount } = render(<Tree treeData={treeData} loadData={loadData} />)
      fireEvent.click(getByText('Branch A').closest('[role="treeitem"]')!)
      await waitFor(() => expect(loadData).toHaveBeenCalledTimes(1))
      const rowA = getByText('Branch A').closest('[role="treeitem"]')!
      const rowB = getByText('Branch B').closest('[role="treeitem"]')!
      expect(rowA).toHaveAttribute('aria-busy', 'true')
      expect(rowA.querySelector('svg.animate-spin')).not.toBeNull()
      expect(rowB).not.toHaveAttribute('aria-busy')
      expect(rowB.querySelector('svg.animate-spin')).toBeNull()
      await act(async () => {
        resolveLoad([{ key: 'child', label: 'Loaded child', isLeaf: true }])
      })
      await waitFor(() => expect(rowA).not.toHaveAttribute('aria-busy'))
      expect(rowB).not.toHaveAttribute('aria-busy')
      unmount()
    }
  })

  it('calls loadData once when expand triggers repeat within one JS task', async () => {
    const resolvers = new Map<TreeNodeKey, (children: TreeNode[]) => void>()
    const loadData = vi.fn(
      (node: TreeNode) =>
        new Promise<TreeNode[]>((resolve) => {
          resolvers.set(node.key, resolve)
        })
    )
    const { getByRole } = render(
      <Tree
        treeData={[
          { key: 'click', label: 'Click branch', isLeaf: false },
          { key: 'key', label: 'Key branch', isLeaf: false }
        ]}
        loadData={loadData}
      />
    )
    const clickRow = getByRole('treeitem', { name: 'Click branch' })
    act(() => {
      fireEvent.click(clickRow.querySelector('button')!)
      fireEvent.click(clickRow.querySelector('button')!)
      clickRow.click()
    })
    expect(loadData).toHaveBeenCalledTimes(1)

    const keyRow = getByRole('treeitem', { name: 'Key branch' })
    act(() => {
      fireEvent.keyDown(keyRow, { key: 'ArrowRight' })
      fireEvent.keyDown(keyRow, { key: 'ArrowRight' })
      fireEvent.keyDown(keyRow, { key: 'Enter' })
    })
    expect(loadData).toHaveBeenCalledTimes(2)

    await act(async () => {
      resolvers.get('click')?.([{ key: 'click-child', label: 'Click child', isLeaf: true }])
      resolvers.get('key')?.([{ key: 'key-child', label: 'Key child', isLeaf: true }])
    })
    expect(getByRole('treeitem', { name: 'Click child' })).toBeInTheDocument()
    expect(getByRole('treeitem', { name: 'Key child' })).toBeInTheDocument()
    expect(loadData).toHaveBeenCalledTimes(2)
  })
  it('retries after rejection and clears stale in-flight entries on treeData reset', async () => {
    const pending: Array<{
      resolve: (children: TreeNode[]) => void
      reject: (reason?: unknown) => void
    }> = []
    const loadData = vi.fn(
      () =>
        new Promise<TreeNode[]>((resolve, reject) => {
          pending.push({ resolve, reject })
        })
    )
    const initialTree = [{ key: '1', label: 'Original branch', isLeaf: false }]
    const { getByRole, rerender } = render(<Tree treeData={initialTree} loadData={loadData} />)
    const row = getByRole('treeitem', { name: 'Original branch' })
    act(() => {
      row.click()
      row.click()
    })
    expect(loadData).toHaveBeenCalledTimes(1)

    await act(async () => pending[0].reject(new Error('network')))
    await waitFor(() => expect(row).not.toHaveAttribute('aria-busy'))
    fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(2)
    await act(async () => pending[1].resolve([{ key: '1-1', label: 'Retry child', isLeaf: true }]))
    expect(getByRole('treeitem', { name: 'Retry child' })).toBeInTheDocument()

    rerender(
      <Tree treeData={[{ key: '1', label: 'Fresh branch', isLeaf: false }]} loadData={loadData} />
    )
    const freshRow = getByRole('treeitem', { name: 'Fresh branch' })
    fireEvent.click(freshRow)
    expect(loadData).toHaveBeenCalledTimes(3)

    rerender(<Tree treeData={initialTree} loadData={loadData} />)
    await act(async () => pending[2].resolve([{ key: 'stale', label: 'Stale child' }]))
    expect(screen.queryByText('Stale child')).toBeNull()

    fireEvent.click(getByRole('treeitem', { name: 'Original branch' }))
    expect(loadData).toHaveBeenCalledTimes(4)
  })
})
