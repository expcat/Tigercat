/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, nextTick, ref } from 'vue'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import * as core from '@expcat/tigercat-core'
import type { TreeNode } from '@expcat/tigercat-core'
import { TreeSelect } from '@expcat/tigercat-vue/TreeSelect'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'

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
    const { getByRole, findByRole, emitted } = render(TreeSelect, {
      props: { treeData: [{ key: 'lazy', label: 'Lazy', isLeaf: false }], loadData }
    })
    await fireEvent.click(getByRole('combobox'))
    const row = getByRole('treeitem', { name: 'Lazy' })
    await fireEvent.click(row)
    await fireEvent.click(row)
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(emitted()['update:modelValue']).toBeUndefined()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')

    resolveLoad([{ key: 'leaf', label: 'Loaded leaf', isLeaf: true }])
    expect(await findByRole('treeitem', { name: 'Loaded leaf' })).toBeInTheDocument()
  })

  it.each(['empty options', 'no search matches'])(
    'omits aria-controls for %s',
    async (emptyState) => {
      const { getByRole, queryByRole } = render(TreeSelect, {
        props: {
          treeData: emptyState === 'empty options' ? [] : treeData,
          searchable: true
        }
      })
      await fireEvent.click(getByRole('combobox'))
      const input = getByRole('combobox')
      if (emptyState === 'no search matches') await fireEvent.update(input, 'missing')
      expect(input).toHaveAttribute('aria-expanded', 'true')
      expect(queryByRole('tree')).not.toBeInTheDocument()
      expect(input).not.toHaveAttribute('aria-controls')
      expect(input).not.toHaveAttribute('aria-activedescendant')
    }
  )

  it('ignores Enter while composing a search query', async () => {
    const { getByRole, emitted } = render(TreeSelect, {
      props: { treeData: [{ key: 'a', label: 'Alpha' }], searchable: true }
    })
    await fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    await fireEvent.update(input, 'Alpha')
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Alpha' }).id
    )
    await fireEvent.keyDown(input, { key: 'Enter', isComposing: true, keyCode: 229 })
    expect.soft(emitted()['update:modelValue']).toBeUndefined()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(emitted()['update:modelValue']).toEqual([['a']])
  })

  it('reuses a prefilled search without resetting navigation on late expansion', async () => {
    const filterFn = vi.fn((query: string, node: TreeNode) => node.label.includes(query))
    const { getByRole, rerender, emitted } = render(TreeSelect, {
      props: {
        treeData,
        searchable: true,
        defaultSearchValue: 'F',
        defaultValue: 'apple',
        expandedKeys: [],
        filterFn
      }
    })
    expect(filterFn).toHaveBeenCalledTimes(4)
    await fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    const parent = getByRole('treeitem', { name: /Fruits/ })
    expect(parent).toHaveAttribute('aria-expanded', 'false')
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Apple' }).id
    )
    await fireEvent.keyDown(input, { key: 'ArrowDown' })
    await rerender({ expandedKeys: ['fruits'] })
    expect(parent).toHaveAttribute('aria-expanded', 'true')
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Banana' }).id
    )
    expect(filterFn).toHaveBeenCalledTimes(4)
    expect(emitted()['update:searchValue']).toBeUndefined()
    expect(emitted()['update:expandedKeys']).toEqual([[['fruits']]])
    expect(emitted()['expand']).toEqual([[['fruits']]])
  })

  it('keeps an active visible node after narrowing the search', async () => {
    const { container, getByRole, rerender, emitted } = render(TreeSelect, {
      props: {
        treeData: [
          { key: 'group', label: 'Group', children: [{ key: 'g', label: 'Gamma' }] },
          { key: 'a', label: 'Alpha' },
          { key: 'b', label: 'Beta' }
        ],
        defaultValue: 'g',
        searchable: true,
        defaultOpen: true,
        'aria-label': 'Searchable tree'
      }
    })
    const input = getByRole('combobox')
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Gamma' }).id
    )
    await waitFor(() => expect(input).toHaveFocus())
    expect(emitted()['update:expandedKeys']).toBeUndefined()
    expect(emitted()['expand']).toBeUndefined()
    expect(emitted()['update:open']).toBeUndefined()
    expect(emitted()['update:modelValue']).toBeUndefined()
    await expectNoA11yViolations(container)

    await fireEvent.keyDown(input, { key: 'End' })
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Beta' }).id
    )
    await rerender({ searchValue: 'Alpha' })
    expect
      .soft(input)
      .toHaveAttribute('aria-activedescendant', getByRole('treeitem', { name: 'Alpha' }).id)
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(emitted()['update:modelValue']).toEqual([['a']])
    expect(getByRole('combobox')).toHaveTextContent('Alpha')
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps native text editing in the expanded search input', async () => {
    const user = userEvent.setup()
    const onSearchChange = vi.fn()
    const { getByRole, queryByRole } = render(TreeSelect, {
      props: {
        treeData: [
          { key: 'a', label: 'Alpha' },
          { key: 'b', label: 'Beta' }
        ],
        searchable: true,
        'onUpdate:searchValue': onSearchChange,
        'aria-label': 'Search'
      }
    })
    await user.click(getByRole('combobox'))
    const input = getByRole('combobox')
    await user.type(input, 'Beta')
    expect(input).toHaveValue('Beta')
    expect(onSearchChange).toHaveBeenLastCalledWith('Beta')
    expect(queryByRole('treeitem', { name: 'Alpha' })).not.toBeInTheDocument()
    expect(getByRole('treeitem', { name: 'Beta' })).toBeInTheDocument()
    const backspace = new KeyboardEvent('keydown', {
      key: 'Backspace',
      bubbles: true,
      cancelable: true
    })
    const selectAll = new KeyboardEvent('keydown', {
      key: 'a',
      ctrlKey: true,
      bubbles: true,
      cancelable: true
    })
    await fireEvent(input, backspace)
    await fireEvent(input, selectAll)
    expect(backspace.defaultPrevented).toBe(false)
    expect(selectAll.defaultPrevented).toBe(false)
    await user.keyboard('{Backspace}')
    expect(input).toHaveValue('Bet')
    expect(onSearchChange).toHaveBeenLastCalledWith('Bet')
  })

  it('closes an expanded searchable tree with Escape and restores the trigger', async () => {
    const { getByRole, queryByRole } = render(TreeSelect, {
      props: { treeData, defaultExpandAll: true, searchable: true, 'aria-label': 'Tree' }
    })
    await userEvent.click(getByRole('combobox'))
    expect(getByRole('treeitem', { name: /Fruits/ })).toHaveAttribute('aria-expanded', 'true')
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(getByRole('combobox')).toHaveFocus())
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
    expect(queryByRole('tree')).not.toBeInTheDocument()
  })
  it('keeps an uncontrolled selection after choosing a leaf', async () => {
    const { getByRole } = render(TreeSelect, {
      props: { treeData, defaultExpandAll: true, 'aria-label': 'Team' }
    })
    const trigger = getByRole('combobox')
    expect(trigger).toHaveTextContent('Select an option')
    await fireEvent.click(trigger)
    await fireEvent.click(getByRole('treeitem', { name: /Apple/ }))
    expect(getByRole('combobox')).toHaveTextContent('Apple')
  })

  it('expands selected ancestors when opening without defaultExpandAll', async () => {
    const { getByRole } = render(TreeSelect, {
      props: { treeData, defaultValue: 'apple', 'aria-label': 'Open' }
    })
    const trigger = getByRole('combobox')
    await fireEvent.click(trigger)
    expect(trigger).toHaveAttribute(
      'aria-activedescendant',
      getByRole('treeitem', { name: 'Apple' }).id
    )
  })

  it('uses the provided expansion on a controlled initial open', async () => {
    const { getByRole, queryByRole, rerender, emitted } = render(TreeSelect, {
      props: {
        treeData,
        defaultValue: 'apple',
        open: true,
        expandedKeys: [],
        searchable: true,
        'aria-label': 'Controlled tree'
      }
    })
    const input = getByRole('combobox')
    const parent = getByRole('treeitem', { name: /Fruits/ })
    expect(parent).toHaveAttribute('aria-expanded', 'false')
    expect(queryByRole('treeitem', { name: 'Apple' })).not.toBeInTheDocument()
    expect(input).toHaveAttribute('aria-activedescendant', parent.id)
    await waitFor(() => expect(input).toHaveFocus())
    expect(emitted()['expand']).toBeUndefined()
    expect(emitted()['update:expandedKeys']).toBeUndefined()

    await rerender({ expandedKeys: ['fruits'] })
    expect(getByRole('treeitem', { name: 'Apple' })).toBeInTheDocument()
    expect(emitted()['update:expandedKeys']).toBeUndefined()
  })

  it('opens and navigates parent and child rows with RTL inline keys', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(
            ConfigProvider,
            { locale: arSA },
            {
              default: () => h(TreeSelect, { treeData, 'aria-label': 'RTL' })
            }
          )
      }
    })
    const { getByRole, queryByRole } = render(Wrapper)
    const trigger = getByRole('combobox')
    trigger.focus()
    await fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    const parent = getByRole('treeitem', { name: /Fruits/ })
    expect(parent).toHaveAttribute('aria-expanded', 'false')
    expect(queryByRole('treeitem', { name: 'Apple' })).not.toBeInTheDocument()

    await fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
    expect(parent).toHaveAttribute('aria-expanded', 'true')
    const child = getByRole('treeitem', { name: 'Apple' })
    await fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
    expect(trigger).toHaveAttribute('aria-activedescendant', child.id)
    await fireEvent.keyDown(trigger, { key: 'ArrowRight' })
    expect(trigger).toHaveAttribute('aria-activedescendant', parent.id)
  })

  it('insets tree rows and floors the panel at the trigger width', async () => {
    const { getByRole } = render(TreeSelect, {
      props: { treeData, defaultExpandAll: true, 'aria-label': 'Inset' }
    })
    await fireEvent.click(getByRole('combobox'))
    expect(getByRole('treeitem', { name: /Fruits/ })).toHaveStyle({
      paddingInlineStart: '0.75rem',
      paddingInlineEnd: '0.75rem'
    })
    expect(getByRole('treeitem', { name: /Apple/ })).toHaveStyle({
      paddingInlineStart: 'calc(0.75rem + 24px)',
      paddingInlineEnd: '0.75rem'
    })
    const dropdown = document.querySelector('[data-tiger-treeselect-dropdown]') as HTMLElement
    expect(dropdown.style.minWidth).toBe('var(--tiger-overlay-reference-width, 0px)')
  })

  it('applies listHeight as the overlay height', async () => {
    const { getByRole } = render(TreeSelect, {
      props: {
        treeData,
        defaultExpandAll: true,
        listHeight: 120,
        'aria-label': 'Height'
      }
    })
    await fireEvent.click(getByRole('combobox'))
    expect(getByRole('tree')).toHaveStyle({ maxHeight: '120px' })
  })

  it('expands a parent from the chevron button', async () => {
    const { getByRole, queryByRole } = render(TreeSelect, {
      props: { treeData, 'aria-label': 'Expand' }
    })
    await fireEvent.click(getByRole('combobox'))
    expect(queryByRole('treeitem', { name: /Apple/ })).not.toBeInTheDocument()
    await fireEvent.click(getByRole('button', { name: 'Expand' }))
    expect(getByRole('treeitem', { name: /Apple/ })).toBeInTheDocument()
  })

  it('reads FormItem and validates the committed key', async () => {
    const validator = vi.fn().mockResolvedValue(undefined)
    const Wrapper = defineComponent({
      setup() {
        const model = ref<{ team?: unknown }>({})
        return () =>
          h(
            Form,
            {
              modelValue: model.value,
              'onUpdate:modelValue': (next: { team?: unknown }) => {
                model.value = next
              },
              rules: { team: [{ validator, trigger: 'change' }] }
            },
            {
              default: () =>
                h(
                  FormItem,
                  { name: 'team', label: 'Team' },
                  {
                    default: () => h(TreeSelect, { treeData, defaultExpandAll: true })
                  }
                )
            }
          )
      }
    })
    const { getByRole, queryByText } = render(Wrapper)
    const trigger = getByRole('combobox')
    expect(trigger).toHaveAttribute('id')
    await fireEvent.click(trigger)
    expect(queryByText(/required/i)).not.toBeInTheDocument()
    await fireEvent.click(getByRole('treeitem', { name: 'Leaf' }))
    await waitFor(() => {
      expect(validator).toHaveBeenCalled()
    })
  })

  it('uses zh-TW labels from the official locale object', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(
            ConfigProvider,
            { locale: zhTW },
            {
              default: () => h(TreeSelect, { treeData: [], 'aria-label': 'TW' })
            }
          )
      }
    })
    const { getByRole, getByText } = render(Wrapper)
    expect(getByText('請選擇')).toBeInTheDocument()
    await fireEvent.click(getByRole('combobox'))
    expect(getByText('暫無結果')).toBeInTheDocument()
  })

  it('closes from Done without selecting a leaf', async () => {
    const { getByRole } = render(TreeSelect, {
      props: { treeData, 'aria-label': 'Done' }
    })
    await fireEvent.click(getByRole('combobox'))
    await fireEvent.click(getByRole('button', { name: 'Expand' }))
    await fireEvent.click(getByRole('button', { name: 'Done' }))
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('has no accessibility violations when open with a label', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(
            FormItem,
            { label: 'Team' },
            {
              default: () => h(TreeSelect, { treeData, defaultExpandAll: true })
            }
          )
      }
    })
    const { container, getByRole } = render(Wrapper)
    await fireEvent.click(getByRole('combobox'))
    await expectNoA11yViolations(container)
  })

  it('does not count tree nodes on mount or defaultExpandAll updates', async () => {
    const countSpy = vi.spyOn(core, 'countTreeNodes')
    const openKeysSpy = vi.spyOn(core, 'getTreeSelectOpenExpandedKeys')
    const { getByRole, rerender } = render(TreeSelect, {
      props: { treeData, open: true, 'aria-label': 'Uncontrolled' }
    })
    await rerender({ defaultExpandAll: true })
    await nextTick()
    expect(countSpy).not.toHaveBeenCalled()
    expect(openKeysSpy).toHaveBeenCalled()
    expect(getByRole('combobox')).toBeInTheDocument()
    countSpy.mockRestore()
    openKeysSpy.mockRestore()
  })

  it('applies defaultExpandAll only when root data turns non-empty and uncontrolled', async () => {
    const fruitRow = () =>
      Array.from(document.querySelectorAll('[role="treeitem"]')).find((row) =>
        row.textContent?.includes('Fruits')
      ) ?? null
    const view = render(TreeSelect, {
      props: { treeData: [], defaultExpandAll: true, open: true, 'aria-label': 'Async' }
    })
    expect(fruitRow()).toBeNull()

    await view.rerender({ treeData })
    await nextTick()
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'true')
    expect(document.body.textContent).toContain('Apple')

    await fireEvent.click(
      document.querySelector<HTMLButtonElement>('button[aria-label="Collapse"]')!
    )
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    await view.rerender({ treeData: treeData.map((node) => ({ ...node })) })
    await nextTick()
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')

    await view.rerender({ treeData: [] })
    await nextTick()
    await view.rerender({ treeData })
    await nextTick()
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'true')
    view.unmount()

    const controlled = render(TreeSelect, {
      props: { treeData: [], defaultExpandAll: true, open: true, expandedKeys: [] }
    })
    await controlled.rerender({ treeData })
    await nextTick()
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    controlled.unmount()

    const lateToggle = render(TreeSelect, {
      props: { treeData, defaultExpandAll: false, open: true }
    })
    await lateToggle.rerender({ defaultExpandAll: true })
    await nextTick()
    expect(fruitRow()).toHaveAttribute('aria-expanded', 'false')
    lateToggle.unmount()
  })
})
