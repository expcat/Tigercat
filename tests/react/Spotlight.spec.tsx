/**
 * @vitest-environment happy-dom
 */

import React, { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { Spotlight } from '@expcat/tigercat-react/Spotlight'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { SpotlightHandle, SpotlightItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils/react'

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

describe('Spotlight (React)', () => {
  it('does not render when closed', () => {
    render(<Spotlight items={items} />)

    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
  })

  it('renders dialog, title and search input when open', () => {
    render(<Spotlight open items={items} title="Command menu" placeholder="Find command" />)

    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
    expect(document.querySelector('#tiger-spotlight')).not.toBeInTheDocument()
    expect(document.querySelector('input')?.getAttribute('placeholder')).toBe('Find command')
    expect(document.body).toHaveTextContent('Command menu')
  })

  it('filters results by fuzzy query and keyword', async () => {
    const user = userEvent.setup()
    render(<Spotlight open items={items} />)

    await user.type(document.querySelector('input')!, 'help')

    expect(document.body).toHaveTextContent('Search Docs')
    expect(document.body).not.toHaveTextContent('Open Dashboard')
  })

  it('renders grouped results and one shortcut badge on the command row', () => {
    render(<Spotlight open items={items} />)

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

  it('selects the active item with Enter and closes by default', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const onOpenChange = vi.fn()

    render(<Spotlight open items={items} onSelect={onSelect} onOpenChange={onOpenChange} />)
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith(items[0])
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it('skips disabled items during keyboard navigation', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    const disabledFirstItems = [
      { key: 'disabled', label: 'Disabled action', disabled: true },
      { key: 'enabled', label: 'Enabled action' }
    ]

    render(<Spotlight open items={disabledFirstItems} onSelect={onSelect} />)
    const input = document.querySelector('input')!

    expect(input.getAttribute('aria-activedescendant')).toContain('option-1')
    await user.keyboard('{Enter}')

    expect(onSelect).toHaveBeenCalledWith(disabledFirstItems[1])
  })

  it('follows the displayed groups for keyboard and hover while keeping shortcut priority', async () => {
    const user = userEvent.setup()
    const groupedItems: SpotlightItem[] = [
      { key: 'a1', label: 'Command 1', group: 'A' },
      { key: 'b1', label: 'Command 2', group: 'B', shortcut: 'Ctrl Y' },
      { key: 'a2', label: 'Command 3', group: 'A', shortcut: 'Ctrl Y' },
      { key: 'a3', label: 'Command 4', group: 'A', disabled: true }
    ]
    const onSelect = vi.fn()
    render(
      <Spotlight
        open
        query="command"
        items={groupedItems}
        closeOnSelect={false}
        onSelect={onSelect}
      />
    )

    const input = screen.getByRole('combobox')
    const first = screen.getByRole('option', { name: 'Command 1' })
    const second = screen.getByRole('option', { name: /^Command 2/ })
    const third = screen.getByRole('option', { name: /^Command 3/ })
    const disabled = screen.getByRole('option', { name: 'Command 4' })
    const expectActive = (option: HTMLElement) => {
      expect(input).toHaveAttribute('aria-activedescendant', option.id)
      expect(screen.getAllByRole('option', { selected: true })).toEqual([option])
    }

    expect(screen.getAllByRole('option')).toEqual([first, third, disabled, second])
    expectActive(first)
    await user.keyboard('{End}')
    expectActive(second)
    await user.keyboard('{Home}{ArrowDown}')
    expectActive(third)
    await user.keyboard('{ArrowDown}{Enter}')
    expectActive(second)
    expect(onSelect).toHaveBeenLastCalledWith(groupedItems[1])
    await user.keyboard('{ArrowDown}')
    expectActive(first)
    await user.keyboard('{ArrowUp}')
    expectActive(second)

    await user.hover(disabled)
    expectActive(second)
    await user.hover(third)
    expectActive(third)
    await user.keyboard('{Enter}')
    expect(onSelect).toHaveBeenLastCalledWith(groupedItems[2])
    await user.keyboard('{ArrowDown}')
    expectActive(second)
    await user.keyboard('{Control>}y{/Control}')
    expect(onSelect).toHaveBeenCalledTimes(3)
    expect(onSelect).toHaveBeenLastCalledWith(groupedItems[1])
  })

  it('applies recent IDs only to empty searches and preserves the active search match', () => {
    const commands: SpotlightItem[] = [
      { key: 'a1', label: 'Find one', group: 'A' },
      { key: 'b1', label: 'Find two', group: 'B', data: { command: 2 } },
      { key: 'a2', label: 'Find three', group: 'A' },
      { key: 'exact', label: 'Find' },
      { key: 'miss', label: 'Settings' }
    ]
    const defaultQuery = '  FÍND  '
    const filterItem = vi.fn(() => true)
    const onSelect = vi.fn()
    const props = { open: true, defaultQuery, items: commands, limit: 3, closeOnSelect: false }
    const { rerender } = render(
      <Spotlight {...props} recentIds={['a2']} filterItem={filterItem} onSelect={onSelect} />
    )
    const input = screen.getByRole('combobox')
    const optionLabels = () => screen.getAllByRole('option').map((option) => option.textContent)

    expect(optionLabels()).toEqual(['Find', 'Find one', 'Find two'])
    expect(filterItem.mock.calls).toEqual(commands.map((item) => [defaultQuery, item]))
    fireEvent.keyDown(input, { key: 'End' })
    const activeId = screen.getByRole('option', { name: 'Find two', selected: true }).id
    expect(input).toHaveAttribute('aria-activedescendant', activeId)

    filterItem.mockClear()
    rerender(
      <Spotlight {...props} recentIds={['a2', 'a1']} filterItem={filterItem} onSelect={onSelect} />
    )
    expect(optionLabels()).toEqual(['Find', 'Find one', 'Find two'])
    expect(input).toHaveAttribute('aria-activedescendant', activeId)
    expect(filterItem).not.toHaveBeenCalled()
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(commands[1])

    fireEvent.change(input, { target: { value: '  ' } })
    expect(optionLabels()).toEqual(['Find three', 'Find one', 'Find two'])
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Find three')
    expect(filterItem.mock.calls).toEqual([2, 0, 1, 3, 4].map((index) => ['  ', commands[index]]))
  })

  it('scrolls a replacement at the same id and skips refreshes of the active option', async () => {
    const scroll = vi.spyOn(Element.prototype, 'scrollIntoView')
    const commands: SpotlightItem[] = [
      { key: 'd1', label: 'Disabled first', group: 'A', disabled: true },
      { key: 1, label: 'Original', group: 'B' },
      { key: 'd2', label: 'Disabled second', group: 'A', disabled: true }
    ]
    const renderMenu = (items: SpotlightItem[], title: string) => (
      <ConfigProvider>
        <Spotlight open items={items} title={title} />
      </ConfigProvider>
    )

    try {
      const { rerender } = render(renderMenu(commands, 'Commands'))
      const original = await screen.findByRole('option', { name: 'Original' })
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', original.id)
      expect(scroll.mock.contexts).toContain(original)
      scroll.mockClear()

      const clonedCommands = commands.map((command) => ({ ...command }))
      const expectStable = async (items: SpotlightItem[], title: string) => {
        rerender(renderMenu(items, title))
        await screen.findByRole('dialog', { name: title })
        expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', original.id)
        expect(scroll).not.toHaveBeenCalled()
      }
      await expectStable([...commands], 'New array')
      await expectStable(clonedCommands, 'New command objects')
      await expectStable(clonedCommands, 'New title')

      rerender(
        renderMenu(
          [commands[0], { key: '1', label: 'Updated command', group: 'B' }, commands[2]],
          'Commands'
        )
      )
      const sameNode = await screen.findByRole('option', { name: 'Updated command' })
      expect(sameNode).toBe(original)
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', sameNode.id)
      expect(scroll.mock.contexts).toContain(sameNode)
      scroll.mockClear()

      rerender(
        renderMenu(
          [commands[0], { key: 'replacement', label: 'Replacement', group: 'B' }, commands[2]],
          'Commands'
        )
      )

      const replacement = await screen.findByRole('option', { name: 'Replacement' })
      expect(replacement.id).toBe(original.id)
      expect(screen.getByRole('combobox')).toHaveAttribute('aria-activedescendant', replacement.id)
      expect(scroll.mock.contexts).toContain(replacement)
    } finally {
      scroll.mockRestore()
    }
  })

  it('updates query through controlled props', async () => {
    const user = userEvent.setup()
    const onQueryChange = vi.fn()

    const Controlled = () => {
      const [query, setQuery] = useState('')
      return (
        <Spotlight
          open
          items={items}
          query={query}
          onQueryChange={(nextQuery) => {
            onQueryChange(nextQuery)
            setQuery(nextQuery)
          }}
        />
      )
    }

    render(<Controlled />)
    await user.type(document.querySelector('input')!, 'doc')

    expect(onQueryChange).toHaveBeenLastCalledWith('doc')
    expect((document.querySelector('input') as HTMLInputElement).value).toBe('doc')
  })

  it('closes on Escape and mask click', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const { rerender } = render(<Spotlight open items={items} onOpenChange={onOpenChange} />)

    await user.keyboard('{Escape}')
    expect(onOpenChange).toHaveBeenCalledTimes(1)
    expect(onOpenChange).toHaveBeenNthCalledWith(1, false)

    rerender(<Spotlight open items={items} onOpenChange={onOpenChange} />)
    await user.click(document.querySelector('[data-tiger-spotlight-root] > [aria-hidden="true"]')!)
    expect(onOpenChange).toHaveBeenCalledTimes(2)
    expect(onOpenChange).toHaveBeenNthCalledWith(2, false)
  })

  it('shows empty text when no result matches', async () => {
    const user = userEvent.setup()
    render(<Spotlight open items={items} emptyText="Nothing here" />)

    await user.type(document.querySelector('input')!, 'zzzz')

    expect(document.body).toHaveTextContent('Nothing here')
  })

  describe('Edge Cases', () => {
    it('keeps the panel open when closeOnSelect is false', async () => {
      const user = userEvent.setup()
      const onOpenChange = vi.fn()
      const onSelect = vi.fn()

      render(
        <Spotlight
          open
          items={items}
          closeOnSelect={false}
          onOpenChange={onOpenChange}
          onSelect={onSelect}
        />
      )

      await user.keyboard('{Enter}')
      expect(onSelect).toHaveBeenCalledWith(items[0])
      expect(onOpenChange).not.toHaveBeenCalledWith(false)
    })

    it('does not close from mask click when maskClosable is false', async () => {
      const user = userEvent.setup()
      const onOpenChange = vi.fn()

      render(<Spotlight open items={items} maskClosable={false} onOpenChange={onOpenChange} />)
      await user.click(document.querySelector('[aria-hidden="true"]')!)

      expect(onOpenChange).not.toHaveBeenCalled()
    })

    it('applies custom filters and result limits', () => {
      render(
        <Spotlight
          open
          items={items}
          filterItem={(_query, item) => item.group === 'Navigation'}
          limit={1}
        />
      )

      expect(document.querySelectorAll('[role="option"]')).toHaveLength(1)
      expect(document.body).toHaveTextContent('Open Dashboard')
      expect(document.body).not.toHaveTextContent('Search Docs')
    })

    it('does not select disabled items on click', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()

      render(<Spotlight open items={items} onSelect={onSelect} />)
      await user.click(document.body.querySelector('[aria-disabled="true"]')!)

      expect(onSelect).not.toHaveBeenCalled()
    })

    it('renders string icons safely', () => {
      render(<Spotlight open items={[{ key: 'icon', label: 'Icon command', icon: '★' }]} />)

      expect(document.body).toHaveTextContent('★')
      expect(document.body).toHaveTextContent('Icon command')
    })

    it('renders a registered icon name as svg and an unknown string as text', () => {
      render(
        <Spotlight
          open
          items={[
            { key: 'find', label: 'Find command', icon: 'search' },
            { key: 'star', label: 'Star command', icon: '★' }
          ]}
        />
      )

      const find = screen.getByRole('option', { name: 'Find command' })
      expect(find.querySelector('svg')).toBeTruthy()
      expect(find).not.toHaveTextContent('search')
      const star = screen.getByRole('option', { name: /Star command/ })
      expect(star.querySelector('svg')).toBeNull()
      expect(star).toHaveTextContent('★')
    })
  })

  it('has no accessibility violations', async () => {
    render(<Spotlight open items={items} hotkey={false} />)
    await expectNoA11yViolations(document.body)
  })

  it('leaves the global hotkey off by default and marks the active item selected', async () => {
    const ref = React.createRef<SpotlightHandle>()
    render(<Spotlight ref={ref} items={items} />)
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()

    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()

    const view = render(<Spotlight open items={items} hotkey />)
    const selected = document.querySelector('[role="option"][aria-selected="true"]')
    expect(selected).toBeTruthy()
    view.unmount()

    act(() => {
      ref.current?.close()
    })
    await waitFor(() => {
      expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
    })
    act(() => {
      ref.current?.open()
    })
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
  })

  it('closes from the toggle hotkey on the panel search input only', async () => {
    render(
      <>
        <input aria-label="notes" />
        <Spotlight items={items} hotkey />
      </>
    )
    const notes = screen.getByRole('textbox', { name: 'notes' })

    await fireEvent.keyDown(notes, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()

    await fireEvent.keyDown(document, { key: 'k', metaKey: true })
    const search = document.querySelector('[data-tiger-spotlight-root] input') as HTMLInputElement
    search.focus()
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()

    await fireEvent.keyDown(search, { key: 'k', metaKey: true })
    expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
  })

  it('selects an item from its shortcut while open', async () => {
    const onSelect = vi.fn()
    render(<Spotlight open items={items} onSelect={onSelect} hotkey={false} />)
    await fireEvent.keyDown(document, { key: 'd', metaKey: true })
    expect(onSelect).toHaveBeenCalledWith(items[0])
  })

  it('keeps listbox mounted when there are no matches and names the dialog from locale', async () => {
    render(
      <ConfigProvider locale={zhCN}>
        <Spotlight open query="zzzzzzz" items={items} hotkey={false} />
      </ConfigProvider>
    )
    expect(document.querySelector('[role="dialog"]')).toHaveAccessibleName('命令面板')
    expect(document.querySelector('[role="listbox"]')).toBeInTheDocument()
    expect(document.querySelector('[role="status"]')).toHaveTextContent('暂无结果')
    expect(document.body).not.toHaveTextContent('Open Dashboard')
  })

  it('hosts nested overlays on the trap root and skips disabled hover', async () => {
    const user = userEvent.setup()
    const onSelect = vi.fn()
    render(<Spotlight open items={items} onSelect={onSelect} hotkey={false} />)
    const root = document.querySelector('[data-tiger-spotlight-root]')
    expect(root?.querySelector(':scope > [data-tiger-overlay-host]')).toBeTruthy()

    const disabled = document.body.querySelector('[aria-disabled="true"]')!
    await fireEvent.mouseEnter(disabled)
    await user.keyboard('{Enter}')
    expect(onSelect).toHaveBeenCalledWith(items[0])
  })

  it('restores focus after defaultOpen Escape', async () => {
    const user = userEvent.setup()
    const App = () => {
      const [show, setShow] = useState(false)
      return (
        <>
          <button type="button" onClick={() => setShow(true)}>
            Before
          </button>
          {show ? <Spotlight defaultOpen items={items} hotkey={false} /> : null}
        </>
      )
    }
    render(<App />)
    const opener = screen.getByRole('button', { name: 'Before' })
    opener.focus()
    await user.click(opener)
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
    await user.keyboard('{Escape}')
    expect(opener).toHaveFocus()
  })
})
