/**
 * @vitest-environment happy-dom
 */
import { describe, expect, it, vi } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, nextTick, ref } from 'vue'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { WaterfallChart } from '../../packages/vue/src/components/WaterfallChart'
import { SankeyChart } from '../../packages/vue/src/components/SankeyChart'
import { NotificationBell } from '../../packages/vue/src/components/NotificationBell'
import { AssigneePicker } from '../../packages/vue/src/components/AssigneePicker'

describe('W9 vue data components', () => {
  it('renders waterfall bars and sankey links', () => {
    const waterfall = render(WaterfallChart, {
      props: {
        responsive: false,
        width: 320,
        height: 180,
        data: [
          { label: 'Open', value: 10, kind: 'total' },
          { label: 'Gain', value: 4, kind: 'increase' }
        ]
      }
    })
    expect(waterfall.container.querySelector('[data-waterfall-bar="increase"]')).toBeTruthy()
    waterfall.unmount()

    const sankey = render(SankeyChart, {
      props: {
        responsive: false,
        width: 320,
        height: 180,
        nodes: [
          { id: 'a', label: 'A' },
          { id: 'b', label: 'B' }
        ],
        links: [{ source: 'a', target: 'b', value: 4 }]
      }
    })
    expect(sankey.container.querySelector('[data-sankey-link]')).toBeTruthy()
  })

  it('announces the notification bell count once', () => {
    const view = render(NotificationBell, {
      props: {
        items: [
          { id: '1', title: 'One', read: false },
          { id: '2', title: 'Two', read: true }
        ]
      }
    })
    expect(view.getByRole('button').textContent).toContain('1')
    expect(view.container.querySelector('[aria-live="polite"]')?.textContent).toContain('1')
  })

  it('emits notification bell read changes once', async () => {
    const onItemReadChange = vi.fn()
    const items = [{ id: '1', title: 'One', read: false }]
    const view = render(NotificationBell, {
      props: { items, onItemReadChange }
    })

    await fireEvent.click(view.getByRole('button', { name: '1 unread' }))
    await fireEvent.click(await view.findByRole('button', { name: 'Mark as read' }))

    expect(onItemReadChange).toHaveBeenCalledTimes(1)
    expect(onItemReadChange).toHaveBeenCalledWith(items[0], true)
  })

  it('updates the notification bell live text when the unread count or locale changes', async () => {
    const view = render(NotificationBell, {
      props: {
        items: [
          { id: '1', title: 'One', read: false },
          { id: '2', title: 'Two', read: true }
        ]
      }
    })
    const live = () => view.container.querySelector('[aria-live="polite"]')?.textContent ?? ''
    expect(live()).toContain('1 unread')

    await view.rerender({
      items: [
        { id: '1', title: 'One', read: false },
        { id: '2', title: 'Two', read: false },
        { id: '3', title: 'Three', read: false }
      ]
    })
    expect(live()).toContain('3 unread')

    await view.rerender({
      items: [
        { id: '1', title: 'One', read: true },
        { id: '2', title: 'Two', read: true },
        { id: '3', title: 'Three', read: true }
      ]
    })
    expect(live()).toContain('0 unread')

    await view.rerender({
      items: [{ id: '1', title: 'One', read: false }],
      locale: zhCN
    })
    expect(live()).toContain('1 条未读')
  })

  it('focuses an enabled control inside the opened bell panel', async () => {
    const read = [{ id: '1', title: 'Read', read: true }]
    const Host = defineComponent({
      setup() {
        return () =>
          h('div', [h(NotificationBell, { items: read }), h(NotificationBell, { items: read })])
      }
    })
    const view = render(Host)
    const bells = view.getAllByRole('button', { name: /0 unread/ })
    await fireEvent.click(bells[1])
    await waitFor(() => {
      const panels = [...document.querySelectorAll('[data-tiger-notification-bell-panel]')]
      const active = document.activeElement
      const owner = panels.find((panel) => panel.contains(active))
      expect(owner).toBe(panels[panels.length - 1])
      expect(active?.textContent ?? '').not.toContain('Mark all as read')
      expect((active as HTMLButtonElement).disabled).toBe(false)
    })
    await fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(bells[1]).toHaveFocus())
  })

  it('does not move callback focus back to the bell when actions close the panel', async () => {
    const other = ref<HTMLInputElement | null>(null)
    const items = [{ id: '1', title: 'Unread item', read: false }]
    const Host = defineComponent({
      setup() {
        return () => [
          h('input', { ref: other, 'aria-label': 'Other' }),
          h(NotificationBell, {
            items,
            onItemClick: () => other.value?.focus(),
            onViewAll: () => other.value?.focus()
          })
        ]
      }
    })
    const view = render(Host)
    const otherInput = view.getByRole('textbox', { name: 'Other' })
    const trigger = view.getByRole('button', { name: '1 unread' })

    await fireEvent.click(trigger)
    await fireEvent.click(await view.findByRole('button', { name: /Unread item/ }))
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    await waitFor(() => expect(otherInput).toHaveFocus())

    await fireEvent.click(trigger)
    await fireEvent.click(await view.findByRole('button', { name: 'View all notifications' }))
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    await waitFor(() => expect(otherInput).toHaveFocus())
  })

  it('leaves mount focus outside a default-open bell and focuses later opens', async () => {
    const view = render(NotificationBell, {
      props: { items: [{ id: '1', title: 'Unread item', read: false }], defaultOpen: true }
    })
    expect(await view.findByRole('dialog')).toBeInTheDocument()
    await nextTick()
    expect(document.body).toHaveFocus()

    const trigger = view.getByRole('button', { name: '1 unread' })
    await fireEvent.keyDown(document, { key: 'Escape' })
    await waitFor(() => expect(trigger).toHaveFocus())

    await fireEvent.click(trigger)
    await waitFor(() => {
      const panel = document.querySelector<HTMLElement>('[role="dialog"]')
      if (!panel) throw new Error('Bell panel did not open')
      const candidates = [
        ...panel.querySelectorAll<HTMLElement>('button, [href], input, [tabindex]')
      ]
      const firstEnabled = candidates.find(
        (element) =>
          !element.hasAttribute('disabled') &&
          element.getAttribute('aria-disabled') !== 'true' &&
          element.tabIndex >= 0
      )
      expect(document.activeElement).toBe(firstEnabled)
    })
  })

  it('wires notification bell items, mark all, view all, and footer', async () => {
    const items = [
      { id: '1', title: 'Unread item', read: false },
      { id: '2', title: 'Read item', read: true }
    ]
    const onMarkAllRead = vi.fn()
    const onViewAll = vi.fn()
    const view = render(NotificationBell, {
      props: { items, onMarkAllRead, markAllReadText: 'Read everything', onViewAll },
      slots: {
        footer: ({ close }: { close: () => void }) =>
          h('button', { onClick: close }, 'Close footer')
      }
    })

    await fireEvent.click(view.getByRole('button', { name: '1 unread' }))
    await fireEvent.click(await view.findByRole('button', { name: 'Read everything' }))
    expect(onMarkAllRead).toHaveBeenCalledWith(undefined, [items[0]])
    expect(view.emitted('mark-all-read')).toHaveLength(1)

    await fireEvent.click(view.getByRole('button', { name: 'Unread item' }))
    expect(view.emitted('item-click')?.[0]?.[0]).toEqual(items[0])
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    await fireEvent.click(view.getByRole('button', { name: '1 unread' }))
    await fireEvent.click(await view.findByRole('button', { name: 'Read item' }))
    expect(view.emitted('item-click')?.[1]?.[0]).toEqual(items[1])
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    await fireEvent.click(view.getByRole('button', { name: '1 unread' }))
    await fireEvent.click(await view.findByRole('button', { name: 'View all notifications' }))
    expect(onViewAll).toHaveBeenCalledTimes(1)
    expect(view.emitted('view-all')).toHaveLength(1)
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())

    await fireEvent.click(view.getByRole('button', { name: '1 unread' }))
    await fireEvent.click(await view.findByRole('button', { name: 'Close footer' }))
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })

  it('supports controlled notification bell open state', async () => {
    const onUpdateOpen = vi.fn()
    const onOpenChange = vi.fn()
    const view = render(NotificationBell, {
      props: { open: false, 'onUpdate:open': onUpdateOpen, onOpenChange }
    })
    await fireEvent.click(view.getByRole('button', { name: '0 unread' }))
    expect(onUpdateOpen).toHaveBeenCalledWith(true)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    await view.rerender({ open: true, 'onUpdate:open': onUpdateOpen, onOpenChange })
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    await view.rerender({ open: false, 'onUpdate:open': onUpdateOpen, onOpenChange })
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })

  it('opens from a custom trigger by keyboard and restores focus on Escape', async () => {
    const user = userEvent.setup()
    const onUpdateOpen = vi.fn()
    const onOpenChange = vi.fn()
    const view = render(NotificationBell, {
      props: {
        items: [{ id: '1', title: 'One', read: false }],
        'onUpdate:open': onUpdateOpen,
        onOpenChange
      },
      slots: {
        trigger: ({ open, unread }: { open: boolean; unread: number }) =>
          h(
            'button',
            { 'aria-label': 'Custom alerts', 'data-tour': 'alerts' },
            `${unread}:${open ? 'Open' : 'Closed'}`
          )
      }
    })
    const trigger = view.getByRole('button', { name: 'Custom alerts' })
    expect(trigger).toHaveAttribute('data-tour', 'alerts')
    trigger.focus()
    await user.keyboard('{Enter}')
    expect(onUpdateOpen).toHaveBeenCalledWith(true)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(document.querySelector('[role="dialog"]')).toBeInTheDocument()
    expect(trigger).toHaveTextContent('1:Open')

    await user.keyboard('{Escape}')
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
    expect(onOpenChange).toHaveBeenCalledWith(false)
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
    await waitFor(() => expect(trigger).toHaveFocus())
  })

  it('filters assignees and emits selected ids', async () => {
    const selected = ref<string[]>([])
    const Host = defineComponent({
      setup() {
        return () =>
          h(AssigneePicker, {
            options: [
              { id: 'a', name: 'Ada', department: 'Ops' },
              { id: 'b', name: 'Bea', department: 'Design' }
            ],
            selectedIds: selected.value,
            'onUpdate:selectedIds': (ids: string[]) => {
              selected.value = ids
            }
          })
      }
    })
    const view = render(Host)
    expect(view.getByRole('listbox')).toBeTruthy()
    await fireEvent.click(view.getByRole('option', { name: /Ada/ }))
    expect(selected.value).toEqual(['a'])
  })

  it('keeps assignee option ids unique and the active descendant valid after options shrink', async () => {
    const all = [
      { id: 'a', name: 'Alice' },
      { id: 'b', name: 'Bob' },
      { id: 'c', name: 'Carol' }
    ]
    const options = ref(all)
    const changes: string[][] = []
    const Host = defineComponent({
      setup() {
        return () =>
          h('div', null, [
            h(AssigneePicker, {
              options: options.value,
              onChange: (ids: string[]) => {
                changes.push(ids)
              }
            }),
            h(AssigneePicker, { options: all })
          ])
      }
    })
    const view = render(Host)
    const listbox = view.getAllByRole('listbox')[0]
    const initialIds = view.getAllByRole('option').map((option) => option.id)
    expect(new Set(initialIds).size).toBe(initialIds.length)

    await fireEvent.keyDown(listbox, { key: 'End' })
    const carol = listbox.querySelectorAll('[role="option"]')[2]
    expect(listbox.getAttribute('aria-activedescendant')).toBe(carol.id)

    options.value = [all[0]]
    await waitFor(() => expect(listbox.querySelectorAll('[role="option"]')).toHaveLength(1))
    const alice = listbox.querySelector('[role="option"]')!
    expect(alice.textContent).toBe('Alice')
    expect(alice.id).toBe(initialIds[0])
    expect(listbox.getAttribute('aria-activedescendant')).toBe(alice.id)

    await fireEvent.keyDown(listbox, { key: 'Enter' })
    expect(changes).toEqual([['a']])
  })

  it('moves the active assignee from the search box without sharing its name', async () => {
    const view = render(AssigneePicker, {
      props: {
        options: [
          { id: 'ada', name: 'Ada' },
          { id: 'bea', name: 'Bea' },
          { id: 'cy', name: 'Cy' }
        ]
      }
    })
    const search = view.getByRole('searchbox')
    const listbox = view.getByRole('listbox')
    expect(search.getAttribute('aria-label')).not.toBe(listbox.getAttribute('aria-label'))
    await fireEvent.keyDown(search, { key: 'ArrowDown' })
    const bea = view.getByRole('option', { name: 'Bea' })
    expect(listbox.getAttribute('aria-activedescendant')).toBe(bea.id)
  })

  it('keeps Enter on the assignee that was clicked', async () => {
    const selected = ref<string[]>([])
    const Host = defineComponent({
      setup() {
        return () =>
          h(AssigneePicker, {
            options: [
              { id: 'ada', name: 'Ada' },
              { id: 'bea', name: 'Bea' },
              { id: 'cy', name: 'Cy' }
            ],
            selectedIds: selected.value,
            'onUpdate:selectedIds': (ids: string[]) => {
              selected.value = ids
            }
          })
      }
    })
    const view = render(Host)
    const listbox = view.getByRole('listbox')
    await fireEvent.keyDown(listbox, { key: 'ArrowDown' })
    await fireEvent.click(view.getByRole('option', { name: 'Cy' }))
    const cy = view.getByRole('option', { name: 'Cy' })
    expect(listbox.getAttribute('aria-activedescendant')).toBe(cy.id)
    await fireEvent.keyDown(listbox, { key: 'Enter' })
    expect(selected.value).not.toContain('bea')
  })

  it('uses a no-match message when assignee search misses and empty copy when the directory is empty', async () => {
    const options = [
      { id: 'ada', name: 'Ada' },
      { id: 'bea', name: 'Bea' },
      { id: 'cy', name: 'Cy' }
    ]
    const missed = render(AssigneePicker, { props: { options } })
    await fireEvent.update(missed.getByRole('searchbox'), 'zzz')
    expect(missed.queryByText('The directory is empty')).toBeNull()
    expect(missed.getByText('No results found')).toBeTruthy()
    missed.unmount()

    const empty = render(AssigneePicker, { props: { options: [] } })
    expect(empty.getByText('The directory is empty')).toBeTruthy()
    empty.unmount()

    const zhMissed = render(AssigneePicker, { props: { options, locale: zhCN } })
    await fireEvent.update(zhMissed.getByRole('searchbox'), 'zzz')
    expect(zhMissed.getByText('暂无结果')).toBeTruthy()
    zhMissed.unmount()

    const zhEmpty = render(AssigneePicker, { props: { options: [], locale: zhCN } })
    expect(zhEmpty.getByText('目录为空')).toBeTruthy()
  })

  it('keeps a selected-assignee count when the filter hides them', async () => {
    const selected = ref<string[]>([])
    const Host = defineComponent({
      setup() {
        return () =>
          h(AssigneePicker, {
            options: [
              { id: 'ada', name: 'Ada', department: 'Ops' },
              { id: 'bea', name: 'Bea', department: 'Design' },
              { id: 'cy', name: 'Cy', department: 'People' }
            ],
            selectedIds: selected.value,
            'onUpdate:selectedIds': (ids: string[]) => {
              selected.value = ids
            }
          })
      }
    })
    const view = render(Host)
    await fireEvent.click(view.getByRole('option', { name: /Cy/ }))
    await fireEvent.click(view.getByRole('option', { name: /Bea/ }))
    await fireEvent.update(view.getByRole('searchbox'), 'Design')
    expect(view.getByText('2 selected')).toBeTruthy()
    expect(view.getByRole('option', { name: /Bea/ })).toBeTruthy()
  })

  it('scrolls a long assignee list when End moves the active option', async () => {
    const options = Array.from({ length: 30 }, (_, index) => ({
      id: `p${index + 1}`,
      name: `Person ${index + 1}`
    }))
    const seen: Element[] = []
    const spy = vi.spyOn(HTMLElement.prototype, 'scrollIntoView').mockImplementation(function (
      this: HTMLElement
    ) {
      seen.push(this)
    })
    const view = render(AssigneePicker, { props: { options } })
    const listbox = view.getByRole('listbox')
    expect(listbox.className).toContain('overflow-auto')
    expect(listbox.className).toMatch(/max-h-/)
    await fireEvent.keyDown(listbox, { key: 'End' })
    const last = view.getByRole('option', { name: 'Person 30' })
    expect(listbox.getAttribute('aria-activedescendant')).toBe(last.id)
    expect(seen.at(-1)).toBe(last)
    spy.mockRestore()
  })

  it('emits open events without leaving open on the root', async () => {
    const onUpdateOpen = vi.fn()
    const onOpenChange = vi.fn()
    const view = render(NotificationBell, {
      props: {
        items: [{ id: '1', title: 'One', read: false }],
        'onUpdate:open': onUpdateOpen,
        onOpenChange
      }
    })
    await fireEvent.click(view.getByRole('button'))
    expect(onUpdateOpen).toHaveBeenCalledWith(true)
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(view.container.firstElementChild?.hasAttribute('open')).toBe(false)
  })
})
