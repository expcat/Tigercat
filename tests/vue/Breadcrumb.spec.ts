/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/vue'
import { Comment, Fragment, createTextVNode, h } from 'vue'
import userEvent from '@testing-library/user-event'
import * as TigercatCore from '@expcat/tigercat-core'
import { Breadcrumb, BreadcrumbItem } from '@expcat/tigercat-vue/Breadcrumb'
import { expectNoA11yViolations } from '../utils'

const twoItems = () => [
  h(BreadcrumbItem, { href: '/' }, () => 'Home'),
  h(BreadcrumbItem, { current: true }, () => 'Current')
]
const renderBc = (props: Record<string, unknown> = {}, slots = twoItems) =>
  render(Breadcrumb, { props, slots: { default: slots } })
const sep = (container: HTMLElement) => container.querySelector('[aria-hidden="true"]')

describe('Breadcrumb', () => {
  describe('Rendering', () => {
    it('renders items inside a labelled nav and ordered list', () => {
      const { container } = render(Breadcrumb, {
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '/' }, () => 'Home'),
            h(BreadcrumbItem, { href: '/products' }, () => 'Products'),
            h(BreadcrumbItem, { current: true }, () => 'Details')
          ]
        }
      })
      expect(container.querySelector('nav')).toHaveAttribute('aria-label', 'Breadcrumb')
      expect(container.querySelectorAll('ol > li:not([aria-hidden])')).toHaveLength(3)
      expect(screen.getByText('Home')).toBeInTheDocument()
      expect(screen.getByText('Details')).toBeInTheDocument()
    })

    it('renders extra content via the extra slot', () => {
      const { container } = render(Breadcrumb, {
        slots: { default: twoItems, extra: () => h('button', {}, 'Action') }
      })
      expect(screen.getByText('Action')).toBeInTheDocument()
      expect(container.querySelector('nav')?.contains(screen.getByText('Action'))).toBe(false)
    })
  })

  describe('Separator', () => {
    it.each([
      [undefined, '/'],
      ['>', '>']
    ])('renders the %s separator as "%s"', (separator, expected) => {
      const { container } = renderBc({ separator })
      expect(sep(container)).toHaveTextContent(expected)
    })

    it('lets an item separator override the parent separator', () => {
      const { container } = renderBc({ separator: '/' }, () => [
        h(BreadcrumbItem, { href: '/' }, () => 'Home'),
        h(BreadcrumbItem, { href: '/docs', separator: '|' }, () => 'Docs'),
        h(BreadcrumbItem, { current: true }, () => 'Details')
      ])
      const separators = Array.from(container.querySelectorAll('li[aria-hidden="true"] > span'))
      expect(separators.map((node) => node.textContent)).toEqual(['/', '|'])
    })

    it('does not render a separator after the last item', () => {
      const { container } = renderBc()
      const items = container.querySelectorAll('li')
      expect(items[items.length - 1]?.querySelector('[aria-hidden="true"]')).toBeNull()
    })

    it('reacts to parent separator prop changes', async () => {
      const { container, rerender } = renderBc({ separator: '/' })
      expect(sep(container)).toHaveTextContent('/')
      await rerender({ separator: '>' })
      expect(sep(container)).toHaveTextContent('>')
    })
  })

  describe('BreadcrumbItem', () => {
    it.each([
      ['_blank', 'nofollow noopener noreferrer'],
      ['_self', 'nofollow']
    ] as const)('preserves caller rel and secures target %s', (target, rel) => {
      const { container } = render(Breadcrumb, {
        slots: {
          default: () => [
            h(
              BreadcrumbItem,
              { href: 'https://example.com', target, rel: 'nofollow', current: false },
              () => 'External'
            )
          ]
        }
      })
      const link = container.querySelector('a')
      expect(link).toHaveAttribute('href', 'https://example.com')
      expect(link).toHaveAttribute('target', target)
      expect(link).toHaveAttribute('rel', rel)
      expect(container.querySelector('li')).not.toHaveAttribute('rel')
    })

    it('renders the current item as a span with aria-current="page"', () => {
      const { container } = render(Breadcrumb, {
        slots: {
          default: () => [h(BreadcrumbItem, { href: '/current', current: true }, () => 'Current')]
        }
      })
      expect(container.querySelector('a')).toBeNull()
      expect(container.querySelector('[aria-current="page"]')).toHaveTextContent('Current')
    })

    it('renders an icon alongside the label', () => {
      render(Breadcrumb, {
        slots: {
          default: () => [h(BreadcrumbItem, { href: '/', icon: '🏠' }, () => 'Home')]
        }
      })
      expect(screen.getByText('🏠')).toBeInTheDocument()
      expect(screen.getByText('Home')).toBeInTheDocument()
    })
  })

  describe('Events', () => {
    it('renders a button and emits click once for an action item without href', async () => {
      const handleClick = vi.fn()
      const user = userEvent.setup()
      render(Breadcrumb, {
        slots: {
          default: () => [
            h(BreadcrumbItem, { current: false, onClick: handleClick }, () => 'Action'),
            h(BreadcrumbItem, {}, () => 'Current')
          ]
        }
      })
      const button = screen.getByRole('button', { name: 'Action' })
      expect(button).toHaveAttribute('type', 'button')
      await user.click(button)
      expect(handleClick).toHaveBeenCalledTimes(1)
    })

    it('emits click when a link item is clicked', async () => {
      const handleClick = vi.fn()
      const user = userEvent.setup()
      render(Breadcrumb, {
        slots: {
          default: () => [
            h(
              BreadcrumbItem,
              { href: '/home', current: false, onClick: handleClick },
              () => 'Home'
            ),
            h(BreadcrumbItem, {}, () => 'Here')
          ]
        }
      })
      await user.click(screen.getByText('Home'))
      expect(handleClick).toHaveBeenCalledTimes(1)
    })

    it('does not emit click on the current item', async () => {
      const handleClick = vi.fn()
      const user = userEvent.setup()
      render(Breadcrumb, {
        slots: {
          default: () => [
            h(BreadcrumbItem, { current: true, onClick: handleClick }, () => 'Current')
          ]
        }
      })
      await user.click(screen.getByText('Current'))
      expect(handleClick).not.toHaveBeenCalled()
    })
  })

  describe('Custom classes and styles', () => {
    it('merges the className prop with attrs class on the container', () => {
      const { container } = render(Breadcrumb, {
        props: { className: 'from-prop' },
        attrs: { class: 'from-attrs' },
        slots: { default: () => [h(BreadcrumbItem, {}, () => 'Home')] }
      })
      const nav = container.querySelector('nav')
      expect(nav).toHaveClass('from-prop')
      expect(nav).toHaveClass('from-attrs')
    })

    it('merges the className prop with attrs class on an item', () => {
      const { container } = render(BreadcrumbItem, {
        props: { className: 'from-prop' },
        attrs: { class: 'from-attrs' },
        slots: { default: () => 'Home' }
      })
      const item = container.querySelector('li')
      expect(item).toHaveClass('from-prop')
      expect(item).toHaveClass('from-attrs')
    })

    it('applies custom style to the container and items', () => {
      const { container } = render(Breadcrumb, {
        props: { style: { fontSize: '20px' } },
        slots: { default: () => [h(BreadcrumbItem, { style: { color: 'red' } }, () => 'Home')] }
      })
      expect(container.querySelector('nav')).toHaveStyle({ fontSize: '20px' })
      expect(container.querySelector('li')).toHaveStyle({ color: 'red' })
    })
  })

  describe('maxItems collapse', () => {
    const items = () => [
      h(BreadcrumbItem, { href: '/' }, () => 'Home'),
      h(BreadcrumbItem, { href: '/a' }, () => [createTextVNode('A')]),
      h(BreadcrumbItem, { href: '/b' }, () => 'B'),
      h(BreadcrumbItem, { href: '/c' }, () => 'C'),
      h(BreadcrumbItem, { current: true }, () => 'Current')
    ]
    const ellipsis = (container: HTMLElement) =>
      container.querySelector('button[aria-label="Show collapsed breadcrumb items"]')

    it('collapses middle items into an ellipsis when maxItems is set', () => {
      const { container } = render(Breadcrumb, {
        props: { maxItems: 3 },
        slots: { default: items }
      })
      expect(ellipsis(container)).toBeInTheDocument()
      expect(ellipsis(container)).toHaveAttribute('aria-expanded', 'false')
      expect(container.querySelectorAll('li:not([aria-hidden])')).toHaveLength(4)
      expect(screen.getByText('Home')).toBeInTheDocument()
      expect(screen.getByText('C')).toBeInTheDocument()
      expect(screen.queryByText('A')).not.toBeInTheDocument()
    })

    it('derives collapsed indices once per closed render and preserves menu order', async () => {
      using breadcrumbSlots = vi.spyOn(TigercatCore, 'getBreadcrumbSlots')
      using collapsedItems = vi.spyOn(TigercatCore, 'getBreadcrumbCollapsedItems')
      // The slots helper performs the other grouping internally for this input.
      const groupingCalls = () =>
        breadcrumbSlots.mock.calls.length + collapsedItems.mock.calls.length
      const user = userEvent.setup()
      const { container, rerender } = render(Breadcrumb, {
        props: { maxItems: 4 },
        slots: {
          default: () =>
            Array.from({ length: 100 }, (_, index) =>
              h(BreadcrumbItem, { key: index, href: `/item-${index}` }, () => `Item ${index}`)
            )
        }
      })

      expect(groupingCalls()).toBe(1)
      expect(ellipsis(container)).toHaveAttribute('aria-expanded', 'false')

      await user.click(ellipsis(container)!)
      const openGroupingCalls = groupingCalls()
      const menuItems = screen.getAllByRole('menuitem')
      expect(menuItems).toHaveLength(96)
      expect(menuItems[0]).toHaveTextContent('Item 1')
      expect(menuItems[95]).toHaveTextContent('Item 96')

      await user.keyboard('{Escape}')
      expect(groupingCalls() - openGroupingCalls).toBe(1)
      expect(ellipsis(container)).toHaveAttribute('aria-expanded', 'false')

      collapsedItems.mockClear()
      await rerender({ maxItems: undefined })
      expect(collapsedItems).not.toHaveBeenCalled()
      expect(ellipsis(container)).toBeNull()
    })

    it('opens collapsed items in a menu and can collapse again', async () => {
      const user = userEvent.setup()
      const { container } = render(Breadcrumb, {
        props: { maxItems: 3 },
        slots: { default: items }
      })
      await user.click(ellipsis(container)!)
      expect(screen.getByRole('menu')).toBeInTheDocument()
      expect(screen.getByText('A')).toBeInTheDocument()
      expect(screen.getByText('B')).toBeInTheDocument()
      expect(screen.getByRole('menuitem', { name: 'A' })).toHaveFocus()
      await user.click(ellipsis(container)!)
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(ellipsis(container)).toHaveAttribute('aria-expanded', 'false')
    })

    it('preserves collapsed slot names and explicit current semantics', async () => {
      const user = userEvent.setup()
      const { container } = render(Breadcrumb, {
        props: { maxItems: 2 },
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '#first' }, () => 'First'),
            h(BreadcrumbItem, { href: '#middle' }, () => h('strong', 'Organization')),
            h(BreadcrumbItem, { href: '#current', current: true }, () => 'Current'),
            h(BreadcrumbItem, { current: false }, () => 'Last')
          ]
        }
      })

      await user.click(ellipsis(container)!)
      const organization = screen.getByRole('menuitem', { name: 'Organization' })
      expect(organization.querySelector('strong')).toHaveTextContent('Organization')
      const current = screen.getByRole('menuitem', { name: 'Current' })
      expect(current).toHaveAttribute('aria-current', 'page')
      expect(current).toHaveAttribute('href', '#current')
    })

    it('keeps collapsed href fallback and omits aria-current for explicit non-current items', async () => {
      const user = userEvent.setup()
      const { container } = render(Breadcrumb, {
        props: { maxItems: 2 },
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '#first' }, () => 'First'),
            h(BreadcrumbItem, { href: '#empty' }),
            h(BreadcrumbItem, { href: '#other', current: false }, () => 'Other'),
            h(BreadcrumbItem, null, () => 'Last')
          ]
        }
      })

      await user.click(ellipsis(container)!)
      expect(screen.getByRole('menuitem', { name: '#empty' })).toHaveAttribute('href', '#empty')
      expect(screen.getByRole('menuitem', { name: 'Other' })).not.toHaveAttribute('aria-current')
    })

    it('falls back to collapsed hrefs for comment and empty fragment slots', async () => {
      const user = userEvent.setup()
      const { container } = render(Breadcrumb, {
        props: { maxItems: 2 },
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '#first' }, () => 'First'),
            h(BreadcrumbItem, { href: '#comment' }, () => h(Comment)),
            h(BreadcrumbItem, { href: '#empty-fragment' }, () => h(Fragment, null, [])),
            h(BreadcrumbItem, null, () => 'Last')
          ]
        }
      })

      await user.click(ellipsis(container)!)
      expect(screen.getByRole('menuitem', { name: '#comment' })).toHaveTextContent('#comment')
      expect(screen.getByRole('menuitem', { name: '#empty-fragment' })).toHaveTextContent(
        '#empty-fragment'
      )
    })

    it('moves focus into the menu, navigates items and returns focus on Escape', async () => {
      const user = userEvent.setup()
      render(Breadcrumb, { props: { maxItems: 3 }, slots: { default: items } })
      const trigger = screen.getByRole('button', { name: 'Show collapsed breadcrumb items' })
      trigger.focus()
      await user.keyboard('{Enter}')
      expect(screen.getByRole('menuitem', { name: 'A' })).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(screen.getByRole('menuitem', { name: 'B' })).toHaveFocus()
      await user.keyboard('{Escape}')
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveFocus()
      await user.keyboard('{ArrowUp}')
      expect(screen.getByRole('menuitem', { name: 'B' })).toHaveFocus()
      await user.tab({ shift: true })
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(trigger).toHaveFocus()
      await user.keyboard('{ArrowDown}')
      expect(screen.getByRole('menuitem', { name: 'A' })).toHaveFocus()
      await user.tab()
      expect(screen.queryByRole('menu')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'C' })).toHaveFocus()
    })

    it('preserves collapsed item clicks and link targets before bubbling to body', async () => {
      const user = userEvent.setup()
      const stay = vi.fn((event: MouseEvent) => event.preventDefault())
      const prevented: boolean[] = []
      const observeClick = (event: MouseEvent) => {
        if (!(event.target instanceof Element) || !event.target.closest('a')) return
        prevented.push(event.defaultPrevented)
        event.preventDefault()
      }
      const { container } = render(Breadcrumb, {
        props: { maxItems: 3 },
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '/', onClick: stay }, () => 'Home'),
            h(
              BreadcrumbItem,
              { href: '/a', target: '_blank', rel: 'nofollow', onClick: stay },
              () => 'A'
            ),
            h(BreadcrumbItem, { href: '/b' }, () => 'B'),
            h(BreadcrumbItem, {}, () => 'Current')
          ]
        }
      })
      document.body.addEventListener('click', observeClick)
      try {
        await user.click(screen.getByText('Home'))
        await user.click(ellipsis(container)!)
        const item = screen.getByRole('menuitem', { name: 'A' })
        await user.click(item)
        expect(prevented).toEqual([true, true])
        expect(stay).toHaveBeenCalledTimes(2)
        expect(item).toHaveAttribute('href', '/a')
        expect(item).toHaveAttribute('target', '_blank')
        expect(item).toHaveAttribute('rel', 'nofollow noopener noreferrer')
      } finally {
        document.body.removeEventListener('click', observeClick)
      }
    })

    it('does not collapse when maxItems is >= the item count', () => {
      const { container } = render(Breadcrumb, {
        props: { maxItems: 10 },
        slots: { default: items }
      })
      expect(ellipsis(container)).toBeNull()
      expect(container.querySelectorAll('li:not([aria-hidden])')).toHaveLength(5)
    })
  })

  describe('Accessibility', () => {
    it('hides separators from screen readers', () => {
      const { container } = renderBc()
      expect(sep(container)).toBeInTheDocument()
    })

    it('has no accessibility violations', async () => {
      const { container } = render(Breadcrumb, {
        props: { extra: h('button', { type: 'button' }, 'Action'), maxItems: 3 },
        slots: {
          default: () => [
            h(BreadcrumbItem, { href: '/' }, () => 'Home'),
            h(BreadcrumbItem, { href: '/a' }, () => 'A'),
            h(BreadcrumbItem, { href: '/b' }, () => 'B'),
            h(BreadcrumbItem, {}, () => 'Here')
          ]
        }
      })
      await expectNoA11yViolations(container)
    })
  })
})
