/**
 * @vitest-environment happy-dom
 */
import { afterEach, describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger
} from '@expcat/tigercat-react/NavigationMenu'
import { expectNoA11yViolations } from '../utils/react'

function Demo(props: React.ComponentProps<typeof NavigationMenu>) {
  return (
    <NavigationMenu delayDuration={0} skipDelayDuration={0} {...props}>
      <NavigationMenuList>
        <NavigationMenuItem value="products">
          <NavigationMenuTrigger>Products</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="/overview">Overview</NavigationMenuLink>
            <NavigationMenuLink href="/disabled" disabled>
              Disabled
            </NavigationMenuLink>
            <NavigationMenuLink href="/pricing">Pricing</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem value="docs">
          <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
          <NavigationMenuContent mega>
            <NavigationMenuLink href="/guide">Guide</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
        <NavigationMenuItem>
          <NavigationMenuLink href="/about">About</NavigationMenuLink>
        </NavigationMenuItem>
      </NavigationMenuList>
    </NavigationMenu>
  )
}

function getPanel(name: 'Products' | 'Docs' = 'Products') {
  const trigger = screen.getByRole('menuitem', { name })
  const controls = trigger.getAttribute('aria-controls')
  if (!controls) {
    return document.querySelector('[data-tiger-navigation-menu-content]')
  }
  return document.getElementById(controls)?.closest('[data-tiger-navigation-menu-content]')
}

describe('NavigationMenu', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('renders a menubar with triggers and a top-level link', () => {
    render(<Demo />)

    expect(screen.getByRole('menubar')).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'Products' })).toBeInTheDocument()
    expect(screen.getByRole('menuitem', { name: 'About' })).toBeInTheDocument()
    expect(screen.getByText('Overview')).toBeInTheDocument()
  })

  it('keeps panels hidden by default', () => {
    render(<Demo />)
    const wrapper = document.querySelector('[data-tiger-navigation-menu-content]')
    expect(wrapper).toHaveAttribute('hidden')
  })

  it('keeps panel styling and item dismissal inside a ConfigProvider outlet', async () => {
    render(
      <ConfigProvider>
        <Demo />
      </ConfigProvider>
    )
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    fireEvent.click(trigger)
    const overview = await screen.findByRole('menuitem', { name: 'Overview' })
    expect(overview).toHaveClass('tiger-dropdown-item', 'w-full')
    fireEvent.click(overview)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
  })

  it('does not open on focus and toggles on click', () => {
    render(<Demo />)
    const trigger = screen.getByRole('menuitem', { name: 'Products' })

    fireEvent.focus(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('data-state', 'open')
    expect(getPanel()).not.toHaveAttribute('hidden')

    fireEvent.click(trigger)
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(getPanel()).toHaveAttribute('hidden')
  })

  it('opens on hover only when openOnHover is set', () => {
    const { rerender } = render(<Demo />)
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    fireEvent.mouseEnter(trigger)
    expect(trigger).toHaveAttribute('data-state', 'closed')

    rerender(<Demo openOnHover />)
    fireEvent.mouseEnter(screen.getByRole('menuitem', { name: 'Products' }))
    expect(screen.getByRole('menuitem', { name: 'Products' })).toHaveAttribute('data-state', 'open')
  })

  it('opens with ArrowDown immediately and restores focus on Escape', async () => {
    render(<Demo />)
    const trigger = screen.getByRole('menuitem', { name: 'Products' })

    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(getPanel()).not.toHaveAttribute('hidden')
    await waitFor(() => {
      expect(document.activeElement).toHaveTextContent('Overview')
    })

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape' })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('keeps the moved tab stop after opening a panel', async () => {
    render(<Demo />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    products.focus()
    fireEvent.keyDown(products, { key: 'ArrowRight' })
    const docs = screen.getByRole('menuitem', { name: 'Docs' })
    expect(docs).toHaveFocus()

    fireEvent.keyDown(docs, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(document.activeElement).toHaveTextContent('Guide')
    })
    expect(docs.tabIndex).toBe(0)
    expect(products.tabIndex).toBe(-1)
  })

  it('uses the committed panel mode when keyboard opening switches mega', async () => {
    function ModeSwitchingDemo({ initialMega }: { initialMega: boolean }) {
      const [mega, setMega] = React.useState(initialMega)
      return (
        <NavigationMenu
          portal={false}
          onValueChange={(value) => {
            if (value != null) setMega((current) => !current)
          }}>
          <NavigationMenuItem value="mode">
            <NavigationMenuTrigger>Mode</NavigationMenuTrigger>
            <NavigationMenuContent mega={mega}>
              <button type="button">Rich control</button>
              <NavigationMenuLink href="#overview">Overview</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenu>
      )
    }

    for (const initialMega of [false, true]) {
      const view = render(<ModeSwitchingDemo initialMega={initialMega} />)
      const trigger = screen.getByRole('menuitem', { name: 'Mode' })
      trigger.focus()
      fireEvent.keyDown(trigger, { key: 'ArrowDown' })

      const expected = initialMega
        ? screen.getByRole('menuitem', { name: 'Overview' })
        : screen.getByRole('button', { name: 'Rich control' })
      await waitFor(() => expect(expected).toHaveFocus())

      fireEvent.keyDown(expected, { key: 'Escape' })
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
      expect(trigger).toHaveFocus()
      view.unmount()
    }
  })

  it('restores focus after repeatedly switching a shared viewport panel', async () => {
    function SharedViewportModeSwitchingDemo() {
      const [mega, setMega] = React.useState(true)
      return (
        <NavigationMenu
          viewport
          onValueChange={(value) => {
            if (value != null) setMega((current) => !current)
          }}>
          <NavigationMenuItem value="mode">
            <NavigationMenuTrigger>Mode</NavigationMenuTrigger>
            <NavigationMenuContent mega={mega}>
              <button type="button">Rich control</button>
              <NavigationMenuLink href="#overview">Overview</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
        </NavigationMenu>
      )
    }

    render(<SharedViewportModeSwitchingDemo />)
    const trigger = screen.getByRole('menuitem', { name: 'Mode' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })

    const overview = screen.getByRole('menuitem', { name: 'Overview' })
    await waitFor(() => expect(overview).toHaveFocus())
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })

    const richControl = screen.getByRole('button', { name: 'Rich control' })
    await waitFor(() => expect(richControl).toHaveFocus())
    fireEvent.keyDown(richControl, { key: 'Escape' })

    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
  })

  it('moves Tab out of the panel to the control after the nav', async () => {
    render(
      <>
        <Demo />
        <button type="button">After</button>
      </>
    )
    const products = screen.getByRole('menuitem', { name: 'Products' })
    fireEvent.click(products)
    fireEvent.keyDown(products, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Overview' })).toHaveFocus()
    })

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Overview' }), { key: 'Tab' })
    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus()
    expect(products).toHaveAttribute('aria-expanded', 'false')
  })

  it('moves across top-level items with arrow keys and Home/End', () => {
    render(<Demo />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    products.focus()
    fireEvent.keyDown(products, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveTextContent('Docs')

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveTextContent('About')

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Home' })
    expect(document.activeElement).toHaveTextContent('Products')

    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'End' })
    expect(document.activeElement).toHaveTextContent('About')
  })

  it('moves focus and the tab stop when top-level links and triggers type a letter prefix', () => {
    render(<Demo />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    const docs = screen.getByRole('menuitem', { name: 'Docs' })
    const about = screen.getByRole('menuitem', { name: 'About' })
    for (const start of [products, about]) {
      for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
        start.focus()
        expect(fireEvent.keyDown(start, { key: 'd', ...modifiers })).toBe(true)
        expect(start).toHaveFocus()
      }
      expect(fireEvent.keyDown(start, { key: 'D', shiftKey: true })).toBe(false)
      expect(docs).toHaveFocus()
      start.focus()
      fireEvent.keyDown(start, { key: 'd' })
      expect(docs).toHaveFocus()
    }
    expect(docs.tabIndex).toBe(0)
    expect(products.tabIndex).toBe(-1)
  })

  it('moves to the visual next item with ArrowLeft when dir is rtl', () => {
    render(
      <div dir="rtl">
        <Demo />
      </div>
    )
    const products = screen.getByRole('menuitem', { name: 'Products' })
    products.focus()
    fireEvent.keyDown(products, { key: 'ArrowLeft' })
    expect(document.activeElement).toHaveTextContent('Docs')
  })

  it('moves ArrowDown one item per key in a two-item panel', async () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0}>
        <NavigationMenuItem value="docs">
          <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink href="#guide">Guide</NavigationMenuLink>
            <NavigationMenuLink href="#api">API</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenu>
    )
    const docs = screen.getByRole('menuitem', { name: 'Docs' })
    docs.focus()
    fireEvent.keyDown(docs, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Guide' })).toHaveFocus()
    })
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Guide' }), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'API' })).toHaveFocus()
  })

  it('skips a disabled panel link when moving with ArrowDown', async () => {
    render(<Demo />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    fireEvent.click(products)
    fireEvent.keyDown(products, { key: 'ArrowDown' })
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Overview' })).toHaveFocus()
    })
    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Overview' }), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Pricing' })).toHaveFocus()
  })

  it('does not treat numeric 1 and string "1" as the same panel', () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0} defaultValue={1}>
        <NavigationMenuItem value="1">
          <NavigationMenuTrigger>One</NavigationMenuTrigger>
          <NavigationMenuContent>
            <NavigationMenuLink>Inside</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenu>
    )
    expect(screen.getByRole('menuitem', { name: 'One' })).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps one tab stop when every item value is numeric', () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0}>
        <NavigationMenuList>
          <NavigationMenuItem value={1}>
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
            <NavigationMenuContent>
              <NavigationMenuLink href="/overview">Overview</NavigationMenuLink>
            </NavigationMenuContent>
          </NavigationMenuItem>
          <NavigationMenuItem value={2}>
            <NavigationMenuTrigger>Docs</NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    )

    expect(screen.getByRole('menuitem', { name: 'Products' }).tabIndex).toBe(0)
    expect(screen.getByRole('menuitem', { name: 'Docs' }).tabIndex).toBe(-1)
  })

  it('targets only the type-matching item for the current indicator', () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0} current={1}>
        <NavigationMenuList>
          <NavigationMenuItem value="1">
            <NavigationMenuTrigger>String one</NavigationMenuTrigger>
          </NavigationMenuItem>
          <NavigationMenuItem value={1}>
            <NavigationMenuTrigger>Number one</NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    )

    screen.getByRole('menuitem', { name: 'String one' }).getBoundingClientRect = () =>
      new DOMRect(0, 0, 10, 32)
    screen.getByRole('menuitem', { name: 'Number one' }).getBoundingClientRect = () =>
      new DOMRect(40, 0, 10, 32)
    screen.getByRole('menubar').getBoundingClientRect = () => new DOMRect(0, 0, 100, 32)
    fireEvent.focus(screen.getByRole('menuitem', { name: 'Number one' }))

    const indicator = document.querySelector('[data-tiger-navigation-indicator]')
    expect(indicator?.style.insetInlineStart).toBe('40px')
  })

  it('paints the current indicator with the same position, height, and color as Vue', () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0} current="products">
        <NavigationMenuList>
          <NavigationMenuItem value="products">
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    )

    const indicator = document.querySelector('[data-tiger-navigation-indicator]')
    expect(indicator).toHaveClass('absolute', 'bottom-0', 'h-0.5', 'bg-[var(--tiger-primary)]')
  })

  it('remeasures a quoted current indicator when geometry changes without rendering', () => {
    render(
      <NavigationMenu delayDuration={0} skipDelayDuration={0} current={'team"blue'}>
        <NavigationMenuList>
          <NavigationMenuItem value={'team"blue'}>
            <NavigationMenuTrigger>Products</NavigationMenuTrigger>
          </NavigationMenuItem>
        </NavigationMenuList>
      </NavigationMenu>
    )

    const item = screen.getByRole('menuitem', { name: 'Products' })
    const list = screen.getByRole('menubar')
    item.getBoundingClientRect = () => new DOMRect(12, 0, 24, 32)
    list.getBoundingClientRect = () => new DOMRect(0, 0, 200, 32)
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })

    const indicator = document.querySelector<HTMLElement>('[data-tiger-navigation-indicator]')
    expect(indicator?.style.insetInlineStart).toBe('12px')
    expect(indicator?.style.inlineSize).toBe('24px')

    item.getBoundingClientRect = () => new DOMRect(48, 0, 36, 32)
    act(() => {
      window.dispatchEvent(new Event('resize'))
    })
    expect(indicator?.style.insetInlineStart).toBe('48px')
    expect(indicator?.style.inlineSize).toBe('36px')
  })

  it('keeps keyboard focus and panel keys inside a shared viewport', async () => {
    render(<Demo viewport />)
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })

    const controlsId = trigger.getAttribute('aria-controls')
    expect(controlsId).toBeTruthy()
    const panel = document.getElementById(controlsId ?? '')
    expect(panel).toHaveAttribute('role', 'menu')
    await waitFor(() => {
      expect(screen.getByRole('menuitem', { name: 'Overview' })).toHaveFocus()
    })

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Overview' }), { key: 'ArrowDown' })
    expect(screen.getByRole('menuitem', { name: 'Pricing' })).toHaveFocus()

    fireEvent.keyDown(screen.getByRole('menuitem', { name: 'Pricing' }), { key: 'Escape' })
    await waitFor(() => {
      expect(trigger).toHaveAttribute('aria-expanded', 'false')
    })
    expect(trigger).toHaveFocus()
  })

  it('reports Escape as prevented to the viewport panel keydown listener', () => {
    const onKeyDown = vi.fn((event: React.KeyboardEvent<HTMLDivElement>) => ({
      defaultPrevented: event.defaultPrevented,
      isDefaultPrevented: event.isDefaultPrevented()
    }))
    render(
      <NavigationMenu viewport defaultValue="products">
        <NavigationMenuItem value="products">
          <NavigationMenuTrigger>Products</NavigationMenuTrigger>
          <NavigationMenuContent onKeyDown={onKeyDown}>
            <NavigationMenuLink href="/overview">Overview</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenu>
    )
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    const link = screen.getByRole('menuitem', { name: 'Overview' })
    link.focus()
    fireEvent.keyDown(link, { key: 'Escape' })

    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(trigger).toHaveFocus()
    expect(onKeyDown).toHaveReturnedWith({ defaultPrevented: true, isDefaultPrevented: true })
  })

  it('chains viewport listeners while preserving hover and focus handling', () => {
    vi.useFakeTimers()
    const onMouseEnter = vi.fn()
    const onMouseLeave = vi.fn()
    const onBlur = vi.fn()
    render(
      <NavigationMenu viewport openOnHover defaultValue="products" skipDelayDuration={200}>
        <NavigationMenuItem value="products">
          <NavigationMenuTrigger>Products</NavigationMenuTrigger>
          <NavigationMenuContent
            onMouseEnter={onMouseEnter}
            onMouseLeave={onMouseLeave}
            onBlur={onBlur}>
            <NavigationMenuLink href="/overview">Overview</NavigationMenuLink>
          </NavigationMenuContent>
        </NavigationMenuItem>
      </NavigationMenu>
    )
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    const panel = screen.getByRole('menu')
    fireEvent.mouseLeave(panel)
    fireEvent.mouseEnter(panel)
    act(() => vi.advanceTimersByTime(200))
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(onMouseEnter).toHaveBeenCalledTimes(1)
    expect(onMouseLeave).toHaveBeenCalledTimes(1)

    fireEvent.mouseLeave(panel)
    act(() => vi.advanceTimersByTime(200))
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(onMouseLeave).toHaveBeenCalledTimes(2)

    fireEvent.click(trigger)
    fireEvent.blur(screen.getByRole('menu'), { relatedTarget: document.body })
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('keeps pointer focus on the trigger so a panel link click can run', () => {
    render(<Demo defaultValue="products" />)
    const overview = screen.getByRole('menuitem', { name: 'Overview' })
    const panelDown = new PointerEvent('pointerdown', { bubbles: true, cancelable: true })
    overview.dispatchEvent(panelDown)
    expect(panelDown.defaultPrevented).toBe(true)

    const about = screen.getByRole('menuitem', { name: 'About' })
    const barDown = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    about.dispatchEvent(barDown)
    expect(barDown.defaultPrevented).toBe(false)
  })

  it('waits one frame before closing when focusout has no relatedTarget', async () => {
    const { container } = render(<Demo defaultValue="products" />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    const overview = screen.getByRole('menuitem', { name: 'Overview' })
    overview.focus()
    products.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    expect(products).toHaveAttribute('aria-expanded', 'true')
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(products).toHaveAttribute('aria-expanded', 'true')

    const outside = document.createElement('button')
    container.appendChild(outside)
    outside.focus()
    products.dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null }))
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(products).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes on item click and Escape', async () => {
    render(<Demo defaultValue="products" />)
    expect(getPanel()).not.toHaveAttribute('hidden')

    fireEvent.click(screen.getByText('Overview'))
    expect(getPanel()).toHaveAttribute('hidden')

    fireEvent.click(screen.getByRole('menuitem', { name: 'Products' }))
    fireEvent.click(screen.getByText('Disabled'))
    expect(getPanel()).not.toHaveAttribute('hidden')

    fireEvent.keyDown(document, { key: 'Escape' })
    expect(getPanel()).toHaveAttribute('hidden')
  })

  it('does not open when disabled, including the top-level link', () => {
    render(<Demo disabled />)
    const trigger = screen.getByRole('menuitem', { name: 'Products' })
    const about = screen.getByRole('menuitem', { name: 'About' })
    fireEvent.click(trigger)
    expect(getPanel()).toHaveAttribute('hidden')
    expect(about).toHaveAttribute('aria-disabled', 'true')
    expect(about).not.toHaveAttribute('href')
    expect(about.tabIndex).toBe(-1)
  })

  it('keeps content closed when the root is disabled and a value already matches an item', () => {
    const { rerender } = render(<Demo disabled defaultValue="products" />)
    expect(getPanel()).toHaveAttribute('hidden')
    expect(screen.getByRole('menuitem', { name: 'Products' })).toHaveAttribute(
      'aria-expanded',
      'false'
    )

    rerender(<Demo disabled value="products" />)
    expect(getPanel()).toHaveAttribute('hidden')
    expect(screen.getByRole('menuitem', { name: 'Products' })).toHaveAttribute(
      'aria-expanded',
      'false'
    )
  })

  it('disables an already open panel link when the root becomes disabled', () => {
    const onClick = vi.fn()
    function OpenDemo(props: React.ComponentProps<typeof NavigationMenu>) {
      return (
        <NavigationMenu delayDuration={0} skipDelayDuration={0} defaultValue="products" {...props}>
          <NavigationMenuList>
            <NavigationMenuItem value="products">
              <NavigationMenuTrigger>Products</NavigationMenuTrigger>
              <NavigationMenuContent>
                <NavigationMenuLink href="/overview" onClick={onClick}>
                  Overview
                </NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      )
    }

    const { rerender } = render(<OpenDemo />)
    const overview = screen.getByRole('menuitem', { name: 'Overview' })
    expect(overview).toHaveAttribute('href', '/overview')
    expect(overview).not.toHaveAttribute('aria-disabled')

    rerender(<OpenDemo disabled />)
    const disabledOverview = screen.getByRole('menuitem', { name: 'Overview', hidden: true })
    expect(disabledOverview).not.toHaveAttribute('href')
    expect(disabledOverview).toHaveAttribute('aria-disabled', 'true')
    fireEvent.click(disabledOverview)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('keeps aria-controls while closed', () => {
    render(<Demo defaultValue="products" />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    expect(products).toHaveAttribute('aria-controls')
    fireEvent.click(screen.getByRole('menuitem', { name: 'About' }))
    expect(products).toHaveAttribute('aria-expanded', 'false')
    expect(products).toHaveAttribute('aria-controls')
    expect(getPanel()).toHaveAttribute('hidden')
  })

  it('does not name the landmark Main by default', () => {
    render(
      <>
        <Demo />
        <Demo />
      </>
    )
    const navs = document.querySelectorAll('[data-tiger-navigation-menu]')
    expect(navs).toHaveLength(2)
    navs.forEach((nav) => {
      expect(nav).not.toHaveAttribute('aria-label', 'Main')
    })
  })

  it('renders open when defaultValue is set', () => {
    render(<Demo defaultValue="products" />)
    expect(getPanel()).not.toHaveAttribute('hidden')
    expect(screen.getByRole('menuitem', { name: 'Products' })).toHaveAttribute(
      'aria-expanded',
      'true'
    )
  })

  it('calls onValueChange and onOpenChange', () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    render(<Demo onValueChange={onValueChange} onOpenChange={onOpenChange} />)
    fireEvent.click(screen.getByRole('menuitem', { name: 'Products' }))
    expect(onValueChange).toHaveBeenCalledWith('products')
    expect(onOpenChange).toHaveBeenCalledWith(true)
  })

  it('does not close on item click when closeOnClick is false', () => {
    render(<Demo defaultValue="products" closeOnClick={false} />)
    fireEvent.click(screen.getByText('Overview'))
    expect(getPanel()).not.toHaveAttribute('hidden')
  })

  it('does not dismiss a later keyboard-opened panel after a pending hover close', () => {
    vi.useFakeTimers()
    render(<Demo openOnHover delayDuration={0} skipDelayDuration={200} />)
    const products = screen.getByRole('menuitem', { name: 'Products' })
    const docs = screen.getByRole('menuitem', { name: 'Docs' })

    fireEvent.mouseEnter(products)
    expect(products).toHaveAttribute('aria-expanded', 'true')

    fireEvent.mouseLeave(products)
    fireEvent.keyDown(docs, { key: 'Enter' })

    act(() => {
      vi.advanceTimersByTime(200)
    })

    expect(docs).toHaveAttribute('aria-expanded', 'true')
    expect(products).toHaveAttribute('aria-expanded', 'false')
    expect(getPanel('Docs')).not.toHaveAttribute('hidden')
  })

  it('closes the open panel when focus leaves the menubar', () => {
    render(
      <>
        <Demo defaultValue="products" />
        <button type="button">Outside</button>
      </>
    )
    const products = screen.getByRole('menuitem', { name: 'Products' })
    const outside = screen.getByRole('button', { name: 'Outside' })
    expect(products).toHaveAttribute('aria-expanded', 'true')

    fireEvent.focusOut(products, { relatedTarget: outside })
    outside.focus()

    expect(outside).toHaveFocus()
    expect(products).toHaveAttribute('aria-expanded', 'false')
    expect(getPanel()).toHaveAttribute('hidden')
  })

  it('moves ArrowDown focus into the matching item panel, not another open panel', async () => {
    render(
      <>
        <Demo defaultValue="products" />
        <Demo />
      </>
    )

    const docsTriggers = screen.getAllByRole('menuitem', { name: 'Docs' })
    const secondDocs = docsTriggers[1]
    secondDocs.focus()
    fireEvent.keyDown(secondDocs, { key: 'ArrowDown' })

    await waitFor(() => {
      expect(document.activeElement).toHaveTextContent('Guide')
    })
    expect(document.activeElement).not.toHaveTextContent('Overview')
    expect(screen.getAllByRole('menuitem', { name: 'Products' })[0]).toHaveAttribute(
      'aria-expanded',
      'true'
    )
  })

  describe('portal', () => {
    it('renders the panel into document.body by default', () => {
      const { container } = render(<Demo defaultValue="products" />)
      const openPanel = document.querySelector('[data-tiger-navigation-menu-content]:not([hidden])')
      expect(openPanel?.closest('[data-tiger-overlay-layer]')?.parentElement).toBe(document.body)
      expect(
        container.querySelector('[data-tiger-navigation-menu-content]:not([hidden])')
      ).toBeNull()
    })

    it('renders the panel in place when portal is false', () => {
      const { container } = render(<Demo defaultValue="products" portal={false} />)
      const wrapper = container.querySelector(
        '.tiger-navigation-menu [data-tiger-navigation-menu-content]'
      )
      expect(wrapper).toBeInTheDocument()
      expect(wrapper).not.toHaveAttribute('hidden')
    })
  })

  describe('a11y', () => {
    it('exposes menubar semantics and a disclosure panel for mega content', () => {
      render(<Demo defaultValue="docs" />)
      expect(screen.getByRole('menubar')).toBeInTheDocument()

      const trigger = screen.getByRole('menuitem', { name: 'Docs' })
      expect(trigger).toHaveAttribute('aria-expanded', 'true')
      const controlsId = trigger.getAttribute('aria-controls')
      expect(controlsId).toBeTruthy()
      const panel = document.querySelector(`[id="${controlsId}"]`)
      expect(panel).not.toHaveAttribute('role', 'menu')
    })

    it('should have no accessibility violations with an open panel', async () => {
      render(<Demo defaultValue="products" aria-label="Site" />)
      const nav = document.querySelector('[data-tiger-navigation-menu]')
      const menu = document.querySelector(
        '[data-tiger-navigation-menu-content]:not([hidden]) [role="menu"]'
      )
      expect(nav).toBeTruthy()
      expect(menu).toBeTruthy()
      await expectNoA11yViolations(nav as HTMLElement)
      await expectNoA11yViolations(menu as HTMLElement)
    })
  })

  describe('className', () => {
    it('merges custom className', () => {
      const { container } = render(<Demo className="my-navigation-menu" />)
      const root = container.querySelector('.tiger-navigation-menu')
      expect(root?.className).toContain('my-navigation-menu')
    })
  })
})
