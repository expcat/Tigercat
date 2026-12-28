/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor, within } from '@testing-library/vue'
import { defineComponent, h } from 'vue'
import { NotificationCenter } from '@expcat/tigercat-vue/NotificationCenter'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { NotificationItem } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils'

describe('NotificationCenter (Vue)', () => {
  it('keeps the automatic virtual list on the keyboard path', async () => {
    const items: NotificationItem[] = Array.from({ length: 45 }, (_, index) => ({
      id: index + 1,
      title: `Notification ${index + 1}`
    }))
    render(NotificationCenter, { props: { items } })

    const scroller = screen.getByRole('list', { name: 'Notifications' })
    expect(scroller).toHaveAttribute('tabindex', '0')
    expect(screen.queryByText('Notification 45')).not.toBeInTheDocument()
    scroller.focus()
    expect(scroller).toHaveFocus()
    await fireEvent.keyDown(scroller, { key: 'End' })

    expect(scroller.scrollTop).toBeGreaterThan(0)
    expect(within(scroller).getByRole('button', { name: 'Notification 45' }).tabIndex).toBe(0)
    expect(screen.getByText('Notification 45').closest('[role="listitem"]')).toHaveAttribute(
      'aria-posinset',
      '45'
    )
  })

  it('renders groups and switches tabs', async () => {
    const items: NotificationItem[] = [
      { id: 1, title: '系统通知', type: '系统', read: false },
      { id: 2, title: '评论回复', type: '评论', read: true }
    ]

    render(NotificationCenter, {
      props: { items, groupBy: (item: NotificationItem) => String(item.type ?? '') }
    })

    expect(screen.getByRole('tab', { name: /系统/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /评论/ })).toBeInTheDocument()

    await fireEvent.click(screen.getByRole('tab', { name: /评论/ }))
    const commentPanel = screen.getByRole('tabpanel', { name: /评论/ })
    expect(commentPanel).toHaveAttribute('aria-hidden', 'false')
  })

  it('filters read status', async () => {
    const items: NotificationItem[] = [
      { id: 1, title: '未读通知', type: '系统', read: false },
      { id: 2, title: '已读通知', type: '系统', read: true }
    ]

    render(NotificationCenter, { props: { items } })

    await fireEvent.click(screen.getByRole('radio', { name: 'Unread' }))
    expect(screen.getByText('未读通知')).toBeInTheDocument()
    expect(screen.queryByText('已读通知')).not.toBeInTheDocument()

    await fireEvent.click(screen.getByRole('radio', { name: 'Read' }))
    expect(screen.getByText('已读通知')).toBeInTheDocument()
    expect(screen.queryByText('未读通知')).not.toBeInTheDocument()
  })

  it('triggers mark-all-read', async () => {
    const onMarkAllRead = vi.fn()
    const items: NotificationItem[] = [{ id: 1, title: '系统通知', type: '系统', read: false }]

    render(NotificationCenter, {
      props: { items, groupBy: (item: NotificationItem) => String(item.type ?? '') },
      attrs: { onMarkAllRead }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))

    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
    expect(onMarkAllRead.mock.calls[0]?.[1]).toHaveLength(1)
  })

  it('triggers item read change', async () => {
    const onItemReadChange = vi.fn()
    const items: NotificationItem[] = [{ id: 1, title: '未读通知', type: '系统', read: false }]

    render(NotificationCenter, {
      props: { items },
      attrs: { onItemReadChange }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))

    expect(onItemReadChange).toHaveBeenCalledTimes(1)
    expect(onItemReadChange).toHaveBeenCalledWith(items[0], true)
  })

  it('does not use flat items when groups is an empty list', () => {
    const items: NotificationItem[] = [{ id: 1, title: 'FlatUnread', read: false }]
    const idle = render(NotificationCenter, { props: { items, groups: [] } })
    expect(screen.queryByText('FlatUnread')).not.toBeInTheDocument()
    expect(idle.container.querySelector('[aria-label="1 unread"]')).toBeNull()
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
    idle.unmount()

    const loading = render(NotificationCenter, {
      props: { items, groups: [], loading: true, loadingText: 'LOAD' }
    })
    expect(screen.getByText('LOAD')).toBeInTheDocument()
    expect(loading.container.querySelector('[inert]')).toBeNull()
    expect(loading.container.querySelector('.pointer-events-auto')).toBeNull()
  })

  it('announces single read and unread changes without internal read state', async () => {
    const externalItems: NotificationItem[] = [{ id: 1, title: 'One', read: false }]
    const external = render(NotificationCenter, { props: { items: externalItems } })
    const externalLive = () =>
      external.container.querySelector('[aria-live="polite"]')?.textContent ?? ''
    expect(externalLive()).toBe('')
    await fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
    expect(externalLive()).toBe('Marked 1 as read')
    external.unmount()

    const managed = render(NotificationCenter, {
      props: {
        items: [{ id: 1, title: 'One', read: false }],
        manageReadState: true
      }
    })
    const managedLive = () =>
      managed.container.querySelector('[aria-live="polite"]')?.textContent ?? ''
    await fireEvent.click(screen.getByRole('button', { name: 'Mark as read' }))
    expect(managedLive()).toBe('Marked 1 as read')
    await fireEvent.click(screen.getByRole('button', { name: 'Mark as unread' }))
    expect(managedLive()).toBe('Marked 1 as unread')
  })
  it('renders empty state with emptyText', () => {
    render(NotificationCenter, { props: { items: [], emptyText: '暂无通知' } })
    expect(screen.getByText('暂无通知')).toBeInTheDocument()
  })

  it('announces the first notification added after mount without replaying initial items', async () => {
    const initial: NotificationItem[] = [{ id: 1, title: 'Initial', read: false }]
    const { container, rerender } = render(NotificationCenter, { props: { items: initial } })
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('')

    await rerender({ items: [...initial, { id: 2, title: 'Fresh notification', read: false }] })

    await waitFor(() =>
      expect(container.querySelector('[aria-live="polite"]')?.textContent).toContain(
        'Fresh notification'
      )
    )
  })

  it('renders loading state', () => {
    render(NotificationCenter, { props: { loading: true, loadingText: '加载中...' } })
    expect(screen.getByText('加载中...')).toBeInTheDocument()
  })

  it('covers an existing list with a pointer-blocking mask while loading', () => {
    const items: NotificationItem[] = [
      { id: 1, title: '发布检查已通过', description: 'gate', type: '产品', read: false }
    ]
    render(NotificationCenter, {
      props: {
        items,
        loading: true,
        loadingText: '正在同步通知...',
        groupBy: (item: NotificationItem) => String(item.type)
      }
    })
    const mask = document.querySelector('.pointer-events-auto')
    expect(mask).not.toBeNull()
    expect(mask?.className).toContain('pointer-events-auto')
    expect(mask.className).toContain('color-mix')
    expect(mask.className).toContain('z-20')
    const title = screen.getByText('发布检查已通过')
    expect(title.closest('[inert]')).not.toBeNull()
    expect(mask.contains(title)).toBe(false)
  })

  it('renders custom title', () => {
    const items: NotificationItem[] = [{ id: 1, title: '通知', type: '系统', read: false }]

    render(NotificationCenter, { props: { items, title: '消息中心' } })
    expect(screen.getByText('消息中心')).toBeInTheDocument()
  })

  it('shows all items by default with all filter', () => {
    const items: NotificationItem[] = [
      { id: 1, title: '未读消息', type: '系统', read: false },
      { id: 2, title: '已读消息', type: '系统', read: true }
    ]

    render(NotificationCenter, { props: { items } })
    expect(screen.getByText('未读消息')).toBeInTheDocument()
    expect(screen.getByText('已读消息')).toBeInTheDocument()
  })

  it('toggles between mark-read and mark-unread', async () => {
    const onItemReadChange = vi.fn()
    const items: NotificationItem[] = [{ id: 1, title: '已读通知', type: '系统', read: true }]

    render(NotificationCenter, {
      props: { items },
      attrs: { onItemReadChange }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Mark as unread' }))
    expect(onItemReadChange).toHaveBeenCalledWith(items[0], false)
  })

  it('renders items with description', () => {
    const items: NotificationItem[] = [
      { id: 1, title: '系统通知', description: '系统维护通知', type: '系统', read: false }
    ]

    render(NotificationCenter, { props: { items } })
    expect(screen.getByText('系统维护通知')).toBeInTheDocument()
  })

  it('renders with custom filter labels', () => {
    const items: NotificationItem[] = [{ id: 1, title: '通知', type: '系统', read: false }]

    render(NotificationCenter, {
      props: { items, allLabel: 'All', unreadLabel: 'Unread', readLabel: 'Read' }
    })

    expect(screen.getByRole('radio', { name: 'All' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Unread' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Read' })).toBeInTheDocument()
  })

  it('keeps items-only as a flat list without tabs', () => {
    const items: NotificationItem[] = [
      { id: 1, title: '系统通知', type: '系统', read: false },
      { id: 2, title: '评论通知', type: '评论', read: false }
    ]

    render(NotificationCenter, { props: { items } })
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument()
    expect(screen.getByText('系统通知')).toBeInTheDocument()
    expect(screen.getByText('评论通知')).toBeInTheDocument()
  })

  it('renders multiple notification types as tabs', () => {
    const items: NotificationItem[] = [
      { id: 1, title: '系统通知', type: '系统', read: false },
      { id: 2, title: '评论通知', type: '评论', read: false },
      { id: 3, title: '点赞通知', type: '点赞', read: true }
    ]

    render(NotificationCenter, {
      props: { items, groupBy: (item: NotificationItem) => String(item.type ?? '') }
    })
    expect(screen.getByRole('tab', { name: /系统/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /评论/ })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: /点赞/ })).toBeInTheDocument()
  })

  it('renders with no items and no emptyText', () => {
    const { container } = render(NotificationCenter, { props: { items: [] } })
    expect(container.querySelector('[data-tiger-notification-center="true"]')).toBeInTheDocument()
  })

  describe('locale', () => {
    it('uses ConfigProvider zh-CN for title, mark-all, and empty copy', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () =>
              h(NotificationCenter, {
                items: [{ id: 1, title: '系统通知', type: '系统', read: false }]
              })
            )
        }
      })
      render(Wrapper)
      expect(screen.getByText('通知中心')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '全部标记已读' })).toBeInTheDocument()
    })

    it('uses ConfigProvider zh-CN empty text when emptyText is omitted', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(ConfigProvider, { locale: zhCN }, () => h(NotificationCenter, { items: [] }))
        }
      })
      render(Wrapper)
      expect(screen.getByText('暂无通知')).toBeInTheDocument()
    })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(NotificationCenter)
      await expectNoA11yViolationsIsolated(container)
    })
  })

  it('marks only the active group when marking all as read', async () => {
    const onMarkAllRead = vi.fn()
    render(NotificationCenter, {
      props: {
        groups: [
          { key: 'alpha', title: 'Alpha', items: [{ id: 'a1', title: 'A1', read: false }] },
          { key: 'beta', title: 'Beta', items: [{ id: 'b1', title: 'B1', read: false }] }
        ]
      },
      attrs: { onMarkAllRead }
    })
    await fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
    expect(onMarkAllRead.mock.calls[0]?.[0]).toBe('alpha')
    expect(onMarkAllRead.mock.calls[0]?.[1].map((item) => item.title)).toEqual(['A1'])
  })

  it('disables mark-all when only other groups have unread items', async () => {
    const onMarkAllRead = vi.fn()
    const { container } = render(NotificationCenter, {
      props: {
        groups: [
          { key: 'alpha', title: 'Alpha', items: [{ id: 'a1', title: 'A1', read: true }] },
          { key: 'beta', title: 'Beta', items: [{ id: 'b1', title: 'B1', read: false }] }
        ]
      },
      attrs: { onMarkAllRead }
    })
    const button = screen.getByRole('button', { name: 'Mark all as read' })
    expect(button).toBeDisabled()

    await fireEvent.click(button)

    expect(onMarkAllRead).not.toHaveBeenCalled()
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('')
  })

  it('reconciles bulk read overrides without rescanning items per override', async () => {
    let idReads = 0
    const tracked = (id: number, read: boolean): NotificationItem => ({
      get id() {
        idReads += 1
        return id
      },
      title: `Notice ${id}`,
      read
    })
    const initial = Array.from({ length: 500 }, (_, id) => tracked(id, false))
    const refreshed = Array.from({ length: 500 }, (_, id) => tracked(id, true))
    const onMarkAllRead = vi.fn()
    const onItemReadChange = vi.fn()
    const { container, rerender } = render(NotificationCenter, {
      props: {
        items: initial,
        manageReadState: true,
        onMarkAllRead,
        onItemReadChange
      }
    })

    await fireEvent.click(screen.getByRole('button', { name: 'Mark all as read' }))
    expect(onMarkAllRead).toHaveBeenCalledTimes(1)
    expect(onMarkAllRead.mock.calls[0]?.[1]).toHaveLength(500)
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()

    idReads = 0
    await rerender({ items: refreshed })

    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeDisabled()
    expect(idReads).toBeLessThan(10000)

    await fireEvent.click(screen.getAllByRole('button', { name: 'Mark as unread' })[0]!)
    expect(onItemReadChange).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button', { name: 'Mark as read' }).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: 'Mark all as read' })).toBeEnabled()
    expect(container.querySelector('[aria-live="polite"]')?.textContent).toBe('Marked 1 as unread')
  })
})
