/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest'
import { createApp, h, nextTick, ref } from 'vue'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { notification, NotificationContainer } from '@expcat/tigercat-vue'
import { ConfigProvider } from '../../packages/vue/src/components/ConfigProvider'
import { expectNoA11yViolations } from '../utils'

function getToasts() {
  return document.querySelectorAll('[data-tiger-notification]')
}

async function flushHost() {
  await Promise.resolve()
  await nextTick()
}

function mountProvider(locale: typeof zhCN) {
  const app = createApp({
    render: () => h(ConfigProvider, { locale }, () => h('span'))
  })
  const root = document.createElement('div')
  document.body.append(root)
  app.mount(root)
  return () => {
    app.unmount()
    root.remove()
  }
}

describe('notification (Vue)', () => {
  let unmountProvider: (() => void) | undefined

  function mountHost() {
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () => h(ConfigProvider, () => h('span', 'app'))
    })
    app.mount(root)
    return () => {
      app.unmount()
      root.remove()
    }
  }

  beforeAll(async () => {
    const unmount = mountHost()
    notification.info({ title: '__warmup__', duration: 0 })
    await vi.waitFor(() => {
      expect(document.querySelector('[data-tiger-notification]')).toBeTruthy()
    })
    notification.clear()
    await flushHost()
    unmount()
  })

  beforeEach(async () => {
    vi.useRealTimers()
    unmountProvider = mountHost()
    notification.clear()
    await flushHost()
  })

  afterEach(() => {
    vi.useRealTimers()
    notification.clear()
    unmountProvider?.()
  })

  it('renders three toasts on the same position from one turn', async () => {
    notification.info({ title: 'one', duration: 0, position: 'top-right' })
    notification.success({ title: 'two', duration: 0, position: 'top-right' })
    notification.warning({ title: 'three', duration: 0, position: 'top-right' })
    await flushHost()
    expect(getToasts()).toHaveLength(3)
  })

  it('does not fire onClose again after the close button', async () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    notification.info({ title: 'Timed', duration: 3000, closable: true, onClose })
    await flushHost()
    document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushHost()
    expect(onClose).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(3000)
    await flushHost()
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('does not fire toast onClick when an action is activated', async () => {
    const onClick = vi.fn()
    const onCardClick = vi.fn()
    const onAction = vi.fn()
    notification.info({
      title: 'Clickable',
      duration: 0,
      onClick,
      onCardClick,
      actionLabel: 'Open',
      actions: [{ label: 'View', onClick: onAction }]
    })
    await flushHost()
    const buttons = Array.from(document.querySelectorAll('button'))
    const action = buttons.find((button) => button.textContent === 'View')
    const primary = buttons.find((button) => button.textContent === 'Open')
    expect(document.querySelector('[data-tiger-notification]')?.getAttribute('tabindex')).toBeNull()
    action?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushHost()
    expect(onAction).toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(onCardClick).not.toHaveBeenCalled()
    primary?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushHost()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onCardClick).not.toHaveBeenCalled()
  })

  it('keeps card, primary, action, and close clicks independent', async () => {
    const onCardClick = vi.fn()
    const onClick = vi.fn()
    const onAction = vi.fn()
    const onClose = vi.fn()
    notification.info({
      key: 'card-id',
      title: 'Clickable',
      description: 'Body',
      duration: 0,
      onCardClick,
      onClick,
      actionLabel: 'Open',
      actions: [{ label: 'View', onClick: onAction }],
      closable: true,
      onClose
    })
    await flushHost()
    const toast = getToasts()[0]
    const body = Array.from(toast.querySelectorAll('div')).find(
      (node) => node.textContent === 'Body'
    )
    const buttons = Array.from(toast.querySelectorAll('button'))
    const primary = buttons.find((node) => node.textContent === 'Open')
    const action = buttons.find((node) => node.textContent === 'View')

    body?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onCardClick).toHaveBeenCalledTimes(1)
    expect(onCardClick.mock.calls[0][0].id).toBe('card-id')
    expect(onCardClick.mock.calls[0][0].close).toBeTypeOf('function')
    expect(onClick).not.toHaveBeenCalled()
    expect(onAction).not.toHaveBeenCalled()

    primary?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onCardClick).toHaveBeenCalledTimes(1)

    action?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].id).toBe('card-id')
    expect(onCardClick).toHaveBeenCalledTimes(1)

    toast
      .querySelector('button[aria-label="Close notification"]')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushHost()
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onCardClick).toHaveBeenCalledTimes(1)
  })

  it('renders actionNode after action buttons in the same action area', async () => {
    notification.info({
      title: 'Actions',
      duration: 0,
      closable: false,
      actions: [{ label: 'Undo' }],
      actionNode: h('a', { href: '/details' }, 'Details')
    })
    await flushHost()
    const toast = getToasts()[0]
    const button = toast.querySelector('button')
    const actionNode = toast.querySelector('a')
    expect(button?.textContent).toBe('Undo')
    expect(actionNode?.textContent).toBe('Details')
    expect(button?.nextElementSibling).toBe(actionNode)
  })

  it('uses official locale close names and accepts a custom closeAriaLabel', async () => {
    mountProvider(zhCN)
    notification.info({ title: 'CN', duration: 0, closable: true })
    await flushHost()
    expect(
      document.querySelector(`button[aria-label="${zhCN.common?.closeNotificationAriaLabel}"]`)
    ).toBeTruthy()

    notification.clear()
    mountProvider(zhTW)
    notification.info({ title: 'TW', duration: 0, closable: true })
    await flushHost()
    expect(document.querySelector('button')?.getAttribute('aria-label')).toBe(
      zhTW.common?.closeNotificationAriaLabel
    )

    notification.clear()
    mountProvider(jaJP)
    notification.info({ title: 'JA', duration: 0, closable: true })
    await flushHost()
    expect(document.querySelector('button')?.getAttribute('aria-label')).toBe(
      jaJP.common?.closeNotificationAriaLabel
    )

    notification.clear()
    notification.info({
      title: 'Custom',
      duration: 0,
      closable: true,
      closeAriaLabel: 'Dismiss this notice'
    })
    await flushHost()
    expect(document.querySelector('button[aria-label="Dismiss this notice"]')).toBeTruthy()
  })

  it('emits close from the declarative container', async () => {
    const onClose = vi.fn()
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () =>
        h(NotificationContainer, {
          notifications: [
            {
              id: 'one',
              type: 'info',
              title: 'Declarative',
              duration: 0,
              closable: true,
              position: 'top-right'
            }
          ],
          onClose
        })
    })
    app.mount(root)
    await nextTick()
    document.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await nextTick()
    expect(onClose).toHaveBeenCalledWith('one')
    app.unmount()
  })

  it('keeps independent outlet entries for same-position declarative containers', async () => {
    const showSecond = ref(true)
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () =>
        h(ConfigProvider, null, () => [
          h(NotificationContainer, {
            key: 'first',
            position: 'top-right',
            notifications: [{ id: 'first', type: 'info', title: 'First', duration: 0 }]
          }),
          showSecond.value
            ? h(NotificationContainer, {
                key: 'second',
                position: 'top-right',
                notifications: [{ id: 'second', type: 'info', title: 'Second', duration: 0 }]
              })
            : null
        ])
    })
    app.mount(root)
    try {
      await flushHost()
      const entries = () => root.querySelectorAll('[data-tiger-overlay-root] > .contents')
      const containers = () => [...root.querySelectorAll('[data-tiger-notification-container]')]
      expect(
        containers().map((container) => [
          container.getAttribute('data-tiger-notification-position'),
          container
            .querySelector('[data-tiger-notification-id]')
            ?.getAttribute('data-tiger-notification-id')
        ])
      ).toEqual([
        ['top-right', 'first'],
        ['top-right', 'second']
      ])
      expect(entries()).toHaveLength(2)

      showSecond.value = false
      await flushHost()
      expect(containers()).toHaveLength(1)
      expect(
        containers()[0]
          .querySelector('[data-tiger-notification-id]')
          ?.getAttribute('data-tiger-notification-id')
      ).toBe('first')
      expect(entries()).toHaveLength(1)
    } finally {
      app.unmount()
      root.remove()
    }
  })

  it('moves one declarative container without retaining its old outlet entry', async () => {
    const show = ref(true)
    const position = ref<'top-right' | 'top-left'>('top-right')
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp({
      render: () =>
        h(ConfigProvider, null, () =>
          show.value
            ? h(NotificationContainer, {
                position: position.value,
                notifications: [{ id: 'first', type: 'info', title: 'First', duration: 0 }]
              })
            : null
        )
    })
    app.mount(root)
    try {
      await flushHost()
      const entries = () => root.querySelectorAll('[data-tiger-overlay-root] > .contents')
      expect(entries()).toHaveLength(1)

      position.value = 'top-left'
      await flushHost()
      expect(root.querySelectorAll('[data-tiger-notification-container]')).toHaveLength(1)
      expect(
        root
          .querySelector('[data-tiger-notification-container]')
          ?.getAttribute('data-tiger-notification-position')
      ).toBe('top-left')
      expect(entries()).toHaveLength(1)

      show.value = false
      await flushHost()
      expect(root.querySelectorAll('[data-tiger-notification-container]')).toHaveLength(0)
      expect(entries()).toHaveLength(0)
    } finally {
      app.unmount()
      root.remove()
    }
  })

  it('keeps one live role per toast and none on an empty container', async () => {
    notification.info({ title: 'info', duration: 0 })
    notification.error({ title: 'error', duration: 0 })
    await flushHost()
    expect(document.querySelectorAll('[aria-live]')).toHaveLength(0)
    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1)
    expect(document.querySelectorAll('[role="alert"]')).toHaveLength(1)
    await expectNoA11yViolations(document.querySelector('[data-tiger-notification]') as HTMLElement)

    notification.clear()
    const root = document.createElement('div')
    document.body.append(root)
    const app = createApp(NotificationContainer)
    app.mount(root)
    await nextTick()
    expect(document.querySelector('[data-tiger-notification-container][aria-live]')).toBeNull()
    const empty = document.querySelector('[data-tiger-notification-container]')
    if (empty) await expectNoA11yViolations(empty as HTMLElement)
    app.unmount()
  })
})
