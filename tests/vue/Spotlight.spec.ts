/**
 * @vitest-environment happy-dom
 */

import { defineComponent, h, nextTick, ref, shallowRef } from 'vue'
import { fireEvent, render, waitFor } from '@testing-library/vue'
import { describe, expect, it, vi } from 'vitest'
import { Spotlight } from '@expcat/tigercat-vue/Spotlight'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { SpotlightItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils'

const items: SpotlightItem[] = [
  {
    key: 'dashboard',
    label: 'Open Dashboard',
    description: 'View workspace metrics',
    group: 'Navigation',
    shortcut: ['⌘', 'D']
  },
  {
    key: 'docs',
    label: 'Search Docs',
    group: 'Navigation',
    keywords: ['help']
  },
  {
    key: 'invite',
    label: 'Invite teammate',
    group: 'Actions',
    disabled: true
  }
]

describe('Spotlight (Vue)', () => {
  it('does not render or filter results when closed', async () => {
    const filterItem = vi.fn(() => true)
    const { rerender } = render(Spotlight, { props: { items, filterItem } })

    await rerender({ recentIds: ['docs'] })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
    expect(filterItem).not.toHaveBeenCalled()
  })

  it('renders dialog, title and search input when open', () => {
    render(Spotlight, {
      props: { open: true, items, title: 'Command menu', placeholder: 'Find command' }
    })

    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
    expect(document.querySelector('input')?.getAttribute('placeholder')).toBe('Find command')
    expect(document.body).toHaveTextContent('Command menu')
  })

  it('filters results by fuzzy query and keyword', async () => {
    render(Spotlight, { props: { open: true, items } })

    await fireEvent.update(document.querySelector('input')!, 'help')

    expect(document.body).toHaveTextContent('Search Docs')
    expect(document.body).not.toHaveTextContent('Open Dashboard')
  })

  it('renders grouped results and one shortcut badge on the command row', () => {
    render(Spotlight, { props: { open: true, items } })

    expect(document.body).toHaveTextContent('Navigation')
    expect(document.body).toHaveTextContent('Actions')
    const dashboard = [...document.querySelectorAll('[role="option"]')].find((option) =>
      option.textContent?.includes('Open Dashboard')
    )
    expect(dashboard?.querySelectorAll('kbd')).toHaveLength(1)
    expect(dashboard?.querySelector('kbd')).toHaveTextContent('⌘ D')
    expect(document.querySelectorAll('kbd')).toHaveLength(1)
    expect(document.querySelector('[data-tiger-spotlight-footer]')).toBeNull()
  })

  it('selects active item with Enter and closes by default', async () => {
    const { emitted } = render(Spotlight, { props: { open: true, items } })

    await fireEvent.keyDown(document.querySelector('input')!, { key: 'Enter' })

    expect(emitted().select).toEqual([[items[0]]])
    expect(emitted()['update:open']).toEqual([[false]])
  })

  it('skips disabled items during keyboard navigation', async () => {
    const disabledFirstItems = [
      { key: 'disabled', label: 'Disabled action', disabled: true },
      { key: 'enabled', label: 'Enabled action' }
    ]
    const { emitted } = render(Spotlight, {
      props: { open: true, items: disabledFirstItems }
    })

    const input = document.querySelector('input')!
    expect(input.getAttribute('aria-activedescendant')).toContain('option-1')

    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(emitted().select).toEqual([[disabledFirstItems[1]]])
  })

  it('follows the displayed groups for keyboard and hover while keeping shortcut priority', async () => {
    const groupedItems: SpotlightItem[] = [
      { key: 'a1', label: 'Command 1', group: 'A' },
      { key: 'b1', label: 'Command 2', group: 'B', shortcut: 'Ctrl Y' },
      { key: 'a2', label: 'Command 3', group: 'A', shortcut: 'Ctrl Y' },
      { key: 'a3', label: 'Command 4', group: 'A', disabled: true }
    ]
    const { emitted, getAllByRole, getByRole } = render(Spotlight, {
      props: { open: true, query: 'command', items: groupedItems, closeOnSelect: false }
    })
    const input = getByRole('combobox')
    const first = getByRole('option', { name: 'Command 1' })
    const second = getByRole('option', { name: /^Command 2/ })
    const third = getByRole('option', { name: /^Command 3/ })
    const disabled = getByRole('option', { name: 'Command 4' })
    const press = (key: string) => fireEvent.keyDown(input, { key })
    const expectActive = (option: HTMLElement) => {
      expect(input).toHaveAttribute('aria-activedescendant', option.id)
      expect(getAllByRole('option', { selected: true })).toEqual([option])
    }

    expect(getAllByRole('option')).toEqual([first, third, disabled, second])
    expectActive(first)
    await press('End')
    expectActive(second)
    await press('Home')
    await press('ArrowDown')
    expectActive(third)
    await press('ArrowDown')
    await press('Enter')
    expectActive(second)
    expect(emitted().select).toEqual([[groupedItems[1]]])
    await press('ArrowDown')
    expectActive(first)
    await press('ArrowUp')
    expectActive(second)

    await fireEvent.mouseEnter(disabled)
    expectActive(second)
    await fireEvent.mouseEnter(third)
    expectActive(third)
    await press('Enter')
    await press('ArrowDown')
    expectActive(second)
    await fireEvent.keyDown(input, { key: 'y', ctrlKey: true })
    expect(emitted().select).toEqual([[groupedItems[1]], [groupedItems[2]], [groupedItems[1]]])
  })

  it('scrolls a replacement at the same id and skips refreshes of the active option', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    const commands: SpotlightItem[] = [
      { key: 'd1', label: 'Disabled first', group: 'A', disabled: true },
      { key: 1, label: 'Original', group: 'B' },
      { key: 'd2', label: 'Disabled second', group: 'A', disabled: true }
    ]
    const menu = shallowRef({ items: commands, title: 'Commands' })
    const Menu = defineComponent({
      setup: () => () => h(ConfigProvider, null, () => h(Spotlight, { open: true, ...menu.value }))
    })

    try {
      const { findByRole, getByRole } = render(Menu)
      const original = await findByRole('option', { name: 'Original' })
      expect(getByRole('combobox')).toHaveAttribute('aria-activedescendant', original.id)
      expect(scroll.mock.contexts).toContain(original)
      scroll.mockClear()

      const clonedCommands = commands.map((command) => ({ ...command }))
      const expectStable = async (items: SpotlightItem[], title: string) => {
        menu.value = { items, title }
        await findByRole('dialog', { name: title })
        expect(getByRole('combobox')).toHaveAttribute('aria-activedescendant', original.id)
        expect(scroll).not.toHaveBeenCalled()
      }
      await expectStable([...commands], 'New array')
      await expectStable(clonedCommands, 'New command objects')
      await expectStable(clonedCommands, 'New title')

      menu.value = {
        items: [commands[0], { key: '1', label: 'Updated command', group: 'B' }, commands[2]],
        title: 'Commands'
      }
      const sameNode = await findByRole('option', { name: 'Updated command' })
      expect(sameNode).toBe(original)
      expect(getByRole('combobox')).toHaveAttribute('aria-activedescendant', sameNode.id)
      expect(scroll.mock.contexts).toContain(sameNode)
      scroll.mockClear()

      menu.value = {
        items: [commands[0], { key: 'replacement', label: 'Replacement', group: 'B' }, commands[2]],
        title: 'Commands'
      }

      const replacement = await findByRole('option', { name: 'Replacement' })
      expect(replacement.id).toBe(original.id)
      expect(getByRole('combobox')).toHaveAttribute('aria-activedescendant', replacement.id)
      expect(scroll.mock.contexts).toContain(replacement)
    } finally {
      scroll.mockRestore()
    }
  })

  it('resets the active command when recent IDs reorder the open results', async () => {
    const commands: SpotlightItem[] = [
      { key: 'a', label: 'Alpha' },
      { key: 'b', label: 'Beta', data: { command: 'search' } },
      { key: 'c', label: 'Charlie', disabled: true }
    ]
    const { emitted, getByRole, getAllByRole, rerender } = render(Spotlight, {
      props: { open: true, query: '', items: commands, closeOnSelect: false }
    })
    const input = getByRole('combobox')
    const beta = getByRole('option', { name: 'Beta' })
    await fireEvent.keyDown(input, { key: 'ArrowDown' })
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)
    const previousId = beta.id

    await rerender({ recentIds: ['b', 'c'] })

    const charlie = getByRole('option', { name: 'Charlie' })
    expect(getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Beta',
      'Charlie',
      'Alpha'
    ])
    expect(charlie).toHaveAttribute('id', previousId)
    expect(charlie).toHaveAttribute('aria-disabled', 'true')
    expect(getAllByRole('option', { selected: true })).toEqual([beta])
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)
    expect(emitted().select).toBeUndefined()
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(emitted().select).toEqual([[commands[1]]])
  })

  it('applies recent IDs only to empty searches and preserves the active search match', async () => {
    const commands: SpotlightItem[] = [
      { key: 'a1', label: 'Find one', group: 'A' },
      { key: 'b1', label: 'Find two', group: 'B', data: { command: 2 } },
      { key: 'a2', label: 'Find three', group: 'A' },
      { key: 'exact', label: 'Find' },
      { key: 'miss', label: 'Settings' }
    ]
    const query = '  FÍND  '
    const filterItem = vi.fn(() => true)
    const { emitted, getByRole, getAllByRole, rerender } = render(Spotlight, {
      props: {
        open: true,
        query,
        items: commands,
        recentIds: ['a2'],
        limit: 3,
        closeOnSelect: false,
        filterItem
      }
    })
    const input = getByRole('combobox')
    const optionLabels = () => getAllByRole('option').map((option) => option.textContent)

    expect(optionLabels()).toEqual(['Find', 'Find one', 'Find two'])
    expect(filterItem.mock.calls).toEqual(commands.map((item) => [query, item]))
    await fireEvent.keyDown(input, { key: 'End' })
    const activeId = getByRole('option', { name: 'Find two', selected: true }).id
    expect(input).toHaveAttribute('aria-activedescendant', activeId)

    filterItem.mockClear()
    await rerender({ recentIds: ['a2', 'a1'] })
    expect(optionLabels()).toEqual(['Find', 'Find one', 'Find two'])
    expect(input).toHaveAttribute('aria-activedescendant', activeId)
    expect(filterItem).not.toHaveBeenCalled()
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(emitted().select).toEqual([[commands[1]]])

    const emptyQuery = ' \u0301 '
    await rerender({ query: emptyQuery })
    expect(optionLabels()).toEqual(['Find three', 'Find one', 'Find two'])
    expect(getByRole('option', { selected: true })).toHaveTextContent('Find three')
    expect(filterItem.mock.calls).toEqual(
      [2, 0, 1, 3, 4].map((index) => [emptyQuery, commands[index]])
    )
  })

  it('clears optional activation only when recent IDs change the displayed group order', async () => {
    const commands: SpotlightItem[] = [
      { key: 'a1', label: 'Alpha', group: 'A' },
      { key: 'b1', label: 'Beta', group: 'B' },
      { key: 'a2', label: 'Gamma', group: 'A' }
    ]
    const recentIds = ref<string[]>(['a1', 'a2'])
    const onSelect = vi.fn()
    const Menu = defineComponent({
      setup: () => () =>
        h(Spotlight, {
          open: true,
          items: commands,
          recentIds: recentIds.value,
          defaultActiveFirstItem: false,
          onSelect
        })
    })
    const { getByRole, queryAllByRole } = render(Menu)
    const input = getByRole('combobox')
    await fireEvent.keyDown(input, { key: 'End' })
    const beta = getByRole('option', { name: 'Beta' })
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)

    recentIds.value = ['a1', 'a2']
    await nextTick()
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)
    recentIds.value.push('missing')
    await nextTick()
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)
    recentIds.value.splice(1, 1, 'b1')
    await nextTick()
    expect(input).toHaveAttribute('aria-activedescendant', beta.id)

    recentIds.value.splice(0, 2, 'b1', 'a2')
    await nextTick()
    expect(input).not.toHaveAttribute('aria-activedescendant')
    expect(queryAllByRole('option', { selected: true })).toEqual([])
    await fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSelect).not.toHaveBeenCalled()
  })

  it('supports controlled query updates', async () => {
    const Controlled = defineComponent({
      setup() {
        const query = ref('')
        return () =>
          h(Spotlight, {
            open: true,
            items,
            query: query.value,
            'onUpdate:query': (nextQuery: string) => {
              query.value = nextQuery
            }
          })
      }
    })

    render(Controlled)
    await fireEvent.update(document.querySelector('input')!, 'doc')

    expect((document.querySelector('input') as HTMLInputElement).value).toBe('doc')
  })

  it('closes on Escape and mask click', async () => {
    const { emitted, rerender } = render(Spotlight, { props: { open: true, items } })

    await fireEvent.keyDown(document.querySelector('input')!, { key: 'Escape' })
    expect(emitted()['update:open']).toEqual([[false]])

    await rerender({ open: true, items })
    await fireEvent.click(
      document.querySelector('[data-tiger-spotlight-root] > [aria-hidden="true"]')!
    )
    expect(emitted()['update:open']).toEqual([[false], [false]])
  })

  it('shows empty text when no result matches', async () => {
    render(Spotlight, { props: { open: true, items, emptyText: 'Nothing here' } })

    await fireEvent.update(document.querySelector('input')!, 'zzzz')

    expect(document.body).toHaveTextContent('Nothing here')
  })

  describe('Edge Cases', () => {
    it('keeps the panel open when closeOnSelect is false', async () => {
      const { emitted } = render(Spotlight, {
        props: { open: true, items, closeOnSelect: false }
      })

      await fireEvent.keyDown(document.querySelector('input')!, { key: 'Enter' })

      expect(emitted().select).toEqual([[items[0]]])
      expect(emitted()['update:open']).toBeUndefined()
    })

    it('does not close from mask click when maskClosable is false', async () => {
      const { emitted } = render(Spotlight, {
        props: { open: true, items, maskClosable: false }
      })

      await fireEvent.click(document.querySelector('[aria-hidden="true"]')!)

      expect(emitted()['update:open']).toBeUndefined()
    })

    it('applies custom filters and result limits', () => {
      render(Spotlight, {
        props: {
          open: true,
          items,
          filterItem: (_query: string, item: SpotlightItem) => item.group === 'Navigation',
          limit: 1
        }
      })

      expect(document.querySelectorAll('[role="option"]')).toHaveLength(1)
      expect(document.body).toHaveTextContent('Open Dashboard')
      expect(document.body).not.toHaveTextContent('Search Docs')
    })

    it('does not select disabled items on click', async () => {
      const { emitted } = render(Spotlight, { props: { open: true, items } })

      await fireEvent.click(document.body.querySelector('[aria-disabled="true"]')!)

      expect(emitted().select).toBeUndefined()
    })

    it('renders string icons safely', () => {
      render(Spotlight, {
        props: { open: true, items: [{ key: 'icon', label: 'Icon command', icon: '★' }] }
      })

      expect(document.body).toHaveTextContent('★')
      expect(document.body).toHaveTextContent('Icon command')
    })

    it('renders a registered icon name as svg and an unknown string as text', () => {
      render(Spotlight, {
        props: {
          open: true,
          items: [
            { key: 'find', label: 'Find command', icon: 'search' },
            { key: 'star', label: 'Star command', icon: '★' }
          ]
        }
      })

      const options = [...document.querySelectorAll('[role="option"]')]
      const find = options.find((option) => option.textContent?.includes('Find command'))
      const star = options.find((option) => option.textContent?.includes('Star command'))
      expect(find?.querySelector('svg')).toBeTruthy()
      expect(find?.textContent).not.toContain('search')
      expect(star?.querySelector('svg')).toBeNull()
      expect(star?.textContent).toContain('★')
    })
  })

  it('has no accessibility violations', async () => {
    render(Spotlight, { props: { open: true, items, hotkey: false } })
    await expectNoA11yViolations(document.body)
  })

  it('does not open from a hotkey unless one is set', async () => {
    render(Spotlight, { props: { items } })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
  })

  it('claims the hotkey after mount and releases it when hotkey turns off', async () => {
    const hotkey = ref(false)
    const Page = defineComponent({
      setup() {
        return () => h(Spotlight, { items, hotkey: hotkey.value })
      }
    })
    render(Page)

    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()

    hotkey.value = true
    await nextTick()
    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()

    hotkey.value = false
    await nextTick()
    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
  })

  it('closes from the toggle hotkey on the panel search input only', async () => {
    const Page = defineComponent({
      setup() {
        return () =>
          h('div', [h('input', { 'aria-label': 'notes' }), h(Spotlight, { items, hotkey: true })])
      }
    })
    render(Page)
    const notes = document.querySelector('input[aria-label="notes"]')!

    await fireEvent.keyDown(notes, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()

    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    const search = document.querySelector('[data-tiger-spotlight-root] input')!
    search.focus()
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()

    await fireEvent.keyDown(search, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
  })

  it('selects an item from its shortcut while open', async () => {
    const { emitted } = render(Spotlight, {
      props: { open: true, items, hotkey: false }
    })
    await fireEvent.keyDown(document, { key: 'd', metaKey: true })
    expect(emitted().select).toEqual([[items[0]]])
  })

  it('keeps listbox mounted when there are no matches and names the dialog from locale', async () => {
    render({
      setup: () => () =>
        h(ConfigProvider, { locale: zhCN }, () =>
          h(Spotlight, { open: true, items, hotkey: false, query: 'zzzzzzz' })
        )
    })
    expect(document.querySelector('[role="dialog"]')).toHaveAccessibleName('命令面板')
    expect(document.querySelector('[role="listbox"]')).toBeInTheDocument()
    expect(document.querySelector('[role="status"]')).toHaveTextContent('暂无结果')
    expect(document.body).not.toHaveTextContent('Open Dashboard')
  })

  it('hosts nested overlays on the trap root', () => {
    render(Spotlight, { props: { open: true, items, hotkey: false } })
    const root = document.querySelector('[data-tiger-spotlight-root]')
    expect(root?.querySelector(':scope > [data-tiger-overlay-host]')).toBeTruthy()
  })

  it('restores focus after defaultOpen Escape', async () => {
    const App = defineComponent({
      setup() {
        const show = ref(false)
        return () =>
          h('div', [
            h('button', { type: 'button', onClick: () => (show.value = true) }, 'Before'),
            show.value ? h(Spotlight, { defaultOpen: true, items, hotkey: false }) : null
          ])
      }
    })
    const { getByRole } = render({
      setup: () => () => h(ConfigProvider, null, () => h(App))
    })
    const opener = getByRole('button', { name: 'Before' })
    opener.focus()
    await fireEvent.click(opener)
    await waitFor(() => expect(getByRole('combobox')).toHaveFocus())
    await fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => {
      expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
    })
    expect(opener).toHaveFocus()
  })
})
