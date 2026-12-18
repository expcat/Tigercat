/**
 * @vitest-environment happy-dom
 */
import React, { useState } from 'react'
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { ContextMenu, ContextMenuItem, ContextMenuMenu } from '@expcat/tigercat-react/ContextMenu'
import { Drawer } from '@expcat/tigercat-react/Drawer'
import { Input } from '@expcat/tigercat-react/Input'
import { Modal } from '@expcat/tigercat-react/Modal'
import { NumberKeyboard } from '@expcat/tigercat-react/NumberKeyboard'
import { Spotlight } from '@expcat/tigercat-react/Spotlight'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { getBodyScrollLockCount } from '@expcat/tigercat-core'
import { flushOverlayOutsideDismiss } from '../utils/frame-scheduler'
import { OverlayOutletProvider, OverlayPortal } from '../../packages/react/src/utils/overlay-outlet'

const confirmName = enUS.common!.okText!

describe('overlay dismiss inside ConfigProvider', () => {
  it.each(['Modal', 'Drawer'])(
    'settles %s from the last move batched with touchend',
    async (name) => {
      const events: string[] = []
      const callbacks = {
        onOpenChange: (open: boolean) => events.push(`open:${open}`),
        onClose: () => events.push('close')
      }
      render(
        <ConfigProvider>
          {name === 'Modal' ? (
            <Modal open mobileSheet onCancel={() => events.push('cancel')} {...callbacks} />
          ) : (
            <Drawer open placement="bottom" fullscreenOnMobile={false} {...callbacks} />
          )}
        </ConfigProvider>
      )
      const dialog = await screen.findByRole('dialog')
      Object.defineProperty(dialog, 'offsetHeight', { value: 400 })
      const point = (clientY: number) => [{ clientX: 30, clientY }]
      const swipe = async (first: number, last: number, end: number) => {
        events.length = 0
        fireEvent.touchStart(dialog, { touches: point(0) })
        fireEvent.touchMove(dialog, { touches: point(first) })
        await waitFor(() => expect(dialog.style.transform).toContain(`${first}px`))
        act(() => {
          fireEvent.touchMove(dialog, { touches: point(last) })
          fireEvent.touchEnd(dialog, { changedTouches: point(end) })
        })
        await waitFor(() => expect(dialog.style.transform).toBe(''))
        return events
      }

      const close = name === 'Modal' ? ['cancel', 'open:false', 'close'] : ['open:false', 'close']
      expect(await swipe(50, 180, 180)).toEqual(close)
      expect(await swipe(180, 50, 50)).toEqual([])
      expect(await swipe(180, 50, 180)).toEqual([])
      expect(await swipe(50, 0, 180)).toEqual(close)
    }
  )

  it('keeps modal and drawer layers in their ConfigProvider document', async () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const doc = iframe.contentDocument!
    try {
      for (const Layer of [Modal, Drawer]) {
        const container = doc.createElement('div')
        doc.body.appendChild(container)
        const { unmount } = render(
          <ConfigProvider>
            <Layer open title="Sandbox layer" />
          </ConfigProvider>,
          { container }
        )
        try {
          await waitFor(() => {
            expect(doc.querySelector('[role="dialog"]')?.ownerDocument).toBe(doc)
            expect(document.querySelector('[role="dialog"]')).toBeNull()
          })
          // The explicit lock covers the application document; the scope locks
          // the layer's own document instead of adding a second token there.
          expect(getBodyScrollLockCount(document)).toBe(1)
          expect(getBodyScrollLockCount(doc)).toBe(1)
          expect(document.body.style.overflow).toBe('hidden')
          expect(doc.body.style.overflow).toBe('hidden')
        } finally {
          unmount()
          container.remove()
          expect(getBodyScrollLockCount(document)).toBe(0)
          expect(getBodyScrollLockCount(doc)).toBe(0)
          expect(document.body.style.overflow).toBe('')
          expect(doc.body.style.overflow).toBe('')
        }
      }
    } finally {
      iframe.remove()
    }
  })

  it('renders a cross-document target outside the provider outlet', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const target = iframe.contentDocument!.body
    const { container, unmount } = render(
      <OverlayOutletProvider>
        <OverlayPortal target={target}>
          <div role="menu" aria-label="Portaled menu">
            <button role="menuitem">Members</button>
          </div>
        </OverlayPortal>
      </OverlayOutletProvider>
    )
    try {
      expect(target.querySelector('[role="menuitem"]')?.textContent).toBe('Members')
      expect(container.querySelector('[role="menu"]')).toBeNull()
    } finally {
      unmount()
      expect(target.querySelector('[role="menu"]')).toBeNull()
      iframe.remove()
    }
  })

  it('keeps committed layers mounted through StrictMode replay and reopening', async () => {
    function Demo() {
      const [open, setOpen] = useState(true)
      return (
        <OverlayOutletProvider>
          <button type="button" onClick={() => setOpen(true)}>
            Open commands
          </button>
          {open ? (
            <OverlayPortal>
              <div role="dialog" aria-label="Strict mode commands">
                <button type="button" onClick={() => setOpen(false)}>
                  Close commands
                </button>
              </div>
            </OverlayPortal>
          ) : null}
        </OverlayOutletProvider>
      )
    }
    const { unmount } = render(
      <React.StrictMode>
        <Demo />
      </React.StrictMode>
    )
    await screen.findByRole('dialog', { name: 'Strict mode commands' })
    fireEvent.click(screen.getByRole('button', { name: 'Close commands' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'Open commands' }))
    await screen.findByRole('dialog', { name: 'Strict mode commands' })
    expect(screen.getAllByRole('dialog')).toHaveLength(1)
    unmount()
    await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeNull())
  })

  it('hydrates a server-rendered open layer without replacing its DOM', async () => {
    const tree = (
      <OverlayOutletProvider>
        <OverlayPortal>
          <div role="dialog" aria-label="Server layer">
            Open content
          </div>
        </OverlayPortal>
      </OverlayOutletProvider>
    )
    const container = document.createElement('div')
    container.innerHTML = renderToString(tree)
    document.body.appendChild(container)
    const serverLayer = container.querySelector('[role="dialog"]')
    expect(serverLayer).toBeTruthy()
    const recoverable: unknown[] = []
    let root: ReturnType<typeof hydrateRoot> | undefined
    try {
      await act(async () => {
        root = hydrateRoot(container, tree, {
          onRecoverableError: (error) => recoverable.push(error)
        })
      })
      expect(recoverable).toEqual([])
      expect(container.querySelector('[role="dialog"]')).toBe(serverLayer)
    } finally {
      await act(async () => root?.unmount())
      container.remove()
    }
  })

  it('keeps a number keyboard closed after confirm and scrim when focus opens it', async () => {
    function Demo() {
      const [value, setValue] = useState('4558')
      const [open, setOpen] = useState(false)
      return (
        <ConfigProvider>
          <Input
            value={value}
            onChange={(next) => setValue(String(next ?? ''))}
            onFocus={() => setOpen(true)}
          />
          <NumberKeyboard
            value={value}
            open={open}
            mode="amount"
            onChange={(next) => setValue(String(next ?? ''))}
            onOpenChange={setOpen}
            onConfirm={() => setOpen(false)}
          />
        </ConfigProvider>
      )
    }
    render(<Demo />)
    const input = document.querySelector('input') as HTMLInputElement
    input.focus()
    expect(await screen.findByRole('dialog')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: confirmName }))
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog')).toBeNull()

    input.focus()
    expect(await screen.findByRole('dialog')).toBeTruthy()
    const scrim = document.querySelector('.fixed.inset-0')
    expect(scrim).toBeTruthy()
    fireEvent.click(scrim!)
    await flushOverlayOutsideDismiss()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes a context menu on Escape and outside click', async () => {
    render(
      <ConfigProvider>
        <ContextMenu>
          <div>Surface</div>
          <ContextMenuMenu>
            <ContextMenuItem>Copy</ContextMenuItem>
          </ContextMenuMenu>
        </ContextMenu>
      </ConfigProvider>
    )
    const trigger = document.querySelector('[data-tiger-context-menu-trigger]') as HTMLElement
    fireEvent.contextMenu(trigger, { clientX: 20, clientY: 20 })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeTruthy()
    fireEvent.keyDown(document, { key: 'Escape' })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()

    fireEvent.contextMenu(trigger, { clientX: 24, clientY: 24 })
    await flushOverlayOutsideDismiss()
    const outside = document.createElement('button')
    outside.type = 'button'
    document.body.appendChild(outside)
    fireEvent.click(outside)
    outside.remove()
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()
  })

  it('closes spotlight on Escape and the mask', async () => {
    function Demo() {
      const [open, setOpen] = useState(true)
      return (
        <ConfigProvider>
          <button type="button" onClick={() => setOpen(true)}>
            Reopen
          </button>
          <Spotlight open={open} items={[{ key: 'a', label: 'Alpha' }]} onOpenChange={setOpen} />
        </ConfigProvider>
      )
    }
    render(<Demo />)
    expect(document.querySelector('[role="dialog"]')).toBeTruthy()
    fireEvent.keyDown(document.querySelector('input')!, { key: 'Escape' })
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[role="dialog"]')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Reopen' }))
    await flushOverlayOutsideDismiss()
    const mask = document.querySelector('[data-tiger-spotlight-root] .absolute.inset-0')
    expect(mask).toBeTruthy()
    fireEvent.click(mask!)
    await flushOverlayOutsideDismiss()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('closes a nested modal without leaving the parent inert', async () => {
    function Demo() {
      const [outerOpen, setOuterOpen] = useState(false)
      const [innerOpen, setInnerOpen] = useState(false)
      return (
        <ConfigProvider>
          <button type="button" onClick={() => setOuterOpen(true)}>
            Open outer
          </button>
          <Modal
            open={outerOpen}
            title="Outer"
            onOpenChange={setOuterOpen}
            footer={
              <button type="button" onClick={() => setOuterOpen(false)}>
                Close outer
              </button>
            }>
            <button type="button" onClick={() => setInnerOpen(true)}>
              Continue
            </button>
            <Modal open={innerOpen} title="Inner" showDefaultFooter onOpenChange={setInnerOpen}>
              Nested
            </Modal>
          </Modal>
        </ConfigProvider>
      )
    }
    render(<Demo />)
    const launcher = screen.getByRole('button', { name: 'Open outer' })
    launcher.focus()
    fireEvent.click(launcher)
    expect(await screen.findByRole('dialog', { name: 'Outer' })).toBeTruthy()
    // One lock per modal instance, not one per hook.
    expect(getBodyScrollLockCount()).toBe(1)
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }))
    const inner = await screen.findByRole('dialog', { name: 'Inner' })
    const outer = screen.getByRole('dialog', { name: 'Outer' })
    expect(inner.closest('[inert]')).toBeNull()
    expect(inner.closest('[data-tiger-overlay-host]')?.id).toBe(outer.getAttribute('aria-owns'))
    expect(getBodyScrollLockCount()).toBe(2)
    // The outer layer still holds its lock, so closing the inner one restores
    // no scroll position; focus stays inside the layers, away from the launcher.
    const scrollTo = vi.spyOn(window, 'scrollTo')
    try {
      fireEvent.click(screen.getByRole('button', { name: confirmName }))
      await flushOverlayOutsideDismiss()
      expect(screen.queryByRole('dialog', { name: 'Inner' })).toBeNull()
      expect(getBodyScrollLockCount()).toBe(1)
      expect(scrollTo).not.toHaveBeenCalled()
      expect([outer, inner]).toContain(document.activeElement)
      expect(document.body.style.overflow).toBe('hidden')
      const closeOuter = screen.getByRole('button', { name: 'Close outer' })
      expect(closeOuter.closest('[inert]')).toBeNull()
      fireEvent.click(closeOuter)
      await flushOverlayOutsideDismiss()
      expect(screen.queryByRole('dialog', { name: 'Outer' })).toBeNull()
      expect(getBodyScrollLockCount()).toBe(0)
      expect(scrollTo).toHaveBeenCalledTimes(1)
      expect(document.body.style.overflow).toBe('')
      expect(document.activeElement).toBe(launcher)
    } finally {
      scrollTo.mockRestore()
    }
  })

  it('returns focus to the trigger before the scroll lock restores the page', async () => {
    function Demo() {
      const [open, setOpen] = useState(false)
      return (
        <ConfigProvider>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <Modal open={open} title="Scroll lock" onOpenChange={setOpen} showDefaultFooter />
        </ConfigProvider>
      )
    }
    render(<Demo />)
    const trigger = screen.getByRole('button', { name: 'Open' })
    trigger.focus()
    fireEvent.click(trigger)
    expect(await screen.findByRole('dialog', { name: 'Scroll lock' })).toBeTruthy()
    expect(getBodyScrollLockCount()).toBe(1)
    // Releasing the last lock scrolls back to the position saved when the layer
    // opened. The first focus call on the trigger is the scope's deactivate:
    // it must run before that release, while the document is still locked.
    const scrollTo = vi.spyOn(window, 'scrollTo')
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    try {
      fireEvent.click(screen.getByRole('button', { name: confirmName }))
      await flushOverlayOutsideDismiss()
      expect(screen.queryByRole('dialog')).toBeNull()
      expect(getBodyScrollLockCount()).toBe(0)
      expect(document.activeElement).toBe(trigger)
      const refocus = focus.mock.contexts.indexOf(trigger)
      expect(refocus).toBeGreaterThan(-1)
      expect(focus.mock.invocationCallOrder[refocus]).toBeLessThan(
        scrollTo.mock.invocationCallOrder[0]
      )
      expect(scrollTo).toHaveBeenCalledTimes(1)
    } finally {
      focus.mockRestore()
      scrollTo.mockRestore()
    }
  })
})
