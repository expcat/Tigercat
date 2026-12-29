/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { h, nextTick } from 'vue'
import { VIEWPORT_FLOATING_FAB_OFFSET } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { FloatButton, FloatButtonGroup } from '@expcat/tigercat-vue/FloatButton'
import { expectNoA11yViolations } from '../utils'
import { createAdoptedElement } from '../utils/foreign-node'

describe('FloatButton (Vue)', () => {
  it('names an icon-only button from locale', () => {
    render({
      setup: () => () => h(ConfigProvider, { locale: zhCN }, () => h(FloatButton))
    })
    expect(screen.getByRole('button', { name: '添加' })).toBeInTheDocument()
  })

  it('uses zhTW locale name', () => {
    render({
      setup: () => () => h(ConfigProvider, { locale: zhTW }, () => h(FloatButton))
    })
    expect(screen.getByRole('button', { name: '新增' })).toBeInTheDocument()
  })

  it('keeps visible text as the accessible name when tooltip is set', () => {
    render(FloatButton, { props: { tooltip: 'Help' }, slots: { default: '保存' } })
    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument()
    expect(screen.getByRole('button')).toHaveAttribute('title', 'Help')
  })

  it('places a floating button on the logical end/block axes', () => {
    render(FloatButton, { props: { floating: true } })
    const button = screen.getByRole('button')
    expect(button.style.insetInlineEnd).toBe(`${VIEWPORT_FLOATING_FAB_OFFSET.x}px`)
    expect(button.style.insetBlockEnd).toBe(`${VIEWPORT_FLOATING_FAB_OFFSET.y}px`)
  })

  it('does not fire click when disabled', async () => {
    const onClick = vi.fn()
    render(FloatButton, { props: { disabled: true }, attrs: { onClick } })
    await fireEvent.click(screen.getByRole('button'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('keeps the link visible when a badge is attached', () => {
    render(FloatButton, { props: { href: '/inbox', ariaLabel: '收件箱', badge: 3 } })
    expect(screen.getByRole('link', { name: '收件箱' })).toHaveAttribute('href', '/inbox')
    expect(screen.getByText('3')).toBeInTheDocument()
  })
})

describe('FloatButtonGroup (Vue)', () => {
  it('is a disclosure: trigger expands and lists actions', async () => {
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { portal: false },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open actions' }),
            default: () => h(FloatButton, { ariaLabel: 'Edit' })
          }
        )
    })
    const trigger = screen.getByRole('button', { name: 'Open actions' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument()

    await fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
    expect(trigger).toHaveAttribute('aria-controls')
  })

  it('wraps span, text, and 0 triggers in a focusable button', async () => {
    const user = userEvent.setup()
    const cases = [
      { trigger: () => h('span', 'Open'), name: 'Open' },
      { trigger: () => 'Open', name: 'Open' },
      { trigger: () => 0, name: '0' }
    ]

    for (const item of cases) {
      for (const key of ['{Enter}', ' '] as const) {
        const view = render({
          setup: () => () =>
            h(
              FloatButtonGroup,
              { portal: false },
              {
                trigger: item.trigger,
                default: () => h(FloatButton, { ariaLabel: 'Edit' })
              }
            )
        })
        const trigger = screen.getByRole('button', { name: item.name })
        expect(trigger.tagName).toBe('BUTTON')
        expect(trigger).toHaveAttribute('type', 'button')
        trigger.focus()
        expect(trigger).toHaveFocus()
        await user.keyboard(key)
        expect(screen.getByRole('button', { name: 'Edit' })).toBeInTheDocument()
        view.unmount()
      }
    }
  })

  it('opens from click when trigger is hover', async () => {
    const onOpenChange = vi.fn()
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { portal: false, trigger: 'hover', onOpenChange, 'onOpen-change': onOpenChange },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Hover' }),
            default: () => h(FloatButton, { ariaLabel: 'Child' })
          }
        )
    })
    await fireEvent.click(screen.getByRole('button', { name: 'Hover' }))
    expect(onOpenChange).toHaveBeenCalledWith(true)
    expect(screen.getByRole('button', { name: 'Child' })).toBeInTheDocument()
  })

  it('closes on Escape when defaultOpen', async () => {
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { portal: false, defaultOpen: true },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
            default: () => h(FloatButton, { ariaLabel: 'Child' })
          }
        )
    })
    expect(screen.getByRole('button', { name: 'Child' })).toBeInTheDocument()
    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(screen.queryByRole('button', { name: 'Child' })).not.toBeInTheDocument()
  })

  it.each(['Escape', 'action', 'persistent action'] as const)(
    'keeps focus on the expected control after %s',
    async (interaction) => {
      const user = userEvent.setup()
      render({
        setup: () => () =>
          h(
            FloatButtonGroup,
            {
              defaultOpen: true,
              closeOnAction: interaction === 'persistent action' ? false : undefined
            },
            {
              trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
              default: () => h(FloatButton, { ariaLabel: 'Child' })
            }
          )
      })
      const trigger = screen.getByRole('button', { name: 'Open' })
      const action = screen.getByRole('button', { name: 'Child' })
      action.focus()
      expect(action).toHaveFocus()

      if (interaction === 'Escape') await user.keyboard('{Escape}')
      else await user.click(action)

      if (interaction === 'persistent action') {
        expect(action).toHaveFocus()
        expect(trigger).toHaveAttribute('aria-expanded', 'true')
      } else {
        expect(screen.queryByRole('button', { name: 'Child' })).not.toBeInTheDocument()
        expect(trigger).toHaveFocus()
      }
    }
  )

  it('closes on an action adopted from another document', async () => {
    // Created by another document and moved into the panel: it fails this realm's
    // instanceof Element, so the panel must read the node itself to see the action.
    const adopted = createAdoptedElement('button')
    adopted.setAttribute('aria-label', 'Child')
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { portal: false, defaultOpen: true },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
            default: () =>
              h('span', {
                ref: (el: unknown) => {
                  const host = el as HTMLElement | null
                  if (host && !host.firstChild) host.appendChild(adopted)
                }
              })
          }
        )
    })
    const trigger = screen.getByRole('button', { name: 'Open' })
    expect(adopted.closest('[role="group"]')).not.toBeNull()
    expect(adopted instanceof Element).toBe(false)

    await fireEvent.click(adopted)

    expect(adopted.isConnected).toBe(false)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it.each(['click', 'hover'] as const)(
    'preserves root mouse handlers with the %s trigger',
    async (trigger) => {
      const onMouseenter = vi.fn()
      const onMouseleave = vi.fn()
      render(FloatButtonGroup, {
        props: { portal: false, trigger },
        attrs: { 'data-testid': 'group', onMouseenter, onMouseleave },
        slots: { default: () => h(FloatButton, { ariaLabel: 'Child' }) }
      })
      const group = screen.getByTestId('group')

      await fireEvent.mouseEnter(group)
      expect(onMouseenter).toHaveBeenCalledTimes(1)
      expect(Boolean(screen.queryByRole('button', { name: 'Child' }))).toBe(trigger === 'hover')

      await fireEvent.mouseLeave(group)
      expect(onMouseleave).toHaveBeenCalledTimes(1)
      expect(screen.queryByRole('button', { name: 'Child' })).not.toBeInTheDocument()
    }
  )

  it('inherits group square shape on child buttons', () => {
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { portal: false, open: true, shape: 'square' },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
            default: () => h(FloatButton, { ariaLabel: 'Child' })
          }
        )
    })
    for (const button of screen.getAllByRole('button')) {
      expect(button.className).not.toContain('rounded-full')
    }
  })

  it('portals the group to document.body by default', () => {
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { className: 'portal-default-group' },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open' })
          }
        )
    })
    const group = document.body.querySelector('.portal-default-group')
    expect(group).toBeTruthy()
    expect(group?.className).toContain('fixed')
    expect(group?.parentElement?.ownerDocument).toBe(document)
  })

  it('does not portal the group into a parent frame', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const childDocument = iframe.contentDocument
    const childWindow = iframe.contentWindow
    if (!childDocument?.body || !childWindow || childWindow.frameElement !== iframe) return

    const hostRoot = document.createElement('div')
    hostRoot.setAttribute('data-tiger-config-root', '')
    document.body.appendChild(hostRoot)

    const previousDocument = globalThis.document
    Object.defineProperty(globalThis, 'document', { configurable: true, value: childDocument })
    try {
      render({
        setup: () => () =>
          h(
            FloatButtonGroup,
            { className: 'iframe-group' },
            { trigger: () => h(FloatButton, { ariaLabel: 'Open' }) }
          )
      })
    } finally {
      Object.defineProperty(globalThis, 'document', { configurable: true, value: previousDocument })
    }

    expect(childDocument.querySelector('.iframe-group')).toBeTruthy()
    expect(document.querySelector('.iframe-group')).toBeNull()
    iframe.remove()
    hostRoot.remove()
  })

  it('teleports the group into the document of its mount position', async () => {
    // The component sits in a same-origin iframe document: the panel follows it there, so
    // fixed insets use that viewport, instead of staying in the module document.
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const childDocument = iframe.contentDocument!
    const container = childDocument.createElement('div')
    childDocument.body.appendChild(container)
    const view = render(
      {
        setup: () => () =>
          h(
            FloatButtonGroup,
            { className: 'iframe-mount-group', defaultOpen: true },
            {
              trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
              default: () => h(FloatButton, { ariaLabel: 'Child' })
            }
          )
      },
      { container }
    )
    try {
      await nextTick()
      const group = childDocument.querySelector('.iframe-mount-group') as HTMLElement
      expect(group).toBeTruthy()
      expect(group.className).toContain('fixed')
      expect(group.ownerDocument).toBe(childDocument)
      expect(group.querySelector('[role="group"]')?.ownerDocument).toBe(childDocument)
      expect(container.querySelector('.iframe-mount-group')).toBeNull()
      expect(document.querySelector('.iframe-mount-group')).toBeNull()
      expect(document.querySelector('[role="group"]')).toBeNull()
    } finally {
      view.unmount()
      container.remove()
      expect(document.querySelector('.iframe-mount-group')).toBeNull()
      expect(childDocument.querySelector('.iframe-mount-group')).toBeNull()
      iframe.remove()
    }
  })

  it('keeps the group in place in another document when portal is false', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const childDocument = iframe.contentDocument!
    const container = childDocument.createElement('div')
    childDocument.body.appendChild(container)
    const view = render(
      {
        setup: () => () =>
          h(
            FloatButtonGroup,
            { className: 'iframe-inline-group', portal: false, defaultOpen: true },
            {
              trigger: () => h(FloatButton, { ariaLabel: 'Open' }),
              default: () => h(FloatButton, { ariaLabel: 'Child' })
            }
          )
      },
      { container }
    )
    try {
      const group = container.querySelector('.iframe-inline-group') as HTMLElement
      expect(group).toBeTruthy()
      expect(group.className).not.toContain('fixed')
      expect(group.ownerDocument).toBe(childDocument)
      const panel = group.querySelector('[role="group"]')
      expect(panel?.ownerDocument).toBe(childDocument)
      expect(childDocument.querySelector('[data-tiger-overlay-layer]')).toBeNull()
      expect(document.querySelector('.iframe-inline-group')).toBeNull()
    } finally {
      view.unmount()
      container.remove()
      iframe.remove()
    }
  })

  it('has no a11y violations when open on document.body', async () => {
    render({
      setup: () => () =>
        h(
          FloatButtonGroup,
          { open: true },
          {
            trigger: () => h(FloatButton, { ariaLabel: 'Open actions' }),
            default: () => h(FloatButton, { ariaLabel: 'Edit' })
          }
        )
    })
    await expectNoA11yViolations(document.body)
  })
})
