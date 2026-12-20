/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Dropdown, DropdownItem, DropdownMenu } from '@expcat/tigercat-react/Dropdown'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import React from 'react'
import { expectNoA11yViolations } from '../utils/react'

describe('Dropdown', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('renders trigger and menu content', () => {
    render(
      <Dropdown>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
          <DropdownItem>Item 2</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    expect(screen.getByText('Trigger')).toBeInTheDocument()
    expect(screen.queryByText('Item 1')).not.toBeInTheDocument()
    fireEvent.click(screen.getByText('Trigger'))
    expect(screen.getByText('Item 1')).toBeInTheDocument()
    expect(screen.getByText('Item 2')).toBeInTheDocument()
  })

  it('consumes itemKey without rendering an unknown DOM attribute', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    render(
      <Dropdown defaultOpen portal={false}>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem itemKey="identity-7">Action</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    expect(screen.getByRole('menuitem', { name: 'Action' })).not.toHaveAttribute('itemkey')
    expect(error).not.toHaveBeenCalled()
  })

  it('exposes data-state on the trigger reflecting open state', () => {
    const { container } = render(
      <Dropdown trigger="click">
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    const trigger = container.querySelector('[data-state]')
    expect(trigger).toHaveAttribute('data-state', 'closed')

    act(() => {
      fireEvent.click(screen.getByText('Trigger'))
    })
    expect(trigger).toHaveAttribute('data-state', 'open')
  })

  it('passes open state to the renderTrigger prop', () => {
    const { container } = render(
      <Dropdown trigger="click" renderTrigger={({ open }) => <button>{`open:${open}`}</button>}>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    expect(screen.getByText('open:false')).toBeInTheDocument()
    act(() => {
      fireEvent.click(container.querySelector('[data-state]') as HTMLElement)
    })
    expect(screen.getByText('open:true')).toBeInTheDocument()
  })

  it('does not portal a hidden menu while closed and ArrowDown focuses the first item', async () => {
    const user = userEvent.setup()
    render(
      <Dropdown>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>First</DropdownItem>
          <DropdownItem>Second</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    const trigger = screen.getByRole('button', { name: 'Trigger' })
    trigger.focus()
    await user.keyboard('{ArrowDown}')
    const first = await screen.findByRole('menuitem', { name: 'First' })
    expect(first).toHaveFocus()
    await user.keyboard('{Escape}')
    expect(trigger).toHaveFocus()
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('is hidden by default (hover trigger)', () => {
    render(
      <Dropdown>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    // Floating UI uses `hidden` attribute now
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('opens a hover menu on focus and stays closed after Escape restores focus', async () => {
    render(
      <Dropdown trigger="hover" portal={false} items={[{ key: 'a', label: 'Action' }]}>
        <button>Trigger</button>
      </Dropdown>
    )

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    act(() => trigger.focus())
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(trigger).toHaveFocus()
    fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()

    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const action = screen.getByRole('menuitem', { name: 'Action' })
    await waitFor(() => expect(action).toHaveFocus())
    fireEvent.keyDown(action, { key: 'Escape' })
    expect(trigger).toHaveFocus()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  it('supports offset prop', () => {
    render(
      <Dropdown placement="top-end" offset={12}>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    // Verify component renders with offset prop
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('respects disabled prop (prevents opening)', async () => {
    const { container } = render(
      <Dropdown disabled trigger="click">
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    expect(trigger).toBeDisabled()

    await fireEvent.click(trigger)
    // Floating UI uses `hidden` attribute now
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('toggles visibility in click trigger mode and calls onOpenChange', async () => {
    const handleOpenChange = vi.fn()

    render(
      <Dropdown trigger="click" onOpenChange={handleOpenChange}>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    // Floating UI uses `hidden` attribute now
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()

    await fireEvent.click(screen.getByText('Trigger'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    expect(handleOpenChange).toHaveBeenCalledWith(true)

    await fireEvent.click(screen.getByText('Trigger'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    expect(handleOpenChange).toHaveBeenCalledWith(false)
  })

  it('closes on Escape when open', async () => {
    render(
      <Dropdown trigger="click">
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    // Floating UI uses `hidden` attribute now
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
    await fireEvent.click(screen.getByText('Trigger'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('closes on item click by default, but not when item is disabled', async () => {
    render(
      <Dropdown trigger="click">
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
          <DropdownItem disabled>Disabled Item</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    // Floating UI uses `hidden` attribute now
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')

    await fireEvent.click(screen.getByText('Trigger'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    await fireEvent.click(screen.getByText('Item 1'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()

    await fireEvent.click(screen.getByText('Trigger'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    await fireEvent.click(screen.getByText('Disabled Item'))
    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
  })

  it('renders chevron indicator by default on a self-rendered button', () => {
    const { container } = render(
      <Dropdown>
        Trigger
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).toBeInTheDocument()
    expect(chevron?.tagName.toLowerCase()).toBe('svg')
  })

  it('hides chevron when showArrow is false', () => {
    const { container } = render(
      <Dropdown showArrow={false}>
        <button>Trigger</button>
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).not.toBeInTheDocument()
  })

  it('rotates chevron when dropdown is open', async () => {
    const { container } = render(
      <Dropdown trigger="click">
        Trigger
        <DropdownMenu>
          <DropdownItem>Item 1</DropdownItem>
        </DropdownMenu>
      </Dropdown>
    )

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).not.toHaveClass('rotate-180')

    await fireEvent.click(screen.getByText('Trigger'))
    expect(chevron).toHaveClass('rotate-180')
  })

  describe('a11y', () => {
    it('trigger has aria-haspopup and aria-expanded on the focus node', () => {
      render(
        <Dropdown>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(document.querySelectorAll('[aria-haspopup]')).toHaveLength(1)
    })

    it.each(['declarative', 'items'] as const)(
      'trigger has aria-controls pointing to the %s menu id when open',
      async (mode) => {
        render(
          <Dropdown
            trigger="click"
            items={mode === 'items' ? [{ key: 'item', label: 'Item 1' }] : undefined}>
            <button>Trigger</button>
            {mode === 'declarative' ? (
              <DropdownMenu>
                <DropdownItem>Item 1</DropdownItem>
              </DropdownMenu>
            ) : null}
          </Dropdown>
        )

        const trigger = screen.getByRole('button', { name: 'Trigger' })
        expect(trigger).not.toHaveAttribute('aria-controls')

        await fireEvent.click(screen.getByText('Trigger'))
        const controlsId = trigger.getAttribute('aria-controls')
        expect(controlsId).toBeTruthy()

        const menu = document.getElementById(controlsId!)
        expect(menu).toBeInTheDocument()
        expect(menu).toHaveAttribute('role', 'menu')
        expect(document.querySelectorAll(`[id="${controlsId}"]`)).toHaveLength(1)
      }
    )

    it('menu items have role="menuitem" and tabIndex={-1}', () => {
      render(
        <Dropdown defaultOpen>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
            <DropdownItem>Item 2</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const items = screen.getAllByRole('menuitem')
      expect(items).toHaveLength(2)
      items.forEach((item) => {
        expect(item).toHaveAttribute('tabindex', '-1')
      })
    })

    it('should have no accessibility violations when open', async () => {
      render(
        <Dropdown defaultOpen>
          Trigger
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
            <DropdownItem disabled>Item 2</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )
      await act(async () => {
        await Promise.resolve()
      })
      await expectNoA11yViolations(screen.getByRole('menu'))
    })

    it('opens from a text trigger with ArrowDown', async () => {
      render(
        <Dropdown>
          Trigger
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      trigger.focus()
      await act(async () => {
        fireEvent.keyDown(trigger, { key: 'ArrowDown' })
      })
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
    })
  })

  describe('disabled', () => {
    it('does not open when disabled', async () => {
      render(
        <Dropdown trigger="click" disabled>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      await fireEvent.click(screen.getByText('Trigger'))
      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })
  })

  describe('className', () => {
    it('merges custom className', () => {
      const { container } = render(
        <Dropdown className="my-dropdown">
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const root = container.querySelector('.tiger-dropdown-container')
      expect(root?.className).toContain('my-dropdown')
    })
  })

  describe('defaultOpen', () => {
    it('renders open when defaultOpen is true', () => {
      render(
        <Dropdown defaultOpen>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    })
  })
  describe('portal', () => {
    it('renders the menu into document.body by default', () => {
      const { container } = render(
        <Dropdown defaultOpen>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(document.body)
      expect(container.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })

    it('renders the menu into the nearest overlay-host', () => {
      render(
        <div data-tiger-overlay-layer="">
          <Dropdown defaultOpen>
            <button>Trigger</button>
            <DropdownMenu>
              <DropdownItem>Item 1</DropdownItem>
            </DropdownMenu>
          </Dropdown>
          <div data-tiger-overlay-host="" data-testid="overlay-host" />
        </div>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(
        screen.getByTestId('overlay-host')
      )
    })

    it('shows menu items when opened inside ConfigProvider', async () => {
      render(
        <ConfigProvider>
          <Dropdown trigger="click">
            <button>Trigger</button>
            <DropdownMenu>
              <DropdownItem>Item 1</DropdownItem>
            </DropdownMenu>
          </Dropdown>
        </ConfigProvider>
      )

      fireEvent.click(screen.getByText('Trigger'))
      const item = await screen.findByText('Item 1')
      await waitFor(() => {
        expect(item.closest('[data-positioned]')).toHaveAttribute('data-positioned', 'true')
      })
    })

    it('renders the menu into the ConfigProvider root when there is no overlay-host', () => {
      render(
        <div data-tiger-config-root="" data-testid="config-root">
          <Dropdown defaultOpen>
            <button>Trigger</button>
            <DropdownMenu>
              <DropdownItem>Item 1</DropdownItem>
            </DropdownMenu>
          </Dropdown>
        </div>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(
        screen.getByTestId('config-root')
      )
    })

    it('renders the menu in place when portal is false', () => {
      const { container } = render(
        <Dropdown defaultOpen portal={false}>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = container.querySelector(
        '.tiger-dropdown-container > [data-tiger-overlay-layer] > [data-tiger-dropdown-menu]'
      )
      expect(wrapper).toBeInTheDocument()
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    })

    it('does not treat clicks inside the portaled menu as outside clicks', async () => {
      render(
        <Dropdown trigger="click" closeOnClick={false}>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      await fireEvent.click(screen.getByText('Trigger'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Item 1'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.keyDown(document, { key: 'Escape' })
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })
  })

  describe('Edge Cases', () => {
    it.each(['declarative', 'items'] as const)(
      'does not close on %s item click when closeOnClick is false',
      async (mode) => {
        const onOpenChange = vi.fn()
        render(
          <Dropdown
            trigger="click"
            closeOnClick={false}
            onOpenChange={onOpenChange}
            items={mode === 'items' ? [{ key: 'item', label: 'Item 1' }] : undefined}>
            <button>Trigger</button>
            {mode === 'declarative' ? (
              <DropdownMenu>
                <DropdownItem>Item 1</DropdownItem>
              </DropdownMenu>
            ) : null}
          </Dropdown>
        )

        await fireEvent.click(screen.getByText('Trigger'))
        expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

        await fireEvent.click(screen.getByText('Item 1'))
        expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
        expect(onOpenChange).not.toHaveBeenCalledWith(false)
      }
    )

    it('keeps the menu open when an item sets closeOnClick false under parent default true', async () => {
      render(
        <Dropdown trigger="click">
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem closeOnClick={false}>Stay open</DropdownItem>
            <DropdownItem>Close sibling</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      await fireEvent.click(screen.getByText('Trigger'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Stay open'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Close sibling'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })

    it('closes when an item sets closeOnClick true under parent closeOnClick false', async () => {
      render(
        <Dropdown trigger="click" closeOnClick={false}>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Inherit stay</DropdownItem>
            <DropdownItem closeOnClick={true}>Force close</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      await fireEvent.click(screen.getByText('Trigger'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Inherit stay'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Force close'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })

    it('does not emit or close when a disabled item sets closeOnClick false', async () => {
      const onClick = vi.fn()
      render(
        <Dropdown trigger="click">
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem disabled closeOnClick={false} onClick={onClick}>
              Disabled stay
            </DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      await fireEvent.click(screen.getByText('Trigger'))
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()

      await fireEvent.click(screen.getByText('Disabled stay'))
      expect(onClick).not.toHaveBeenCalled()
      expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeTruthy()
    })

    it('renders disabled item with aria-disabled', () => {
      render(
        <Dropdown defaultOpen>
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem disabled>Disabled</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const item = screen.getByText('Disabled').closest('[role="menuitem"]')
      expect(item).toHaveAttribute('aria-disabled', 'true')
    })

    it('updates aria-expanded when toggling', async () => {
      render(
        <Dropdown trigger="click">
          <button>Trigger</button>
          <DropdownMenu>
            <DropdownItem>Item 1</DropdownItem>
          </DropdownMenu>
        </Dropdown>
      )

      const trigger = screen.getByText('Trigger').closest('[aria-haspopup]')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')

      await fireEvent.click(screen.getByText('Trigger'))
      expect(trigger).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(screen.getByText('Trigger'))
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    })

    it('renders with empty DropdownMenu', () => {
      const { container } = render(
        <Dropdown>
          <button>Trigger</button>
          <DropdownMenu>{null}</DropdownMenu>
        </Dropdown>
      )

      expect(container.querySelector('.tiger-dropdown-container')).toBeInTheDocument()
    })
  })

  it('moves typeahead focus past separators in items', () => {
    render(
      <Dropdown
        open
        items={[
          { key: 'alpha', label: 'Alpha' },
          { key: 'separator', type: 'separator' },
          { key: 'zulu', label: 'Zulu' }
        ]}>
        <button type="button">Open</button>
      </Dropdown>
    )

    const alpha = screen.getByRole('menuitem', { name: 'Alpha' })
    alpha.focus()
    expect(alpha).toHaveFocus()
    fireEvent.keyDown(alpha, { key: 'z' })
    expect(screen.getByRole('menuitem', { name: 'Zulu' })).toHaveFocus()
  })

  it('keeps schema submenu keyboard navigation in its own layer', () => {
    const onKeyDown = vi.fn()
    render(
      <Dropdown
        defaultOpen
        portal={false}
        onKeyDown={onKeyDown}
        items={[
          { key: 'first', label: 'First' },
          {
            key: 'more',
            label: 'More',
            children: [
              { key: 'mail', label: 'Mail' },
              { key: 'link', label: 'Link' }
            ]
          },
          { key: 'last', label: 'Last' }
        ]}>
        <button type="button">Open</button>
      </Dropdown>
    )

    const more = screen.getByRole('menuitem', { name: 'More' })
    more.focus()
    fireEvent.keyDown(more, { key: 'ArrowRight' })
    const mail = screen.getByRole('menuitem', { name: 'Mail' })
    const link = screen.getByRole('menuitem', { name: 'Link' })
    expect(mail).toHaveFocus()

    fireEvent.keyDown(mail, { key: 'f' })
    expect(mail).toHaveFocus()
    expect(onKeyDown).toHaveBeenCalledWith(
      expect.objectContaining({ key: 'f', defaultPrevented: false })
    )
    const first = screen.getByRole('menuitem', { name: 'First' })
    first.focus()
    fireEvent.keyDown(first, { key: 'l' })
    expect(screen.getByRole('menuitem', { name: 'Last' })).toHaveFocus()
    mail.focus()

    fireEvent.keyDown(mail, { key: 'ArrowDown' })
    expect(link).toHaveFocus()
    fireEvent.keyDown(link, { key: 'ArrowUp' })
    expect(mail).toHaveFocus()

    fireEvent.keyDown(mail, { key: 'ArrowLeft' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(more).toHaveFocus()
    expect(screen.queryByRole('menuitem', { name: 'Mail' })).not.toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'First' })).toBeInTheDocument()

    fireEvent.keyDown(more, { key: 'ArrowRight' })
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Mail' }), { key: 'Escape' })
    expect(more).toHaveAttribute('aria-expanded', 'false')
    expect(more).toHaveFocus()
    expect(screen.getByRole('menuitem', { name: 'First' })).toBeInTheDocument()
  })

  it('opens an items submenu from More with ArrowRight or click', () => {
    const items = [
      {
        key: 'more',
        type: 'submenu' as const,
        label: 'More',
        children: [{ key: 'nested', label: 'Nested' }]
      }
    ]

    const keyboard = render(
      <Dropdown open items={items}>
        <button type="button">Open</button>
      </Dropdown>
    )
    const more = screen.getByRole('menuitem', { name: 'More' })
    more.focus()
    expect(more).toHaveAttribute('aria-expanded', 'false')
    fireEvent.keyDown(more, { key: 'ArrowRight' })
    expect(more).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'Nested' })).toHaveFocus()
    expect(document.querySelector('[data-tiger-popup-submenu]')).toBeTruthy()
    keyboard.unmount()

    render(
      <Dropdown open items={items}>
        <button type="button">Open</button>
      </Dropdown>
    )
    const moreClick = screen.getByRole('menuitem', { name: 'More' })
    expect(moreClick).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(moreClick)
    expect(moreClick).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('menuitem', { name: 'Nested' })).toBeTruthy()
  })
})
