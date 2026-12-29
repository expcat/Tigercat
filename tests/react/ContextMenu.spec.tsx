/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { createPortal } from 'react-dom'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import {
  ContextMenu,
  ContextMenuItem,
  ContextMenuMenu,
  ContextMenuSub
} from '@expcat/tigercat-react/ContextMenu'
import { expectNoA11yViolationsIsolated } from '../utils/react'

function Demo({
  extra = null,
  ...props
}: React.ComponentProps<typeof ContextMenu> & { extra?: React.ReactNode }) {
  return (
    <ContextMenu {...props}>
      <div>Surface</div>
      <ContextMenuMenu>
        <ContextMenuItem>Copy</ContextMenuItem>
        <ContextMenuItem disabled>Disabled</ContextMenuItem>
        <ContextMenuItem divided>Delete</ContextMenuItem>
        {extra}
      </ContextMenuMenu>
    </ContextMenu>
  )
}

function openMenu(clientX = 80, clientY = 40) {
  const trigger = document.querySelector('[data-tiger-context-menu-trigger]') as HTMLElement
  fireEvent.contextMenu(trigger, { clientX, clientY })
}

function getMenu() {
  return document.querySelector<HTMLElement>('[data-tiger-context-menu]')
}

describe('ContextMenu', () => {
  it('consumes itemKey without rendering an unknown DOM attribute', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const html = renderToStaticMarkup(
        <ContextMenuItem itemKey="stable-id">Action</ContextMenuItem>
      )
      expect(html).not.toMatch(/itemkey=/i)
      expect(error).not.toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })

  it('renders the trigger surface and menu content', () => {
    render(<Demo />)

    expect(screen.getByText('Surface')).toBeInTheDocument()
    expect(screen.queryByText('Copy')).not.toBeInTheDocument()
    act(() => {
      openMenu()
    })
    expect(screen.getByText('Copy')).toBeInTheDocument()
    expect(screen.getByText('Delete')).toBeInTheDocument()
  })

  it('is hidden by default', () => {
    render(<Demo />)
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()
    expect(document.querySelector('[data-tiger-context-menu-point]')).toBeNull()
  })

  it('opens on contextmenu, prevents the browser menu, and records data-state', () => {
    const { container } = render(<Demo />)
    const trigger = container.querySelector('[data-tiger-context-menu-trigger]')
    expect(trigger).toHaveAttribute('data-state', 'closed')

    const event = new MouseEvent('contextmenu', {
      bubbles: true,
      cancelable: true,
      clientX: 64,
      clientY: 32
    })
    act(() => {
      trigger!.dispatchEvent(event)
    })

    expect(event.defaultPrevented).toBe(true)
    expect(trigger).toHaveAttribute('data-state', 'open')
    expect(getMenu()).not.toHaveAttribute('hidden')
  })

  it('uses a virtual rect and does not leave a point node beside the trigger', () => {
    const { container } = render(<Demo />)
    act(() => {
      openMenu(120, 60)
    })
    expect(document.querySelector('[data-tiger-context-menu-point]')).toBeNull()
    expect(container.querySelector('[data-tiger-context-menu-point]')).toBeNull()
    const menu = getMenu()
    expect(menu).toBeTruthy()
    act(() => {
      openMenu(180, 90)
    })
    expect(getMenu()).toBe(menu)
  })

  it('closes on item click and Escape', async () => {
    render(<Demo />)

    act(() => {
      openMenu()
    })
    expect(getMenu()).toBeTruthy()
    await fireEvent.click(screen.getByText('Copy'))
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()

    act(() => {
      openMenu()
    })
    await fireEvent.click(screen.getByText('Disabled'))
    expect(getMenu()).toBeTruthy()

    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()
  })

  it('does not open when disabled and leaves the native menu intact', () => {
    const { container } = render(<Demo disabled />)
    const trigger = container.querySelector('[data-tiger-context-menu-trigger]')!
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true })
    act(() => {
      trigger.dispatchEvent(event)
    })
    expect(event.defaultPrevented).toBe(false)
    expect(document.querySelector('[data-tiger-context-menu]')).toBeNull()
  })

  it('renders open when defaultOpen is true', () => {
    render(<Demo defaultOpen />)
    expect(document.querySelector('[data-tiger-context-menu]')).not.toHaveAttribute('hidden')
  })

  it('notifies onOpenChange', () => {
    const onOpenChange = vi.fn()
    render(<Demo onOpenChange={onOpenChange} />)
    act(() => {
      openMenu()
    })
    expect(onOpenChange).toHaveBeenCalledWith(true)
  })

  it('does not close on item click when closeOnClick is false', async () => {
    render(<Demo closeOnClick={false} />)
    act(() => {
      openMenu()
    })
    await fireEvent.click(screen.getByText('Copy'))
    expect(getMenu()).not.toHaveAttribute('hidden')
  })

  it('keeps items open without a close request when closeOnClick is false', () => {
    const onOpenChange = vi.fn()
    render(
      <ContextMenu
        defaultOpen
        portal={false}
        closeOnClick={false}
        items={[{ key: 'action', label: 'Action' }]}
        onOpenChange={onOpenChange}>
        <div>Surface</div>
      </ContextMenu>
    )

    fireEvent.click(screen.getByRole('menuitem', { name: 'Action' }))
    expect(screen.getByRole('menu')).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
  })

  describe('portal', () => {
    it('renders the menu into document.body by default', () => {
      const { container } = render(<Demo defaultOpen />)
      const wrapper = document.querySelector('[data-tiger-context-menu]')
      expect(wrapper?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(document.body)
      expect(container.querySelector('[data-tiger-context-menu]')).toBeNull()
    })

    it('renders the menu in place when portal is false', () => {
      const { container } = render(<Demo defaultOpen portal={false} />)
      const wrapper = container.querySelector('.tiger-context-menu [data-tiger-context-menu]')
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).not.toHaveAttribute('hidden')
    })
  })

  describe('keyboard', () => {
    it('positions the parent menu at the iframe click and returns focus on Escape', async () => {
      const frame = document.createElement('iframe')
      document.body.append(frame)
      const doc = frame.contentDocument!
      // happy-dom leaves frameElement unset, so the overlay cannot find the parent document.
      Object.defineProperty(doc.defaultView, 'frameElement', { configurable: true, value: frame })
      frame.style.padding = '0px'
      frame.getBoundingClientRect = () => new DOMRect(72, 24, 800, 440)
      using _width = vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024)
      using _height = vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768)
      const { unmount } = render(
        <ConfigProvider>{createPortal(<Demo />, doc.body)}</ConfigProvider>
      )
      try {
        const trigger = doc.querySelector<HTMLElement>('[data-tiger-context-menu-trigger]')!
        trigger.focus()
        fireEvent.contextMenu(trigger, { clientX: 150, clientY: 50 })
        const copy = await screen.findByRole('menuitem', { name: 'Copy' })
        await waitFor(() => expect(copy).toHaveFocus())
        const menu = getMenu()!
        await waitFor(() => expect(menu).toHaveAttribute('data-positioned', 'true'))
        expect(menu.style.getPropertyValue('--tiger-overlay-x')).toBe('222px')
        expect(menu.style.getPropertyValue('--tiger-overlay-y')).toBe('74px')
        // happy-dom keeps independent focus in the iframe when the parent takes focus.
        trigger.blur()
        fireEvent.keyDown(copy, { key: 'Escape' })
        await waitFor(() => expect(getMenu()).toBeNull())
        expect(trigger).toHaveFocus()
      } finally {
        unmount()
        frame.remove()
      }
    })

    it('focuses the first available item when open changes externally', async () => {
      const { rerender } = render(<Demo open={false} />)
      const trigger = document.querySelector<HTMLElement>('[data-tiger-context-menu-trigger]')!
      trigger.focus()
      expect(trigger).toHaveFocus()

      rerender(<Demo open />)
      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Copy' })).toHaveFocus())
    })

    it('moves through checkbox and radio items with ArrowDown without reading other labels', () => {
      render(
        <ContextMenu
          defaultOpen
          items={[
            { key: 'alpha', label: 'Alpha' },
            { key: 'check', label: 'Check', type: 'checkbox' },
            { key: 'radio', label: 'Radio', type: 'radio' },
            { key: 'zulu', label: 'Zulu' }
          ]}>
          <div>Surface</div>
        </ContextMenu>
      )

      const alpha = screen.getByRole('menuitem', { name: 'Alpha' })
      const zulu = screen.getByRole('menuitem', { name: 'Zulu' })
      alpha.focus()
      using readLabel = vi.spyOn(zulu, 'textContent', 'get')
      fireEvent.keyDown(alpha, { key: 'ArrowDown' })
      expect(readLabel).not.toHaveBeenCalled()
      const check = screen.getByRole('menuitemcheckbox', { name: 'Check' })
      expect(check).toHaveFocus()
      fireEvent.keyDown(check, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitemradio', { name: 'Radio' })).toHaveFocus()
    })

    it('moves typeahead focus past separators in items', () => {
      render(
        <ContextMenu
          open
          items={[
            { key: 'alpha', label: 'Alpha' },
            { key: 'separator', type: 'separator' },
            { key: 'zulu', label: 'Zulu' }
          ]}>
          <div>Surface</div>
        </ContextMenu>
      )

      const alpha = screen.getByRole('menuitem', { name: 'Alpha' })
      alpha.focus()
      expect(alpha).toHaveFocus()
      fireEvent.keyDown(alpha, { key: 'z' })
      expect(screen.getByRole('menuitem', { name: 'Zulu' })).toHaveFocus()
    })

    it('opens on Shift+F10 and moves focus with arrows', async () => {
      render(<Demo />)
      const trigger = screen.getByText('Surface').closest('[data-tiger-context-menu-trigger]')!
      await fireEvent.keyDown(trigger, { key: 'F10', shiftKey: true })
      const wrapper = document.querySelector('[data-tiger-context-menu]')
      expect(wrapper).not.toHaveAttribute('hidden')

      await waitFor(() => expect(screen.getByRole('menuitem', { name: 'Copy' })).toHaveFocus())
      await fireEvent.keyDown(wrapper!, { key: 'ArrowDown' })
      expect(document.activeElement).toHaveTextContent('Delete')
    })

    it('chains submenu click and keydown listeners after internal handling', () => {
      const onClick = vi.fn((event: React.MouseEvent) => event.defaultPrevented)
      const onKeyDown = vi.fn((event: React.KeyboardEvent) => event.defaultPrevented)
      render(
        <Demo
          defaultOpen
          portal={false}
          extra={
            <ContextMenuSub title="More" onClick={onClick} onKeyDown={onKeyDown}>
              <ContextMenuItem>Mail</ContextMenuItem>
            </ContextMenuSub>
          }
        />
      )

      const trigger = screen.getByRole('menuitem', { name: 'More' })
      fireEvent.click(trigger)
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByText('Mail')).toBeInTheDocument()
      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveReturnedWith(true)

      fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveFocus()
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onKeyDown).toHaveReturnedWith(true)
    })

    it('keeps ArrowDown inside an open submenu and opens a nested submenu with ArrowRight and closes it with Escape', async () => {
      render(
        <Demo
          extra={
            <ContextMenuSub title="More">
              <ContextMenuItem>Mail</ContextMenuItem>
              <ContextMenuItem>Link</ContextMenuItem>
            </ContextMenuSub>
          }
        />
      )
      act(() => {
        openMenu()
      })

      const subTrigger = screen.getByRole('menuitem', { name: 'More' })
      expect(subTrigger).toHaveAttribute('aria-expanded', 'false')
      subTrigger.focus()
      await fireEvent.keyDown(subTrigger, { key: 'ArrowRight' })
      expect(subTrigger).toHaveAttribute('aria-expanded', 'true')
      expect(screen.getByText('Mail')).toBeInTheDocument()

      const mail = screen.getByRole('menuitem', { name: 'Mail' })
      mail.focus()
      const popup = document.querySelector('[data-tiger-context-menu-sub]')!
      await fireEvent.keyDown(popup, { key: 'ArrowDown' })
      expect(screen.getByRole('menuitem', { name: 'Link' })).toHaveFocus()
      expect(screen.getByRole('menuitem', { name: 'Copy' })).not.toHaveFocus()

      await fireEvent.keyDown(popup, { key: 'Escape' })
      expect(subTrigger).toHaveAttribute('aria-expanded', 'false')
    })

    it.each([
      ['below', 324],
      ['above', 96]
    ] as const)(
      'keeps a declarative third-level ContextMenuSub visible and focused when its trigger is clipped %s the root menu',
      async (_side, moreTop) => {
        const rootRect = new DOMRect(120, 140, 180, 166)
        const innerRect = new DOMRect(129, 157, 180, 198)
        const subRect = new DOMRect(138, 195, 180, 110)
        const moreRect = new DOMRect(130, moreTop, 178, 32)
        let rootMenu: HTMLElement | null = null
        let innerMenu: HTMLElement | null = null
        const rectSpy = vi
          .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
          .mockImplementation(function (this: HTMLElement) {
            if (this === rootMenu) return rootRect
            if (this === innerMenu) return innerRect
            if (this.hasAttribute('data-tiger-context-menu-sub')) return subRect
            if (this.getAttribute('role') === 'menu') return innerRect
            if (this.tagName === 'BUTTON') {
              if (this.textContent === 'More') return moreRect
              return new DOMRect(121, 157, 178, 32)
            }
            return rootRect
          })
        const origGetComputedStyle = window.getComputedStyle.bind(window)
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
        const origFocus = HTMLElement.prototype.focus
        const focusSpy = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
          this: HTMLElement
        ) {
          if (origGetComputedStyle(this).visibility === 'hidden') return
          origFocus.call(this)
        })

        try {
          render(
            <ContextMenu defaultOpen portal={false}>
              <div>Surface</div>
              <ContextMenuMenu>
                <ContextMenuItem>Copy</ContextMenuItem>
                <ContextMenuSub title="Tools">
                  <ContextMenuItem>Zebra</ContextMenuItem>
                  <ContextMenuItem>Amber</ContextMenuItem>
                  <ContextMenuItem>Samos</ContextMenuItem>
                  <ContextMenuItem>Spin</ContextMenuItem>
                  <ContextMenuItem>Spark</ContextMenuItem>
                  <ContextMenuSub title="More">
                    <ContextMenuItem>Cedar</ContextMenuItem>
                    <ContextMenuItem>Stone</ContextMenuItem>
                  </ContextMenuSub>
                </ContextMenuSub>
              </ContextMenuMenu>
            </ContextMenu>
          )
          rootMenu = screen.getAllByRole('menu')[0]

          const tools = screen.getByRole('menuitem', { name: 'Tools' })
          fireEvent.focus(tools)
          fireEvent.keyDown(tools, { key: 'ArrowRight' })
          await waitFor(() => expect(screen.getByText('Zebra')).toBeInTheDocument())
          innerMenu = screen.getAllByRole('menu')[1]

          const more = screen.getByRole('menuitem', { name: 'More' })
          fireEvent.focus(more)
          fireEvent.keyDown(more, { key: 'ArrowRight' })

          const cedar = screen.getByRole('menuitem', { name: 'Cedar' })
          const popup = cedar.closest('[data-tiger-context-menu-sub]') as HTMLElement
          await waitFor(() => expect(popup.dataset.positioned).toBe('true'))
          await waitFor(() => expect(cedar).toHaveFocus())
          expect(popup.style.visibility).not.toBe('hidden')
          expect(getComputedStyle(popup).visibility).not.toBe('hidden')
          expect(cedar).toHaveFocus()
        } finally {
          rectSpy.mockRestore()
          styleSpy.mockRestore()
          focusSpy.mockRestore()
        }
      }
    )
  })

  describe('a11y', () => {
    it('links aria-controls to the items menu', () => {
      render(
        <ContextMenu defaultOpen items={[{ key: 'action', label: 'Action' }]}>
          <div>Surface</div>
        </ContextMenu>
      )
      const trigger = document.querySelector('[data-tiger-context-menu-trigger]')!
      const controlsId = trigger.getAttribute('aria-controls')!
      expect(controlsId).toBeTruthy()
      expect(document.getElementById(controlsId)).toBe(screen.getByRole('menu'))
    })

    it('exposes menu roles and aria-expanded on the trigger', () => {
      render(<Demo />)
      const trigger = screen.getByText('Surface').closest('[aria-haspopup]')
      expect(trigger).toHaveAttribute('aria-haspopup', 'menu')
      expect(trigger).toHaveAttribute('aria-expanded', 'false')

      act(() => {
        openMenu()
      })
      const controlsId = trigger!.getAttribute('aria-controls')
      expect(controlsId).toBeTruthy()
      const menu = document.querySelector(`[id="${controlsId}"]`)
      expect(menu).toHaveAttribute('role', 'menu')
      expect(document.querySelectorAll(`[id="${controlsId}"]`)).toHaveLength(1)

      const items = screen.getAllByRole('menuitem')
      expect(items.length).toBeGreaterThan(0)
      items.forEach((item) => {
        expect(item).toHaveAttribute('tabindex', '-1')
      })
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(<Demo defaultOpen />)
      await act(async () => {
        await Promise.resolve()
      })
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('className', () => {
    it('merges custom className', () => {
      const { container } = render(<Demo className="my-context-menu" />)
      const root = container.querySelector('.tiger-context-menu')
      expect(root?.className).toContain('my-context-menu')
    })
  })
})
