/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useRef } from 'react'
import * as core from '@expcat/tigercat-core'
import type { TreeNode } from '@expcat/tigercat-core'
import { TreeSelect, type TreeSelectRef } from '@expcat/tigercat-react/TreeSelect'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils/react'

const treeData = [
  {
    key: 'fruits',
    label: 'Fruits',
    children: [
      { key: 'apple', label: 'Apple' },
      { key: 'banana', label: 'Banana' }
    ]
  },
  { key: 'leaf', label: 'Leaf' }
]

describe('TreeSelect', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })
  afterEach(() => vi.restoreAllMocks())

  it('keeps one lazy load in flight when the same row is clicked twice', async () => {
    let resolveLoad!: (children: TreeNode[]) => void
    const loadData = vi.fn(
      () =>
        new Promise<TreeNode[]>((resolve) => {
          resolveLoad = resolve
        })
    )
    const onChange = vi.fn()
    const { getByRole } = render(
      <TreeSelect
        treeData={[{ key: 'lazy', label: 'Lazy', isLeaf: false }]}
        loadData={loadData}
        onChange={onChange}
      />
    )
    fireEvent.click(getByRole('combobox'))
    const row = getByRole('treeitem', { name: 'Lazy' })
    fireEvent.click(row)
    fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(onChange).not.toHaveBeenCalled()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')

    await act(async () => resolveLoad([{ key: 'leaf', label: 'Loaded leaf', isLeaf: true }]))
    expect(getByRole('treeitem', { name: 'Loaded leaf' })).toBeInTheDocument()
  })

  it.each(['empty options', 'no search matches'])('omits aria-controls for %s', (emptyState) => {
    const { getByRole, queryByRole } = render(
      <TreeSelect treeData={emptyState === 'empty options' ? [] : treeData} searchable />
    )
    fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    if (emptyState === 'no search matches') {
      fireEvent.change(input, { target: { value: 'missing' } })
    }
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(queryByRole('tree')).not.toBeInTheDocument()
    expect(input).not.toHaveAttribute('aria-controls')
    expect(input).not.toHaveAttribute('aria-activedescendant')
  })

  it('ignores Enter while composing a search query', () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <TreeSelect treeData={[{ key: 'a', label: 'Alpha' }]} searchable onChange={onChange} />
    )
    fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Alpha' } })
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Alpha' }).id
    )
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true, keyCode: 229 })
    expect.soft(onChange).not.toHaveBeenCalled()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('a')
  })

  it('shares one search across typeahead, selected expansion and reopening', () => {
    const filterFn = vi.fn((query: string, node: TreeNode) => node.label.includes(query))
    const onSearch = vi.fn()
    const onExpand = vi.fn()
    const { getByRole } = render(
      <TreeSelect
        treeData={treeData}
        defaultValue="apple"
        searchable
        filterFn={filterFn}
        onSearch={onSearch}
        onExpand={onExpand}
      />
    )
    fireEvent.keyDown(getByRole('combobox'), { key: 'F' })
    const input = getByRole('combobox')
    expect(input).toHaveFocus()
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Apple' }).id
    )
    expect(filterFn).toHaveBeenCalledTimes(4)
    fireEvent.keyDown(input, { key: 'Escape' })
    fireEvent.click(getByRole('combobox'))
    expect(getByRole('combobox')).toHaveValue('F')
    expect(filterFn).toHaveBeenCalledTimes(4)
    expect(onSearch.mock.calls).toEqual([['F']])
    expect(onExpand.mock.calls).toEqual([[['fruits']], [['fruits']]])
  })

  it('keeps an active visible node after narrowing the search', () => {
    const onChange = vi.fn()
    const nodes = [
      { key: 'a', label: 'Alpha' },
      { key: 'b', label: 'Beta' }
    ]
    const { getByRole, rerender } = render(
      <TreeSelect treeData={nodes} searchable defaultOpen onChange={onChange} />
    )
    const input = getByRole('combobox')
    fireEvent.keyDown(input, { key: 'End' })
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Beta' }).id
    )
    rerender(
      <TreeSelect treeData={nodes} searchable defaultOpen searchValue="Alpha" onChange={onChange} />
    )
    expect
      .soft(input)
      .toHaveAttribute('aria-activedescendant', getByRole('treeitem', { name: 'Alpha' }).id)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith('a')
    expect(getByRole('combobox')).toHaveTextContent('Alpha')
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps native text editing in the expanded search input', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()
    render(
      <TreeSelect
        treeData={[
          { key: 'a', label: 'Alpha' },
          { key: 'b', label: 'Beta' }
        ]}
        searchable
        onSearch={onSearchChange}
        aria-label="Search"
      />
    )
    await user.click(screen.getByRole('combobox'))
    const input = screen.getByRole('combobox')
    await user.type(input, 'Beta')
    expect(input).toHaveValue('Beta')
    expect(onSearchChange).toHaveBeenLastCalledWith('Beta')
    expect(screen.queryByRole('treeitem', { name: 'Alpha' })).not.toBeInTheDocument()
    expect(screen.getByRole('treeitem', { name: 'Beta' })).toBeInTheDocument()
    expect(fireEvent.keyDown(input, { key: 'Backspace' })).toBe(true)
    expect(fireEvent.keyDown(input, { key: 'a', ctrlKey: true })).toBe(true)
    await user.keyboard('{Backspace}')
    expect(input).toHaveValue('Bet')
    expect(onSearchChange).toHaveBeenLastCalledWith('Bet')
  })

  it('closes an expanded searchable tree with Escape and restores the trigger', async () => {
    render(<TreeSelect treeData={treeData} defaultExpandAll searchable aria-label="Tree" />)
    await userEvent.click(screen.getByRole('combobox'))
    expect(screen.getByRole('treeitem', { name: /Fruits/ })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.getByRole('combobox')).toHaveFocus())
    expect(screen.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('tree')).not.toBeInTheDocument()
  })
  it('insets tree rows and floors the panel at the trigger width', async () => {
    const user = userEvent.setup()
    render(<TreeSelect treeData={treeData} defaultExpandAll aria-label="Inset" />)
    await user.click(screen.getByRole('combobox'))
    const items = Array.from(document.querySelectorAll('[role="treeitem"]')) as HTMLElement[]
    const parent = items.find((item) => item.textContent?.includes('Fruits'))
    const child = items.find((item) => item.textContent?.includes('Apple'))
    expect(parent?.style.paddingInlineStart).toBe('0.75rem')
    expect(parent?.style.paddingInlineEnd).toBe('0.75rem')
    expect(child?.style.paddingInlineStart).toBe('calc(0.75rem + 24px)')
    expect(child?.style.paddingInlineEnd).toBe('0.75rem')
    const dropdown = document.querySelector('[data-tiger-treeselect-dropdown]') as HTMLElement
    expect(dropdown.style.minWidth).toBe('var(--tiger-overlay-reference-width, 0px)')
  })

  it('keeps an uncontrolled selection after choosing a leaf', async () => {
    const user = userEvent.setup()
    const { getByRole, rerender } = render(
      <TreeSelect treeData={treeData} defaultExpandAll aria-label="Team" />
    )
    const trigger = getByRole('combobox')
    expect(trigger).toHaveTextContent('Select an option')
    await user.click(trigger)
    await user.click(getByRole('treeitem', { name: /Apple/ }))
    expect(getByRole('combobox')).toHaveTextContent('Apple')
    rerender(<TreeSelect treeData={treeData} defaultExpandAll aria-label="Team" />)
    expect(getByRole('combobox')).toHaveTextContent('Apple')
  })

  it('does not select an initially active disabled node with Enter', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <TreeSelect
        treeData={[
          { key: 'blocked', label: 'Blocked', disabled: true },
          { key: 'enabled', label: 'Enabled' }
        ]}
        defaultOpen
        placeholder="Select a node"
        onChange={onChange}
        aria-label="Disabled node"
      />
    )
    const trigger = screen.getByRole('combobox')
    const blocked = screen.getByRole('treeitem', { name: 'Blocked' })
    expect(blocked).toHaveAttribute('aria-disabled', 'true')
    expect(trigger).toHaveAttribute('aria-activedescendant', blocked.id)
    expect(trigger).toHaveTextContent('Select a node')

    trigger.focus()
    await user.keyboard('{Enter}')

    expect(onChange).not.toHaveBeenCalled()
    expect(trigger).toHaveTextContent('Select a node')
  })

  it('expands selected ancestors when opening without defaultExpandAll', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <TreeSelect treeData={treeData} defaultValue="apple" aria-label="Open" />
    )
    const trigger = getByRole('combobox')
    await user.click(trigger)
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Apple' }).id
    )
  })

  it('applies listHeight as the overlay height', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <TreeSelect treeData={treeData} defaultExpandAll listHeight={120} aria-label="Height" />
    )
    await user.click(getByRole('combobox'))
    expect(getByRole('tree')).toHaveStyle({ maxHeight: '120px' })
  })

  it('does not treat an empty string as a selected key', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    const { getByRole } = render(
      <TreeSelect
        treeData={[
          { key: '', label: 'Blank' },
          { key: 'a', label: 'A' }
        ]}
        clearable
        aria-label="Empty"
        onChange={onChange}
      />
    )
    await user.click(getByRole('combobox'))
    await user.click(getByRole('treeitem', { name: 'Blank' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(getByRole('combobox')).not.toHaveTextContent('Blank')
  })

  it('expands a parent from the chevron button', async () => {
    const user = userEvent.setup()
    const { getByRole, queryByRole } = render(
      <TreeSelect treeData={treeData} aria-label="Expand" />
    )
    await user.click(getByRole('combobox'))
    expect(queryByRole('treeitem', { name: /Apple/ })).not.toBeInTheDocument()
    await user.click(getByRole('button', { name: 'Expand' }))
    expect(getByRole('treeitem', { name: /Apple/ })).toBeInTheDocument()
  })

  it('reads FormItem and validates the committed key', async () => {
    const validator = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    const { getByRole, queryByText } = render(
      <Form value={{ team: undefined }} rules={{ team: [{ validator, trigger: 'change' }] }}>
        <FormItem name="team" label="Team">
          <TreeSelect treeData={treeData} defaultExpandAll />
        </FormItem>
      </Form>
    )
    const trigger = getByRole('combobox')
    expect(trigger).toHaveAttribute('id')
    await user.click(trigger)
    expect(queryByText(/required/i)).not.toBeInTheDocument()
    await user.click(getByRole('treeitem', { name: 'Leaf' }))
    await waitFor(() => {
      expect(validator).toHaveBeenCalled()
    })
  })

  it('uses zh-TW labels from the official locale object', async () => {
    const { getByRole, getByText } = render(
      <ConfigProvider locale={zhTW}>
        <TreeSelect treeData={[]} aria-label="TW" />
      </ConfigProvider>
    )
    expect(getByText('請選擇')).toBeInTheDocument()
    fireEvent.click(getByRole('combobox'))
    expect(getByText('暫無結果')).toBeInTheDocument()
  })

  it('enters a child with RTL inline keys', async () => {
    const { getByRole } = render(
      <ConfigProvider locale={arSA}>
        <TreeSelect treeData={treeData} aria-label="RTL" />
      </ConfigProvider>
    )
    const trigger = getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
    expect(getByRole('treeitem', { name: /Apple/ })).toBeInTheDocument()
  })

  it('closes from Done without selecting a leaf', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(<TreeSelect treeData={treeData} aria-label="Done" />)
    await user.click(getByRole('combobox'))
    await user.click(getByRole('button', { name: 'Expand' }))
    await user.click(getByRole('button', { name: 'Done' }))
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('marks the tree as multiselectable', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <TreeSelect treeData={treeData} multiple defaultExpandAll aria-label="Multi" />
    )
    await user.click(getByRole('combobox'))
    expect(getByRole('tree')).toHaveAttribute('aria-multiselectable', 'true')
  })

  it('focuses through ref.current.focus()', () => {
    function Probe() {
      const ref = useRef<TreeSelectRef>(null)
      return (
        <>
          <button type="button" onClick={() => ref.current?.focus()}>
            Focus
          </button>
          <TreeSelect ref={ref} treeData={treeData} aria-label="Ref" />
        </>
      )
    }
    const { getByRole } = render(<Probe />)
    fireEvent.click(getByRole('button', { name: 'Focus' }))
    expect(getByRole('combobox')).toHaveFocus()
  })

  it('has no accessibility violations when open with a label', async () => {
    const { container, getByRole } = render(
      <FormItem label="Team">
        <TreeSelect treeData={treeData} defaultExpandAll />
      </FormItem>
    )
    fireEvent.click(getByRole('combobox'))
    await expectNoA11yViolations(container)
  })

  it('does not count tree nodes on mount, expand toggle or selection updates', () => {
    const countSpy = vi.spyOn(core, 'countTreeNodes')
    const openKeysSpy = vi.spyOn(core, 'getTreeSelectOpenExpandedKeys')
    const { getByRole, rerender } = render(
      <TreeSelect treeData={treeData} defaultOpen aria-label="Uncontrolled" />
    )
    rerender(
      <TreeSelect treeData={treeData} defaultExpandAll defaultOpen aria-label="Uncontrolled" />
    )
    rerender(
      <TreeSelect
        treeData={treeData}
        defaultExpandAll
        defaultOpen
        multiple
        value="apple"
        aria-label="Uncontrolled"
      />
    )
    rerender(
      <TreeSelect
        treeData={treeData}
        defaultExpandAll
        defaultOpen
        multiple
        value="banana"
        aria-label="Uncontrolled"
      />
    )
    expect(countSpy).not.toHaveBeenCalled()
    expect(openKeysSpy).toHaveBeenCalled()
    expect(getByRole('combobox')).toBeInTheDocument()
    countSpy.mockRestore()
    openKeysSpy.mockRestore()
  })

  it('applies defaultExpandAll only when root data turns non-empty and uncontrolled', () => {
    const fruitRow = () =>
      Array.from(document.querySelectorAll('[role="treeitem"]')).find((row) =>
        row.textContent?.includes('Fruits')
      ) ?? null
    const view = render(
      <TreeSelect treeData={[]} defaultExpandAll defaultOpen aria-label="Async" />
    )
    expect(fruitRow()).toBeNull()

    view.rerender(
      <TreeSelect treeData={treeData} defaultExpandAll defaultOpen aria-label="Async" />
    )
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'true')
    expect(document.body.textContent).toContain('Apple')

    fireEvent.click(document.querySelector<HTMLButtonElement>('button[aria-label="Collapse"]')!)
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    view.rerender(
      <TreeSelect
        treeData={treeData.map((node) => ({ ...node }))}
        defaultExpandAll
        defaultOpen
        aria-label="Async"
      />
    )
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')

    view.rerender(<TreeSelect treeData={[]} defaultExpandAll defaultOpen aria-label="Async" />)
    view.rerender(
      <TreeSelect treeData={treeData} defaultExpandAll defaultOpen aria-label="Async" />
    )
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'true')
    view.unmount()

    const controlled = render(
      <TreeSelect
        treeData={[]}
        defaultExpandAll
        defaultOpen
        expandedKeys={[]}
        aria-label="Controlled"
      />
    )
    controlled.rerender(
      <TreeSelect treeData={treeData} defaultExpandAll defaultOpen expandedKeys={[]} />
    )
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    controlled.unmount()

    const lateToggle = render(
      <TreeSelect treeData={treeData} defaultExpandAll={false} defaultOpen />
    )
    lateToggle.rerender(<TreeSelect treeData={treeData} defaultExpandAll defaultOpen />)
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    lateToggle.unmount()
  })
  it('deduplicates same-task lazy load triggers across row, expand icon and keyboard', async () => {
    const pending = new Map<string, (children: TreeNode[]) => void>()
    const loadData = vi.fn(
      (node: TreeNode) =>
        new Promise<TreeNode[]>((resolve) => {
          pending.set(String(node.key), resolve)
        })
    )
    const { getByRole, getByText, queryByText } = render(
      <TreeSelect
        treeData={[
          { key: 1, label: 'First lazy', isLeaf: false },
          { key: 'second', label: 'Second lazy', isLeaf: false }
        ]}
        defaultOpen
        loadData={loadData}
      />
    )
    const firstRow = getByRole('treeitem', { name: 'First lazy' })
    const firstExpand = firstRow.querySelector('button')!
    const combobox = getByRole('combobox')

    act(() => {
      fireEvent.click(firstRow)
      fireEvent.click(firstExpand)
      fireEvent.keyDown(combobox, { key: 'ArrowRight' })
      fireEvent.keyDown(combobox, { key: 'ArrowRight' })
      firstRow.click()
    })
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(firstRow).toHaveAttribute('aria-busy', 'true')
    expect(getByText('Loading...')).toBeInTheDocument()

    const secondExpand = getByRole('treeitem', { name: 'Second lazy' }).querySelector('button')!
    act(() => {
      fireEvent.click(secondExpand)
      fireEvent.click(secondExpand)
    })
    expect(loadData).toHaveBeenCalledTimes(2)

    await act(async () => {
      pending.get('1')?.([{ key: 'child-1', label: 'Loaded child one', isLeaf: true }])
    })
    expect(getByRole('treeitem', { name: 'Loaded child one' })).toBeInTheDocument()
    expect(firstRow).not.toHaveAttribute('aria-busy')
    expect(queryByText('Loading...')).toBeInTheDocument()

    await act(async () => {
      pending.get('second')?.([{ key: 'child-2', label: 'Loaded child two', isLeaf: true }])
    })
    expect(getByRole('treeitem', { name: 'Loaded child two' })).toBeInTheDocument()
    expect(queryByText('Loading...')).toBeNull()

    fireEvent.click(getByRole('treeitem', { name: 'Loaded child one' }))
    expect(loadData).toHaveBeenCalledTimes(2)
  })

  it('clears rejected in-flight loads and ignores stale results after treeData replacement or unmount', async () => {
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
    const initialData = [{ key: 'p', label: 'Original lazy', isLeaf: false }]
    const { getByRole, rerender, queryByText, unmount } = render(
      <TreeSelect treeData={initialData} defaultOpen loadData={loadData} />
    )
    const row = getByRole('treeitem', { name: 'Original lazy' })
    act(() => {
      row.click()
      row.click()
    })
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(row).toHaveAttribute('aria-busy', 'true')

    await act(async () => pending[0].reject(new Error('network')))
    expect(row).not.toHaveAttribute('aria-busy')
    expect(queryByText('Loading...')).toBeNull()

    fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(2)
    expect(row).toHaveAttribute('aria-busy', 'true')

    rerender(
      <TreeSelect
        treeData={[{ key: 'p', label: 'Fresh lazy', isLeaf: false }]}
        defaultOpen
        loadData={loadData}
      />
    )
    const freshRow = getByRole('treeitem', { name: 'Fresh lazy' })
    expect(freshRow).not.toHaveAttribute('aria-busy')
    fireEvent.click(freshRow)
    expect(loadData).toHaveBeenCalledTimes(3)
    expect(freshRow).toHaveAttribute('aria-busy', 'true')

    await act(async () => pending[1].resolve([{ key: 'stale', label: 'Stale child' }]))
    expect(queryByText('Stale child')).toBeNull()
    expect(freshRow).toHaveAttribute('aria-busy', 'true')

    await act(async () =>
      pending[2].resolve([{ key: 'fresh', label: 'Fresh child', isLeaf: true }])
    )
    expect(getByRole('treeitem', { name: 'Fresh child' })).toBeInTheDocument()
    expect(freshRow).not.toHaveAttribute('aria-busy')

    unmount()
    await act(async () => pending[1].reject(new Error('after unmount')))
    expect(loadData).toHaveBeenCalledTimes(3)
  })
})
