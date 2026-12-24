/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Dropdown, DropdownItem, DropdownMenu } from '@expcat/tigercat-vue/Dropdown'
import { expectNoA11yViolations } from '../utils'

function dropdownMenu(): HTMLElement | null {
  return document.querySelector('[data-tiger-dropdown-menu]')
}

describe('Dropdown', () => {
  it('renders trigger and menu content', () => {
    render(Dropdown, {
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [
            h(DropdownItem, null, () => 'Item 1'),
            h(DropdownItem, null, () => 'Item 2')
          ])
        ]
      }
    })

    expect(screen.getByText('Trigger')).toBeInTheDocument()
    expect(screen.queryByText('Item 1')).not.toBeInTheDocument()
    expect(screen.queryByText('Item 2')).not.toBeInTheDocument()
  })

  it('keeps a disabled child button disabled', () => {
    for (const disabled of [true, ''] as const) {
      const view = render(Dropdown, {
        slots: {
          default: () => [
            h('button', { disabled: disabled as boolean }, 'Unavailable'),
            h(DropdownMenu, null, () => h(DropdownItem, null, () => 'Item 1'))
          ]
        }
      })

      expect(view.getByRole('button', { name: 'Unavailable' })).toBeDisabled()
      view.unmount()
    }
  })

  it('exposes data-state on the trigger reflecting open state', async () => {
    const { container } = render(Dropdown, {
      props: { trigger: 'click' },
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    const trigger = container.querySelector('[data-state]')
    expect(trigger).toHaveAttribute('data-state', 'closed')

    await fireEvent.click(screen.getByText('Trigger'))
    expect(trigger).toHaveAttribute('data-state', 'open')
  })

  it('passes open state to the #trigger scoped slot', async () => {
    const { container } = render(Dropdown, {
      props: { trigger: 'click' },
      slots: {
        trigger: (p: { open: boolean }) => h('button', null, `open:${p.open}`),
        default: () => [h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])]
      }
    })

    expect(screen.getByText('open:false')).toBeInTheDocument()
    await fireEvent.click(container.querySelector('[data-state]') as HTMLElement)
    expect(screen.getByText('open:true')).toBeInTheDocument()
  })

  it('is hidden by default (hover trigger)', () => {
    render(Dropdown, {
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    expect(document.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
  })

  it('supports offset prop', () => {
    render(Dropdown, {
      props: { placement: 'top-end', offset: 12, defaultOpen: true },
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    // Verify component renders with offset prop
    const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
    expect(wrapper).toBeInTheDocument()
  })

  it('toggles visibility in click trigger mode and closes on outside click / Escape', async () => {
    render(Dropdown, {
      props: { trigger: 'click' },
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [
            h(DropdownItem, null, () => 'Item 1'),
            h(DropdownItem, { disabled: true }, () => 'Disabled Item')
          ])
        ]
      }
    })

    const menu = () => document.querySelector('[data-tiger-dropdown-menu]')
    expect(menu()).toBeNull()

    await fireEvent.click(screen.getByText('Trigger'))
    expect(menu()).toBeTruthy()

    await fireEvent.click(screen.getByText('Item 1'))
    expect(menu()).toBeNull()

    await fireEvent.click(screen.getByText('Trigger'))
    expect(menu()).toBeTruthy()
    await fireEvent.click(screen.getByText('Disabled Item'))
    expect(menu()).toBeTruthy()

    await new Promise((r) => setTimeout(r, 10))
    await fireEvent.click(document.body)
    expect(menu()).toBeNull()

    await fireEvent.click(screen.getByText('Trigger'))
    expect(menu()).toBeTruthy()
    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(menu()).toBeNull()
  })

  it('renders chevron indicator by default on a self-rendered button', () => {
    const { container } = render(Dropdown, {
      slots: {
        default: () => [
          'Trigger',
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).toBeInTheDocument()
    expect(chevron?.tagName.toLowerCase()).toBe('svg')
  })

  it('hides chevron when showArrow is false', () => {
    const { container } = render(Dropdown, {
      props: { showArrow: false },
      slots: {
        default: () => [
          h('button', null, 'Trigger'),
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).not.toBeInTheDocument()
  })

  it('rotates chevron when dropdown is open', async () => {
    const { container } = render(Dropdown, {
      props: { trigger: 'click' },
      slots: {
        default: () => [
          'Trigger',
          h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
        ]
      }
    })

    const chevron = container.querySelector('.tiger-dropdown-chevron')
    expect(chevron).not.toHaveClass('rotate-180')

    await fireEvent.click(screen.getByText('Trigger'))
    expect(chevron).toHaveClass('rotate-180')
  })

  describe('a11y', () => {
    it('trigger has aria-haspopup and aria-expanded', () => {
      render(Dropdown, {
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(document.querySelectorAll('[aria-haspopup]')).toHaveLength(1)
    })

    it('trigger has aria-controls pointing to menu id when open', async () => {
      render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const trigger = screen.getByRole('button', { name: 'Trigger' })
      expect(trigger).not.toHaveAttribute('aria-controls')

      await fireEvent.click(screen.getByText('Trigger'))
      const controlsId = trigger.getAttribute('aria-controls')
      expect(controlsId).toBeTruthy()

      const menu = document.querySelector(`[id="${controlsId}"]`)
      expect(menu).toBeInTheDocument()
      expect(menu).toHaveAttribute('role', 'menu')
    })

    it('menu items have role="menuitem" and tabindex="-1"', async () => {
      render(Dropdown, {
        props: { trigger: 'click', defaultOpen: true },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [
              h(DropdownItem, null, () => 'Item 1'),
              h(DropdownItem, null, () => 'Item 2')
            ])
          ]
        }
      })

      const items = screen.getAllByRole('menuitem')
      expect(items).toHaveLength(2)
      items.forEach((item) => {
        expect(item).toHaveAttribute('tabindex', '-1')
      })
    })

    it('should have no accessibility violations when open', async () => {
      render(Dropdown, {
        props: { trigger: 'click', defaultOpen: true },
        slots: {
          default: () => [
            'Trigger',
            h(DropdownMenu, null, () => [
              h(DropdownItem, null, () => 'Item 1'),
              h(DropdownItem, { disabled: true }, () => 'Item 2')
            ])
          ]
        }
      })
      await expectNoA11yViolations(screen.getByRole('menu'))
    })
  })

  describe('disabled', () => {
    it('does not open when disabled', async () => {
      render(Dropdown, {
        props: { trigger: 'click', disabled: true },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(dropdownMenu()).toBeNull()
    })
  })

  it('opens a hover menu on focus and stays closed after Escape restores focus', async () => {
    render(Dropdown, {
      props: { trigger: 'hover', portal: false, items: [{ key: 'a', label: 'Action' }] },
      slots: { default: () => h('button', null, 'Trigger') }
    })

    const trigger = screen.getByRole('button', { name: 'Trigger' })
    trigger.focus()
    await nextTick()
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(trigger).toHaveFocus()
    await fireEvent.click(trigger)
    expect(screen.getByRole('menu')).toBeInTheDocument()

    await fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    const action = screen.getByRole('menuitem', { name: 'Action' })
    await waitFor(() => expect(action).toHaveFocus())
    await fireEvent.keyDown(action, { key: 'Escape' })
    expect(trigger).toHaveFocus()
    expect(screen.queryByRole('menu')).not.toBeInTheDocument()
  })

  describe('className', () => {
    it('merges custom className', () => {
      const { container } = render(Dropdown, {
        props: { className: 'my-dropdown' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const root = container.querySelector('.tiger-dropdown-container')
      expect(root?.className).toContain('my-dropdown')
    })
  })

  describe('dynamic class', () => {
    it('updates Dropdown class from attr-before to attr-after', async () => {
      const rootClass = ref('attr-before')
      const { container } = render(
        defineComponent({
          setup() {
            return () =>
              h(
                Dropdown,
                { class: rootClass.value },
                {
                  default: () => [
                    h('button', null, 'Trigger'),
                    h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
                  ]
                }
              )
          }
        })
      )

      const root = container.querySelector('.tiger-dropdown-container')
      expect(root?.className).toContain('attr-before')
      rootClass.value = 'attr-after'
      await nextTick()
      expect(root?.className).toContain('attr-after')
      expect(root?.className).not.toContain('attr-before')
    })

    it('updates DropdownItem class from attr-before to attr-after', async () => {
      const itemClass = ref('attr-before')
      render(
        defineComponent({
          setup() {
            return () =>
              h(
                Dropdown,
                { defaultOpen: true },
                {
                  default: () => [
                    h('button', null, 'Trigger'),
                    h(DropdownMenu, null, () => [
                      h(DropdownItem, { class: itemClass.value }, () => 'Item 1')
                    ])
                  ]
                }
              )
          }
        })
      )

      const item = screen.getByRole('menuitem', { name: 'Item 1' })
      expect(item.className).toContain('attr-before')
      itemClass.value = 'attr-after'
      await nextTick()
      expect(item.className).toContain('attr-after')
      expect(item.className).not.toContain('attr-before')
    })

    it('updates DropdownMenu class from attr-before to attr-after', async () => {
      const menuClass = ref('attr-before')
      render(
        defineComponent({
          setup() {
            return () =>
              h(
                Dropdown,
                { defaultOpen: true },
                {
                  default: () => [
                    h('button', null, 'Trigger'),
                    h(DropdownMenu, { class: menuClass.value }, () => [
                      h(DropdownItem, null, () => 'Item 1')
                    ])
                  ]
                }
              )
          }
        })
      )

      const menu = screen.getByRole('menu')
      expect(menu.className).toContain('attr-before')
      menuClass.value = 'attr-after'
      await nextTick()
      expect(menu.className).toContain('attr-after')
      expect(menu.className).not.toContain('attr-before')
    })
  })

  describe('defaultOpen', () => {
    it('renders open when defaultOpen is true', () => {
      render(Dropdown, {
        props: { defaultOpen: true },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(wrapper).not.toHaveAttribute('hidden')
    })
  })
  describe('portal', () => {
    it('renders the menu into document.body by default', () => {
      const { container } = render(Dropdown, {
        props: { defaultOpen: true },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
      expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(document.body)
      expect(container.querySelector('[data-tiger-dropdown-menu]')).toBeNull()
    })

    it('renders the menu into the nearest overlay-host', async () => {
      const { getByTestId } = render({
        setup() {
          return () =>
            h('div', { 'data-tiger-overlay-layer': '' }, [
              h(Dropdown, { defaultOpen: true }, () => [
                h('button', null, 'Trigger'),
                h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
              ]),
              h('div', { 'data-tiger-overlay-host': '', 'data-testid': 'overlay-host' })
            ])
        }
      })

      await waitFor(() => {
        const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
        expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(
          getByTestId('overlay-host')
        )
      })
    })

    it('renders the menu into the ConfigProvider root when there is no overlay-host', async () => {
      const { getByTestId } = render({
        setup() {
          return () =>
            h('div', { 'data-tiger-config-root': '', 'data-testid': 'config-root' }, [
              h(Dropdown, { defaultOpen: true }, () => [
                h('button', null, 'Trigger'),
                h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
              ])
            ])
        }
      })

      await waitFor(() => {
        const wrapper = document.querySelector('[data-tiger-dropdown-menu]')
        expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(
          getByTestId('config-root')
        )
      })
    })

    it('renders the menu in place when portal is false', () => {
      const { container } = render(Dropdown, {
        props: { defaultOpen: true, portal: false },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const wrapper = container.querySelector(
        '.tiger-dropdown-container [data-tiger-dropdown-menu]'
      )
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).not.toHaveAttribute('hidden')
    })

    it('lets End reach the root keydown listener after moving focus in place', async () => {
      const onKeydown = vi.fn(() => document.activeElement)
      render(Dropdown, {
        props: {
          defaultOpen: true,
          portal: false,
          items: [
            { key: 'first', label: 'First' },
            { key: 'last', label: 'Last' }
          ]
        },
        attrs: { onKeydown },
        slots: { default: () => 'Trigger' }
      })

      const first = screen.getByRole('menuitem', { name: 'First' })
      const last = screen.getByRole('menuitem', { name: 'Last' })
      first.focus()
      await fireEvent.keyDown(first, { key: 'End' })

      expect(last).toHaveFocus()
      expect(onKeydown).toHaveBeenCalledExactlyOnceWith(
        expect.objectContaining({ key: 'End', defaultPrevented: true })
      )
      expect(onKeydown).toHaveReturnedWith(last)
    })
  })

  describe('Edge Cases', () => {
    it.each(['radio', 'checkbox'] as const)(
      'keeps declarative %s click and Space check semantics consistent',
      async (itemType) => {
        const checked = ref(true)
        const onCheck = vi.fn((value: boolean) => {
          checked.value = value
        })
        render(Dropdown, {
          props: { defaultOpen: true, portal: false },
          slots: {
            default: () => [
              'Trigger',
              h(DropdownMenu, null, () =>
                h(DropdownItem, { itemType, checked: checked.value, onCheck }, () => 'Choice')
              )
            ]
          }
        })

        const item = screen.getByRole(itemType === 'radio' ? 'menuitemradio' : 'menuitemcheckbox', {
          name: 'Choice'
        })
        expect(item).toHaveAttribute('aria-checked', 'true')

        await fireEvent.click(item)
        const checkedAfterClick = itemType === 'radio'
        expect(onCheck.mock.calls).toEqual([[checkedAfterClick]])
        expect(item).toHaveAttribute('aria-checked', String(checkedAfterClick))

        await fireEvent.keyDown(item, { key: ' ' })
        expect(onCheck.mock.calls).toEqual([[checkedAfterClick], [true]])
        expect(item).toHaveAttribute('aria-checked', 'true')
      }
    )

    it('honors closeOnClick false for schema actions without closing checkbox or radio items', async () => {
      const { emitted } = render(Dropdown, {
        props: {
          defaultOpen: true,
          portal: false,
          closeOnClick: false,
          items: [
            { key: 'a', label: 'Action' },
            { key: 'c', type: 'checkbox', label: 'Check', checked: false },
            { key: 'r', type: 'radio', label: 'Radio', group: 'group', checked: false }
          ]
        },
        slots: { default: () => 'Trigger' }
      })

      await fireEvent.click(screen.getByRole('menuitem', { name: 'Action' }))
      expect(emitted().select?.[0]).toEqual([{ key: 'a', label: 'Action' }])
      expect(screen.getByRole('menu')).toBeInTheDocument()
      await fireEvent.click(screen.getByRole('menuitemcheckbox', { name: 'Check' }))
      await fireEvent.click(screen.getByRole('menuitemradio', { name: 'Radio' }))
      expect(emitted().check).toEqual([
        [{ key: 'c', checked: true }],
        [{ key: 'r', checked: true, group: 'group' }]
      ])
      expect(screen.getByRole('menu')).toBeInTheDocument()
      expect(emitted()['open-change']).toBeUndefined()
    })

    it('opens a schema submenu with ArrowRight and keeps it inside the menu when portal is false (T04)', async () => {
      render(Dropdown, {
        props: {
          defaultOpen: true,
          portal: false,
          items: [
            { key: 'share', label: 'Share' },
            {
              key: 'more',
              label: 'More',
              children: [{ key: 'mail', label: 'Mail' }]
            }
          ]
        },
        slots: { default: () => 'Trigger' }
      })

      const more = screen.getByRole('menuitem', { name: 'More' })
      expect(more).toHaveAttribute('aria-expanded', 'false')
      more.focus()
      await fireEvent.keyDown(more, { key: 'ArrowRight' })
      expect(more).toHaveAttribute('aria-expanded', 'true')
      const mail = screen.getByRole('menuitem', { name: 'Mail' })
      const rootMenu = screen.getAllByRole('menu')[0]
      expect(rootMenu.contains(mail)).toBe(true)
    })

    it('keeps schema submenu keyboard navigation in its own layer', async () => {
      render(Dropdown, {
        props: {
          defaultOpen: true,
          portal: false,
          items: [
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
          ]
        },
        slots: { default: () => 'Trigger' }
      })

      screen.getByRole('button', { name: 'Trigger' }).getBoundingClientRect = () =>
        new DOMRect(20, 20, 240, 32)
      const more = screen.getByRole('menuitem', { name: 'More' })
      more.getBoundingClientRect = () => new DOMRect(20, 52, 240, 32)
      more.focus()
      await fireEvent.keyDown(more, { key: 'ArrowRight' })
      const mail = screen.getByRole('menuitem', { name: 'Mail' })
      const link = screen.getByRole('menuitem', { name: 'Link' })
      await waitFor(() => expect(mail).toHaveFocus())

      await fireEvent.keyDown(mail, { key: 'f' })
      expect(mail).toHaveFocus()
      const first = screen.getByRole('menuitem', { name: 'First' })
      first.focus()
      await fireEvent.keyDown(first, { key: 'l' })
      expect(screen.getByRole('menuitem', { name: 'Last' })).toHaveFocus()
      mail.focus()

      await fireEvent.keyDown(mail, { key: 'ArrowDown' })
      expect(link).toHaveFocus()
      await fireEvent.keyDown(link, { key: 'ArrowUp' })
      expect(mail).toHaveFocus()

      await fireEvent.keyDown(mail, { key: 'ArrowLeft' })
      expect(more).toHaveAttribute('aria-expanded', 'false')
      expect(more).toHaveFocus()
      expect(screen.queryByRole('menuitem', { name: 'Mail' })).not.toBeInTheDocument()
      expect(screen.getByRole('menuitem', { name: 'First' })).toBeInTheDocument()

      await fireEvent.keyDown(more, { key: 'ArrowRight' })
      const reopenedMail = screen.getByRole('menuitem', { name: 'Mail' })
      await waitFor(() => expect(reopenedMail).toHaveFocus())
      await fireEvent.keyDown(reopenedMail, { key: 'Escape' })
      expect(more).toHaveAttribute('aria-expanded', 'false')
      expect(more).toHaveFocus()
      expect(screen.getByRole('menuitem', { name: 'First' })).toBeInTheDocument()
    })

    it('keeps disabled schema submenus disabled and closed', async () => {
      render(Dropdown, {
        props: {
          defaultOpen: true,
          portal: false,
          items: [
            {
              key: 'more',
              label: 'More',
              disabled: true,
              children: [{ key: 'n', label: 'Nested' }]
            }
          ]
        },
        slots: { default: () => 'Trigger' }
      })

      const more = screen.getByRole('menuitem', { name: 'More' })
      expect(more).toBeDisabled()
      await fireEvent.click(more)
      expect(screen.queryByText('Nested')).not.toBeInTheDocument()
      expect(more).toHaveAttribute('aria-expanded', 'false')
    })

    it.each([
      ['below', 324],
      ['above', 96]
    ] as const)(
      'keeps a third-level submenu visible and focused when its trigger is clipped %s the root menu',
      async (_side, moreTop) => {
        const rootRect = new DOMRect(120, 140, 180, 166)
        const innerRect = new DOMRect(129, 157, 180, 198)
        const subRect = new DOMRect(138, 195, 153, 110)
        const moreRect = new DOMRect(130, moreTop, 59, 24)
        let rootMenu: HTMLElement | null = null
        let innerMenu: HTMLElement | null = null
        let submenuWrapper: HTMLElement | null = null
        const origGetComputedStyle = window.getComputedStyle.bind(window)
        const rectSpy = vi
          .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
          .mockImplementation(function (this: HTMLElement) {
            if (this === rootMenu) return rootRect
            if (this === innerMenu) return innerRect
            if (this === submenuWrapper) return subRect
            if (this.getAttribute('role') === 'menu') return subRect
            if (this.hasAttribute('data-positioned')) return innerRect
            if (this.tagName === 'BUTTON') {
              if (this.textContent === 'More') return moreRect
              if (this.textContent === 'Tools') return new DOMRect(121, 187, 60, 24)
              return new DOMRect(121, 157, 60, 24)
            }
            return rootRect
          })
        const styleSpy = vi
          .spyOn(window, 'getComputedStyle')
          .mockImplementation((el: Element, pseudo?: string | null) => {
            const style = origGetComputedStyle(el, pseudo)
            const overflow =
              el.getAttribute('role') === 'menu' ? 'hidden' : style.overflow || 'visible'
            return new Proxy(style, {
              get(target, prop) {
                if (prop === 'overflow' || prop === 'overflowX' || prop === 'overflowY') {
                  return overflow
                }
                const value = Reflect.get(target, prop, target)
                return typeof value === 'function' ? value.bind(target) : value
              }
            })
          })

        try {
          render(Dropdown, {
            props: {
              defaultOpen: true,
              portal: false,
              items: [
                { key: 'alpha', label: 'Alpha' },
                {
                  key: 'tools',
                  label: 'Tools',
                  children: [
                    { key: 'zebra', label: 'Zebra' },
                    { key: 'amber', label: 'Amber' },
                    { key: 'samos', label: 'Samos' },
                    { key: 'spin', label: 'Spin' },
                    { key: 'spark', label: 'Spark' },
                    {
                      key: 'more',
                      label: 'More',
                      children: [
                        { key: 'cedar', label: 'Cedar' },
                        { key: 'stone', label: 'Stone' }
                      ]
                    }
                  ]
                }
              ]
            },
            slots: { default: () => 'Trigger' }
          })

          const rootMenuElement = screen.getByRole('menu')
          rootMenu = rootMenuElement
          const tools = screen.getByRole('menuitem', { name: 'Tools' })
          tools.focus()
          await fireEvent.keyDown(tools, { key: 'ArrowRight' })
          await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Zebra' })).toHaveFocus())
          innerMenu = screen
            .getByRole('menuitem', { name: 'Zebra' })
            .closest<HTMLElement>('[role="menu"]')

          const more = screen.getByRole('menuitem', { name: 'More' })
          more.focus()
          await fireEvent.keyDown(more, { key: 'ArrowRight' })
          const cedar = screen.getByRole('menuitem', { name: 'Cedar' })
          submenuWrapper = cedar.parentElement?.parentElement as HTMLElement
          const positionedWrapper = submenuWrapper
          await waitFor(() => expect(positionedWrapper.dataset.positioned).toBe('true'))
          await waitFor(() => expect(cedar).toHaveFocus())
          await new Promise((resolve) =>
            requestAnimationFrame(() => requestAnimationFrame(resolve))
          )

          expect(submenuWrapper.dataset.positioned).toBe('true')
          expect(more.getBoundingClientRect()).toEqual(moreRect)
          expect(submenuWrapper.style.visibility).not.toBe('hidden')
          expect(getComputedStyle(submenuWrapper).visibility).not.toBe('hidden')
          expect(cedar).toHaveFocus()
        } finally {
          rectSpy.mockRestore()
          styleSpy.mockRestore()
        }
      }
    )

    it.each([
      ['item', true],
      ['item', false],
      ['checkbox', true],
      ['radio', true]
    ] as const)(
      'forwards nested schema %s events with closeOnClick %s',
      async (type, closeOnClick) => {
        const nested = { key: 'n', type, label: 'Nested', checked: false, group: 'group' }
        const { emitted } = render(Dropdown, {
          props: {
            defaultOpen: true,
            portal: false,
            closeOnClick,
            items: [{ key: 'more', label: 'More', children: [nested] }]
          },
          slots: { default: () => 'Trigger' }
        })

        await fireEvent.click(screen.getByRole('menuitem', { name: 'More' }))
        await fireEvent.click(screen.getByText('Nested'))
        expect(emitted().select).toEqual([[nested]])
        if (type === 'item' && closeOnClick) {
          expect(emitted()['open-change']).toEqual([[false]])
          expect(screen.queryByRole('menu')).not.toBeInTheDocument()
        } else {
          if (type !== 'item') {
            expect(emitted().check).toEqual([
              [{ key: 'n', checked: true, ...(type === 'radio' ? { group: 'group' } : {}) }]
            ])
          }
          expect(emitted()['open-change']).toBeUndefined()
          expect(screen.getAllByRole('menu')).toHaveLength(2)
        }
      }
    )

    it('does not close on item click when closeOnClick is false', async () => {
      render(Dropdown, {
        props: { trigger: 'click', closeOnClick: false },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Item 1'))
      expect(dropdownMenu()).toBeTruthy()
    })

    it('closes on item click after closeOnClick is toggled from false to true', async () => {
      const { rerender } = render(Dropdown, {
        props: { trigger: 'click', closeOnClick: false },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      await fireEvent.click(screen.getByText('Item 1'))
      expect(dropdownMenu()).toBeTruthy()

      await rerender({ trigger: 'click', closeOnClick: true })
      await fireEvent.click(screen.getByText('Item 1'))
      expect(dropdownMenu()).toBeNull()
    })

    it('keeps the menu open when an item sets closeOnClick false under parent default true', async () => {
      render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [
              h(DropdownItem, { closeOnClick: false }, () => 'Stay open'),
              h(DropdownItem, null, () => 'Close sibling')
            ])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Stay open'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Close sibling'))
      expect(dropdownMenu()).toBeNull()
    })

    it('closes when an item sets closeOnClick true under parent closeOnClick false', async () => {
      render(Dropdown, {
        props: { trigger: 'click', closeOnClick: false },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [
              h(DropdownItem, null, () => 'Inherit stay'),
              h(DropdownItem, { closeOnClick: true }, () => 'Force close')
            ])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Inherit stay'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Force close'))
      expect(dropdownMenu()).toBeNull()
    })

    it('does not emit or close when a disabled item sets closeOnClick false', async () => {
      const onClick = vi.fn()
      render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [
              h(
                DropdownItem,
                { disabled: true, closeOnClick: false, onClick },
                () => 'Disabled stay'
              )
            ])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(dropdownMenu()).toBeTruthy()

      await fireEvent.click(screen.getByText('Disabled stay'))
      expect(onClick).not.toHaveBeenCalled()
      expect(dropdownMenu()).toBeTruthy()
    })

    it('emits open-change event', async () => {
      const { emitted } = render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(emitted()['open-change']?.[0]).toEqual([true])

      await fireEvent.click(screen.getByText('Trigger'))
      expect(emitted()['open-change']?.[1]).toEqual([false])
    })

    it('emits update:open event', async () => {
      const { emitted } = render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      await fireEvent.click(screen.getByText('Trigger'))
      expect(emitted()['update:open']?.[0]).toEqual([true])
    })

    it('renders disabled item with aria-disabled', () => {
      render(Dropdown, {
        props: { defaultOpen: true },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, { disabled: true }, () => 'Disabled')])
          ]
        }
      })

      const item = screen.getByText('Disabled').closest('[role="menuitem"]')
      expect(item).toHaveAttribute('aria-disabled', 'true')
    })

    it('updates aria-expanded when toggling', async () => {
      render(Dropdown, {
        props: { trigger: 'click' },
        slots: {
          default: () => [
            h('button', null, 'Trigger'),
            h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Item 1')])
          ]
        }
      })

      const trigger = screen.getByText('Trigger').closest('[aria-haspopup]')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')

      await fireEvent.click(screen.getByText('Trigger'))
      expect(trigger).toHaveAttribute('aria-expanded', 'true')

      await fireEvent.click(screen.getByText('Trigger'))
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    })

    it('renders with empty DropdownMenu', () => {
      const { container } = render(Dropdown, {
        slots: {
          default: () => [h('button', null, 'Trigger'), h(DropdownMenu, null, () => [])]
        }
      })

      expect(container.querySelector('.tiger-dropdown-container')).toBeInTheDocument()
    })
  })
})
