/**
 * @vitest-environment happy-dom
 */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, waitFor, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Menu, MenuItem, MenuItemGroup, SubMenu } from '@expcat/tigercat-react/Menu'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { MenuItem as CoreMenuItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import React from 'react'
import { expectNoA11yViolations } from '../utils/a11y-helpers'

const dataItems: CoreMenuItem[] = [
  { key: 'dashboard', label: 'Dashboard' },
  {
    key: 'admin',
    label: 'Administration',
    children: [
      { key: 'users', label: 'Users' },
      { key: 'roles', label: 'Roles' }
    ]
  },
  { key: 'settings', label: 'Settings' }
]

function getItem(name: string) {
  return screen.queryByRole('menuitem', { name }) ?? screen.getByRole('button', { name })
}

function enabledTabStops(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>('[data-tiger-menuitem="true"]')).filter(
    (el) =>
      el.getAttribute('tabindex') === '0' &&
      el.getAttribute('aria-disabled') !== 'true' &&
      !(el instanceof HTMLButtonElement && el.disabled)
  )
}

describe('Menu', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Rendering', () => {
    it('renders a named nav list without putting items in a popup menu role', () => {
      const { container } = render(
        <Menu aria-label="Site">
          <MenuItem itemKey="1">Item 1</MenuItem>
          <MenuItem itemKey="2">Item 2</MenuItem>
        </Menu>
      )

      expect(screen.getByRole('navigation', { name: 'Site' })).toBeInTheDocument()
      expect(container.querySelector('[data-tiger-menu-root]')).toHaveAttribute('role', 'menu')
      expect(getItem('Item 1')).toBeInTheDocument()
    })

    it('renders data-driven items including groups, dividers, and links', () => {
      render(
        <Menu
          defaultOpenKeys={['admin']}
          items={[
            { key: 'home', label: 'Home', href: '/home' },
            { type: 'divider' },
            {
              type: 'group',
              title: 'Team',
              children: [
                {
                  key: 'admin',
                  label: 'Administration',
                  children: [{ key: 'users', label: 'Users' }]
                }
              ]
            }
          ]}
        />
      )

      expect(screen.getByRole('menuitem', { name: 'Home' })).toHaveAttribute('href', '/home')
      expect(screen.getByText('Team')).toBeInTheDocument()
      expect(getItem('Users')).toBeInTheDocument()
    })

    it('prefers items over default content, including an empty array', () => {
      const content = <MenuItem itemKey="slot">Slot item</MenuItem>
      const { rerender } = render(
        <Menu items={[{ key: 'data', label: 'Data item' }]}>{content}</Menu>
      )

      expect(getItem('Data item')).toBeInTheDocument()
      expect(screen.queryByText('Slot item')).not.toBeInTheDocument()

      rerender(<Menu items={[]}>{content}</Menu>)
      expect(screen.queryByRole('menuitem')).not.toBeInTheDocument()

      rerender(<Menu>{content}</Menu>)
      expect(getItem('Slot item')).toBeInTheDocument()
    })

    it('expands ancestors when searching a nested label without defaultOpenKeys', async () => {
      const user = userEvent.setup()
      render(<Menu items={dataItems} searchable />)

      await user.type(screen.getByRole('searchbox'), 'Roles')
      expect(getItem('Roles')).toBeVisible()
      expect(getItem('Administration')).toHaveAttribute('aria-expanded', 'true')
    })

    it('keeps a matching parent as a submenu', () => {
      render(<Menu items={dataItems} defaultSearchValue="Administration" />)

      const trigger = getItem('Administration')
      expect(trigger).toHaveAttribute('aria-expanded')
      expect(getItem('Users')).toBeInTheDocument()
      expect(getItem('Roles')).toBeInTheDocument()
    })

    it('reads search copy from the official locale object', () => {
      render(
        <ConfigProvider locale={zhCN}>
          <Menu items={dataItems} searchable />
        </ConfigProvider>
      )

      expect(screen.getByRole('searchbox', { name: '搜索' })).toBeInTheDocument()
    })

    it('places the search field outside the menu list', () => {
      const { container } = render(<Menu items={dataItems} searchable aria-label="Site" />)
      const list = container.querySelector('[data-tiger-menu-root]')
      expect(list?.querySelector('input[type="search"]')).toBeNull()
      expect(screen.getByRole('searchbox')).toBeInTheDocument()
    })

    it('hides search when collapsed even if searchable is true', () => {
      render(<Menu items={dataItems} searchable collapsed aria-label="Site" />)
      expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    })

    it('keeps collapsed text-only glyphs inside a fixed rail', () => {
      const { container } = render(
        <Menu
          aria-label="Site"
          collapsed
          items={[
            { key: 'dashboard', label: '仪表盘' },
            {
              key: 'team',
              label: '团队',
              children: [{ key: 'members', label: '成员' }]
            }
          ]}
        />
      )
      const menu = container.querySelector('[data-tiger-menu]')
      expect(menu?.className).toContain('w-[64px]')
      const glyphs = container.querySelectorAll('[data-tiger-menu-collapsed-glyph]')
      expect(Array.from(glyphs).map((node) => node.textContent)).toEqual(['仪', '团'])
      for (const glyph of glyphs) {
        expect(glyph.className).not.toContain('flex-1')
      }
      const title = container.querySelector('[data-tiger-submenu-title]')
      expect(title?.className).toContain('justify-center')
      expect(title?.className).not.toContain('justify-between')
      expect(container.querySelector('.tiger-tooltip')?.className).toContain('w-full')
    })

    it('preserves inline indentation with caller styles and owns the start padding', () => {
      render(
        <Menu mode="inline" defaultOpenKeys={['sub']}>
          <SubMenu itemKey="sub" title="Submenu">
            <MenuItem itemKey="plain" style={{ margin: '13px' }}>
              Plain
            </MenuItem>
            <MenuItem itemKey="custom" style={{ margin: '13px', paddingInlineStart: '99px' }}>
              Custom
            </MenuItem>
          </SubMenu>
        </Menu>
      )

      for (const name of ['Plain', 'Custom']) {
        expect(getItem(name)).toHaveStyle({ margin: '13px', paddingInlineStart: '24px' })
      }
    })
  })

  describe('Selection', () => {
    it('composes caller click and keydown with selection and arrow navigation', async () => {
      const order: string[] = []
      const onClick = vi.fn(() => order.push('click'))
      const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLElement>) => {
        expect(event.defaultPrevented).toBe(false)
      })
      const onSelect = vi.fn(() => order.push('select'))
      render(
        <Menu onSelect={onSelect}>
          <MenuItem itemKey="a" onClick={onClick} onKeyDown={onKeyDown}>
            Alpha
          </MenuItem>
          <MenuItem itemKey="b">Beta</MenuItem>
        </Menu>
      )

      const alpha = getItem('Alpha')
      fireEvent.click(alpha)
      expect(onClick).toHaveBeenCalledTimes(1)
      expect.soft(onSelect).toHaveBeenCalledTimes(1)
      expect.soft(order).toEqual(['click', 'select'])
      expect.soft(alpha).toHaveAttribute('data-tiger-selected', 'true')

      alpha.focus()
      fireEvent.keyDown(alpha, { key: 'ArrowDown' })
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      await waitFor(() => expect(getItem('Beta')).toHaveFocus())
    })

    it('honors caller preventDefault and disabled items before internal actions', () => {
      const onSelect = vi.fn()
      const onClick = vi.fn((event: React.MouseEvent<HTMLElement>) => event.preventDefault())
      const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLElement>) => event.preventDefault())
      render(
        <Menu onSelect={onSelect}>
          <MenuItem itemKey="a" onClick={onClick} onKeyDown={onKeyDown}>
            Alpha
          </MenuItem>
          <MenuItem itemKey="b" disabled>
            Beta
          </MenuItem>
        </Menu>
      )

      const alpha = getItem('Alpha')
      alpha.focus()
      fireEvent.click(alpha)
      fireEvent.keyDown(alpha, { key: 'ArrowDown' })
      fireEvent.click(getItem('Beta'))
      fireEvent.keyDown(getItem('Beta'), { key: 'b' })
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onSelect).not.toHaveBeenCalled()
      expect(alpha).toHaveFocus()
      expect(alpha).toHaveAttribute('data-tiger-selected', 'false')
    })

    it('keeps the selected item selected when it is clicked again', async () => {
      const user = userEvent.setup()
      const onSelect = vi.fn()
      render(
        <Menu defaultSelectedKeys={['1']} onSelect={onSelect}>
          <MenuItem itemKey="1">One</MenuItem>
          <MenuItem itemKey="2">Two</MenuItem>
        </Menu>
      )

      expect(getItem('One')).toHaveAttribute('data-tiger-selected', 'true')
      await user.click(getItem('One'))
      expect(onSelect).toHaveBeenCalledWith('1', { selectedKeys: ['1'] })
      expect(getItem('One')).toHaveAttribute('data-tiger-selected', 'true')
    })

    it('puts aria-current=page only on selected links', () => {
      render(
        <Menu defaultSelectedKeys={['home']}>
          <MenuItem itemKey="home" href="/home">
            Home
          </MenuItem>
          <MenuItem itemKey="tasks">Tasks</MenuItem>
        </Menu>
      )

      expect(screen.getByRole('menuitem', { name: 'Home' })).toHaveAttribute('aria-current', 'page')
      expect(getItem('Tasks')).not.toHaveAttribute('aria-current')
    })
  })

  describe('Keyboard', () => {
    it('keeps typeahead out of a closed inline submenu', () => {
      render(
        <Menu mode="inline" defaultOpenKeys={['sub']}>
          <MenuItem itemKey="a">Alpha</MenuItem>
          <SubMenu itemKey="sub" title="Submenu">
            <MenuItem itemKey="b">Beta</MenuItem>
          </SubMenu>
        </Menu>
      )

      const beta = getItem('Beta')
      fireEvent.click(getItem('Submenu'))
      expect(getItem('Submenu')).toHaveAttribute('aria-expanded', 'false')
      expect(beta.closest('[data-tiger-menu-hidden="true"]')).not.toBeNull()
      const alpha = getItem('Alpha')
      alpha.focus()
      fireEvent.keyDown(alpha, { key: 'b' })
      expect(alpha).toHaveFocus()
    })

    it('moves the roving tab stop with a typeahead match', () => {
      render(
        <Menu>
          <MenuItem itemKey="a">Alpha</MenuItem>
          <MenuItem itemKey="b">Beta</MenuItem>
        </Menu>
      )

      const alpha = getItem('Alpha')
      const beta = getItem('Beta')
      for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
        alpha.focus()
        expect(fireEvent.keyDown(alpha, { key: 'b', ...modifiers })).toBe(true)
        expect(alpha).toHaveFocus()
      }
      expect(fireEvent.keyDown(alpha, { key: 'B', shiftKey: true })).toBe(false)
      expect(beta).toHaveFocus()
      alpha.focus()
      fireEvent.keyDown(alpha, { key: 'b' })
      expect(beta).toHaveFocus()
      expect([alpha, beta].map((item) => item.getAttribute('tabindex'))).toEqual(['-1', '0'])
    })

    it('uses the current disabled state when a menu item changes', () => {
      const onKeyDown = vi.fn()
      const menu = (disabled: boolean) => (
        <Menu>
          <MenuItem itemKey="a">Alpha</MenuItem>
          <MenuItem itemKey="b" disabled={disabled} onKeyDown={onKeyDown}>
            Beta
          </MenuItem>
          <MenuItem itemKey="c">Charlie</MenuItem>
        </Menu>
      )
      const { rerender } = render(menu(false))
      const beta = getItem('Beta')
      beta.focus()

      rerender(menu(true))
      expect(beta).toBeDisabled()
      expect(fireEvent.keyDown(beta, { key: 'c' })).toBe(true)
      expect(getItem('Charlie')).not.toHaveFocus()
      expect(onKeyDown).toHaveBeenCalledTimes(1)

      rerender(menu(false))
      beta.focus()
      expect(fireEvent.keyDown(beta, { key: 'c' })).toBe(false)
      expect(getItem('Charlie')).toHaveFocus()
    })

    it('keeps one tab stop on a vertical menu and moves it to a quoted key with arrows', async () => {
      const user = userEvent.setup()
      render(
        <Menu>
          <MenuItem itemKey="1">Item 1</MenuItem>
          <MenuItem itemKey={'team"blue'}>Item 2</MenuItem>
        </Menu>
      )

      const item1 = getItem('Item 1')
      const item2 = getItem('Item 2')
      const root = item1.closest('[role="menu"]')
      expect(root).toBeTruthy()
      expect(item1).toHaveAttribute('tabindex', '0')
      expect(item2).toHaveAttribute('tabindex', '-1')
      item1.focus()
      await user.keyboard('{ArrowDown}')
      expect(item2).toHaveFocus()
      expect(item2).toHaveAttribute('tabindex', '0')
      expect(item1).toHaveAttribute('tabindex', '-1')
    })

    it('uses RTL arrows on a horizontal menubar', async () => {
      const user = userEvent.setup()
      render(
        <ConfigProvider dir="rtl">
          <Menu mode="horizontal">
            <MenuItem itemKey="1">Item 1</MenuItem>
            <MenuItem itemKey="2">Item 2</MenuItem>
          </Menu>
        </ConfigProvider>
      )

      const item1 = screen.getByRole('menuitem', { name: 'Item 1' })
      const item2 = screen.getByRole('menuitem', { name: 'Item 2' })
      item1.focus()
      await user.keyboard('{ArrowLeft}')
      expect(item2).toHaveFocus()
    })

    it('enters an already open inline submenu with ArrowRight', async () => {
      const user = userEvent.setup()
      render(
        <Menu defaultOpenKeys={['sub1']}>
          <SubMenu itemKey="sub1" title="Submenu">
            <MenuItem itemKey="1">Sub Item 1</MenuItem>
          </SubMenu>
        </Menu>
      )

      getItem('Submenu').focus()
      await user.keyboard('{ArrowRight}')
      expect(getItem('Sub Item 1')).toHaveFocus()
    })

    it('keeps one enabled tab stop when items are only a group or the first item is disabled', () => {
      const grouped = render(
        <Menu
          items={[
            {
              type: 'group',
              title: 'Group',
              children: [
                { key: 'a', label: 'Alpha' },
                { key: 'b', label: 'Beta' }
              ]
            }
          ]}
        />
      )
      expect(enabledTabStops(grouped.container)).toHaveLength(1)
      grouped.unmount()

      const disabledFirst = render(
        <Menu
          items={[
            { key: 'a', label: 'Alpha', disabled: true },
            { key: 'b', label: 'Beta' }
          ]}
        />
      )
      expect(enabledTabStops(disabledFirst.container)).toHaveLength(1)
      expect(screen.getByRole('menuitem', { name: 'Beta' })).toHaveAttribute('tabindex', '0')
    })
  })

  describe('SubMenu', () => {
    it('toggles from click and shares openKeys for popup mode', async () => {
      const user = userEvent.setup()
      render(
        <Menu mode="horizontal" openMultiple={false}>
          <SubMenu itemKey="a" title="First">
            <MenuItem itemKey="1">One</MenuItem>
          </SubMenu>
          <SubMenu itemKey={'team"blue'} title="Second">
            <MenuItem itemKey="2">Two</MenuItem>
          </SubMenu>
        </Menu>
      )

      const first = screen.getByRole('menuitem', { name: 'First' })
      const second = screen.getByRole('menuitem', { name: 'Second' })
      fireEvent.pointerOver(first, { pointerType: 'touch' })
      fireEvent.mouseOver(first)
      expect(first).toHaveAttribute('aria-expanded', 'false')
      fireEvent.click(first)
      expect(first).toHaveAttribute('aria-expanded', 'true')
      fireEvent.click(first)
      expect(first).toHaveAttribute('aria-expanded', 'false')
      fireEvent.pointerOver(first, { pointerType: 'mouse' })
      expect(first).toHaveAttribute('aria-expanded', 'true')
      first.focus()
      await user.keyboard('{ArrowRight}')
      expect(second).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(first).toHaveAttribute('aria-expanded', 'false')
      expect(second).toHaveAttribute('aria-expanded', 'true')
    })

    it('does not open a disabled submenu on hover', async () => {
      const user = userEvent.setup()
      render(
        <Menu mode="horizontal">
          <SubMenu itemKey="sub1" title="Submenu" disabled>
            <MenuItem itemKey="1">Sub Item 1</MenuItem>
          </SubMenu>
        </Menu>
      )

      const trigger = screen.getByRole('menuitem', { name: 'Submenu' })
      await user.hover(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    })

    it('focuses the first popup child after Enter when portaled', async () => {
      const user = userEvent.setup()
      render(
        <Menu mode="horizontal">
          <SubMenu itemKey="sub1" title="Submenu">
            <MenuItem itemKey="1">Sub Item 1</MenuItem>
          </SubMenu>
        </Menu>
      )

      const trigger = screen.getByRole('menuitem', { name: 'Submenu' })
      trigger.focus()
      await user.keyboard('{Enter}')
      await waitFor(() => {
        expect(screen.getByRole('menuitem', { name: 'Sub Item 1' })).toHaveFocus()
      })
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
      expect(trigger).toHaveAttribute('aria-controls')
    })

    it('ignores HTML strings as icons and skips a first letter for non-text children', () => {
      const { container } = render(
        <Menu collapsed>
          <MenuItem itemKey="xss" icon={'<img onerror="alert(1)" src="x" />'}>
            Safe
          </MenuItem>
          <MenuItem itemKey="obj">
            <span data-testid="node">Node</span>
          </MenuItem>
        </Menu>
      )

      expect(container.querySelector('img')).toBeNull()
      expect(container.innerHTML).not.toContain('onerror')
      expect(container.textContent).not.toContain('[')
    })
  })

  describe('Groups', () => {
    it('labels a group and keeps the wrapper out of the list', () => {
      render(
        <Menu>
          <MenuItemGroup title="Group Title">
            <MenuItem itemKey="1">Item 1</MenuItem>
          </MenuItemGroup>
        </Menu>
      )

      const title = screen.getByText('Group Title')
      expect(title.nextElementSibling).toHaveAttribute('aria-labelledby', title.id)
      expect(title.parentElement?.tagName).toBe('LI')
    })
  })

  describe('Accessibility', () => {
    it('passes axe on a filled tree', async () => {
      const { container } = render(
        <Menu searchable defaultSelectedKeys={['1']} defaultOpenKeys={['sub1']} aria-label="Site">
          <MenuItem itemKey="1">Item 1</MenuItem>
          <MenuItem itemKey="2" disabled>
            Item 2
          </MenuItem>
          <MenuItemGroup title="More">
            <SubMenu itemKey="sub1" title="Submenu">
              <MenuItem itemKey="3">Sub Item 1</MenuItem>
            </SubMenu>
          </MenuItemGroup>
        </Menu>
      )

      await expectNoA11yViolations(container)
    })
  })
})
