/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import userEvent from '@testing-library/user-event'
import { Anchor, AnchorLink } from '@expcat/tigercat-react/Anchor'
import { expectNoA11yViolationsIsolated } from '../utils/react'
import { MockIntersectionObserver } from '../utils/mock-observers'

const scrollLockCounts = vi.hoisted(() => ({ create: 0, dispose: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    createProgrammaticScrollLock: (
      ...args: Parameters<typeof actual.createProgrammaticScrollLock>
    ) => {
      scrollLockCounts.create += 1
      const inner = actual.createProgrammaticScrollLock(...args)
      return {
        ...inner,
        dispose: () => {
          scrollLockCounts.dispose += 1
          inner.dispose()
        }
      }
    }
  }
})

const makeEl = (tag: string, css: string) => {
  const el = document.createElement(tag)
  el.style.cssText = css
  document.body.appendChild(el)
  return el
}
const trackListeners = (target: EventTarget) => {
  const add = vi.spyOn(target, 'addEventListener')
  const remove = vi.spyOn(target, 'removeEventListener')
  const count = (spy: typeof add, type: string) =>
    spy.mock.calls.filter(([name]) => name === type).length
  return {
    net: (type: string) => count(add, type) - count(remove, type),
    restore: () => {
      add.mockRestore()
      remove.mockRestore()
    }
  }
}
describe('Anchor', () => {
  let scrollContainer: HTMLDivElement

  beforeEach(() => {
    scrollContainer = document.createElement('div')
    scrollContainer.style.height = '200px'
    scrollContainer.style.overflow = 'auto'
    scrollContainer.innerHTML = `
      <div style="height: 2000px">
        <div id="section1" style="margin-top: 100px">Content 1</div>
        <div id="section2" style="margin-top: 500px">Content 2</div>
      </div>
    `
    document.body.appendChild(scrollContainer)
  })

  afterEach(() => {
    document.body.removeChild(scrollContainer)
  })

  describe('Rendering', () => {
    it('lets keyboard navigation be cancelled and synchronizes an external tab without remounting', async () => {
      const scroll = vi.spyOn(scrollContainer, 'scrollTo')
      const replace = vi.spyOn(window.history, 'replaceState')
      function Harness() {
        const [active, setActive] = React.useState('#section1')
        return (
          <>
            <button onClick={() => setActive('#section2')}>External tab</button>
            <Anchor
              affix={false}
              getContainer={() => scrollContainer}
              getCurrentAnchor={() => active}
              onClick={(event, href) => {
                event.preventDefault()
                setActive(href)
              }}>
              <AnchorLink href="#section1" title="Overview" />
              <AnchorLink href="#section2" title="Members" />
              <AnchorLink href="#not-mounted" title="Activity" />
            </Anchor>
          </>
        )
      }
      render(<Harness />)
      const members = screen.getByRole('link', { name: 'Members' })
      await userEvent.click(screen.getByRole('button', { name: 'External tab' }))
      expect(members).toHaveAttribute('aria-current', 'location')
      const activity = screen.getByRole('link', { name: 'Activity' })
      for (const link of [members, activity]) {
        link.focus()
        await userEvent.keyboard('{Enter}')
        expect(link).toHaveFocus()
        expect(link).toHaveAttribute('aria-current', 'location')
      }
      expect(screen.getByRole('link', { name: 'Members' })).toBe(members)
      expect(scroll).not.toHaveBeenCalled()
      expect(replace).not.toHaveBeenCalled()
      scroll.mockRestore()
      replace.mockRestore()
    })
    it('should render with default props', () => {
      const { container } = render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )

      expect(screen.getByText('Link 1')).toBeInTheDocument()
      expect(screen.getByText('Link 2')).toBeInTheDocument()
      expect(screen.getByRole('navigation')).toHaveClass('relative')
    })

    it('does not use a naked fixed class for default affix', () => {
      render(
        <Anchor affix getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      expect(screen.getByRole('navigation')).not.toHaveClass('fixed')
    })

    it('should not render with affix class when affix is false', () => {
      render(
        <Anchor affix={false} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      expect(screen.getByRole('navigation')).not.toHaveClass('fixed')
    })

    it('should render with vertical direction by default', () => {
      render(
        <Anchor getContainer={() => scrollContainer} affix={false}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      const linkList = screen.getByRole('navigation').querySelector('ul')
      expect(linkList).toHaveClass('ps-4')
      expect(linkList).toHaveClass('space-y-2')
    })

    it('should render with horizontal direction', () => {
      render(
        <Anchor orientation="horizontal" getContainer={() => scrollContainer} affix={false}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      const linkList = screen.getByRole('navigation').querySelector('ul')
      expect(linkList).toHaveClass('flex')
      expect(linkList).toHaveClass('gap-x-4')
    })

    it('should apply custom className', () => {
      render(
        <Anchor className="custom-class" getContainer={() => scrollContainer} affix={false}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      expect(screen.getByRole('navigation')).toHaveClass('custom-class')
    })
  })

  describe('AnchorLink', () => {
    it('should render link with title prop', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="My Title" />
        </Anchor>
      )

      const link = screen.getByText('My Title')
      expect(link).toBeInTheDocument()
      expect(link.tagName).toBe('A')
    })

    it('should render link with children content', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1">
            <span>Custom Content</span>
          </AnchorLink>
        </Anchor>
      )

      expect(screen.getByText('Custom Content')).toBeInTheDocument()
    })

    it('should have correct href attribute', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#my-section" title="Link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('href', '#my-section')
    })

    it('should have data-anchor-href attribute', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#my-section" title="Link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('data-anchor-href', '#my-section')
    })

    it.each([
      ['_blank', 'nofollow noopener noreferrer'],
      ['_self', 'nofollow']
    ])('preserves caller rel and secures target %s', (target, rel) => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" target={target} rel="nofollow" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      expect(link).toHaveAttribute('target', target)
      expect(link).toHaveAttribute('rel', rel)
    })

    it('should apply custom className', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" className="my-link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      expect(link).toHaveClass('my-link')
    })
  })

  describe('Events', () => {
    it('should call onClick when link is clicked', async () => {
      const onClick = vi.fn()

      render(
        <Anchor onClick={onClick} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      await fireEvent.click(link)

      expect(onClick).toHaveBeenCalledTimes(1)
      expect(onClick).toHaveBeenCalledWith(expect.any(Object), '#section1')
    })

    it('emits onChange safely when the consumer updates state', async () => {
      const onChange = vi.fn()
      const consoleError = vi.spyOn(console, 'error')
      function Harness() {
        const [active, setActive] = React.useState('')
        return (
          <>
            <output>{active}</output>
            <Anchor
              affix={false}
              onChange={(href) => {
                setActive(href)
                onChange(href)
              }}
              getContainer={() => scrollContainer}>
              <AnchorLink href="#section1" title="Link 1" />
              <AnchorLink href="#section2" title="Link 2" />
            </Anchor>
          </>
        )
      }

      try {
        render(
          <React.StrictMode>
            <Harness />
          </React.StrictMode>
        )
        for (const [name, href] of [
          ['Link 2', '#section2'],
          ['Link 1', '#section1']
        ]) {
          onChange.mockClear()
          await fireEvent.click(screen.getByText(name))
          expect(onChange).toHaveBeenCalledExactlyOnceWith(href)
          expect(screen.getByRole('status')).toHaveTextContent(href)
          expect(screen.getByText(name)).toHaveAttribute('aria-current', 'location')
          await fireEvent.click(screen.getByText(name))
          expect(onChange).toHaveBeenCalledTimes(1)
        }
        expect(consoleError.mock.calls.flat().join(' ')).not.toContain('Cannot update a component')
      } finally {
        consoleError.mockRestore()
      }
    })

    it('does not preventDefault on ctrl+click', async () => {
      render(
        <Anchor affix={false} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')
      await act(async () => {
        link.dispatchEvent(event)
      })
      expect(preventDefaultSpy).not.toHaveBeenCalled()
    })

    it('should prevent default behavior on link click', async () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" />
        </Anchor>
      )

      const link = screen.getByText('Link')
      const event = new MouseEvent('click', { bubbles: true, cancelable: true })
      const preventDefaultSpy = vi.spyOn(event, 'preventDefault')

      await act(async () => {
        link.dispatchEvent(event)
      })

      expect(preventDefaultSpy).toHaveBeenCalled()
    })
  })

  describe('Ink Indicator', () => {
    it('positions horizontal ink from the right edge in RTL', async () => {
      render(
        <Anchor
          affix={false}
          orientation="horizontal"
          style={{ direction: 'rtl' }}
          getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )
      const nav = screen.getByRole('navigation')
      const link = screen.getByRole('link', { name: 'Link 2' })
      vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 300, 40))
      vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 100, 40))

      await fireEvent.click(link)

      expect(link).toHaveAttribute('aria-current', 'location')
      expect(nav.querySelector('div > div')).toHaveStyle({
        insetInlineStart: '0px',
        width: '100px'
      })
    })

    it('restores horizontal ink geometry when showInkInFixed is re-enabled', async () => {
      const props = {
        affix: true,
        orientation: 'horizontal' as const,
        getContainer: () => scrollContainer
      }
      const children = (
        <>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </>
      )
      const { rerender } = render(
        <Anchor {...props} showInkInFixed>
          {children}
        </Anchor>
      )
      const nav = screen.getByRole('navigation')
      const link = screen.getByRole('link', { name: 'Link 2' })
      vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 300, 40))
      vi.spyOn(link, 'getBoundingClientRect').mockReturnValue(new DOMRect(300, 0, 100, 40))
      await fireEvent.click(link)
      const expectedStyle = { insetInlineStart: '200px', width: '100px' }
      expect(nav.querySelector('div > div')).toHaveStyle(expectedStyle)

      rerender(
        <Anchor {...props} showInkInFixed={false}>
          {children}
        </Anchor>
      )
      expect(nav.querySelector('div > div')).not.toBeInTheDocument()
      rerender(
        <Anchor {...props} showInkInFixed>
          {children}
        </Anchor>
      )

      expect(link).toHaveAttribute('aria-current', 'location')
      expect(nav.querySelector('div > div')).toHaveStyle(expectedStyle)
    })

    it('should show ink indicator when affix is false', () => {
      const { container } = render(
        <Anchor affix={false} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      // Ink container should be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).toBeInTheDocument()
    })

    it('should not show ink indicator when affix is true and showInkInFixed is false', () => {
      const { container } = render(
        <Anchor affix showInkInFixed={false} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      // Ink container should not be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).not.toBeInTheDocument()
    })

    it('should show ink indicator when affix is true and showInkInFixed is true', () => {
      const { container } = render(
        <Anchor affix showInkInFixed getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
        </Anchor>
      )

      // Ink container should be present
      const inkContainer = container.querySelector('[class*="--tiger-border"]')
      expect(inkContainer).toBeInTheDocument()
    })
  })

  describe('Props', () => {
    it('should use custom getContainer', async () => {
      const customContainer = document.createElement('div')
      const getContainer = vi.fn(() => customContainer)

      render(
        <Anchor getContainer={getContainer}>
          <AnchorLink href="#section1" title="Link" />
        </Anchor>
      )

      await waitFor(() => {
        expect(getContainer).toHaveBeenCalled()
      })
    })

    it('should call onChange when active link is detected on scroll', async () => {
      const onChange = vi.fn()

      render(
        <Anchor onChange={onChange} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )

      // The scroll handler fires on mount and should detect the initial active link
      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })
  })

  describe('Accessibility', () => {
    it('should render links as anchor elements', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )

      const links = screen.getAllByRole('link')
      expect(links).toHaveLength(2)
    })

    it('should have correct link text', () => {
      render(
        <Anchor getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Go to Section" />
        </Anchor>
      )

      const link = screen.getByRole('link', { name: 'Go to Section' })
      expect(link).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(
        <Anchor affix={false} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )
      expect(screen.getByRole('navigation')).toBeInTheDocument()
      await expectNoA11yViolationsIsolated(container)
    })
  })

  describe('Context', () => {
    it('should provide context to AnchorLink children', () => {
      render(
        <Anchor orientation="horizontal" getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link" />
        </Anchor>
      )

      // Link should render properly when context is provided
      expect(screen.getByText('Link')).toBeInTheDocument()
    })
  })

  describe('Click lock', () => {
    beforeEach(() => {
      MockIntersectionObserver.reset()
      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver)
      const first = document.getElementById('section1')
      const last = document.getElementById('section2')
      vi.spyOn(first as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 0, 100, 40)
      )
      vi.spyOn(last as HTMLElement, 'getBoundingClientRect').mockReturnValue(
        new DOMRect(0, 800, 100, 40)
      )
    })

    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('keeps the clicked last link active while a first-href IO update fires', async () => {
      const onChange = vi.fn()
      render(
        <Anchor affix={false} onChange={onChange} getContainer={() => scrollContainer}>
          <AnchorLink href="#section1" title="Link 1" />
          <AnchorLink href="#section2" title="Link 2" />
        </Anchor>
      )

      await waitFor(() => {
        expect(MockIntersectionObserver.instances.length).toBeGreaterThan(0)
      })

      await fireEvent.click(screen.getByText('Link 2'))
      expect(screen.getByText('Link 2')).toHaveClass('font-medium')
      expect(screen.getByText('Link 1')).not.toHaveClass('font-medium')
      const changeCallsAfterClick = onChange.mock.calls.length

      const observer = MockIntersectionObserver.instances.at(-1)
      await act(async () => {
        observer?.trigger([
          {
            target: document.getElementById('section1') as Element,
            isIntersecting: true
          },
          {
            target: document.getElementById('section2') as Element,
            isIntersecting: true
          }
        ])
      })

      expect(screen.getByText('Link 2')).toHaveClass('font-medium')
      expect(screen.getByText('Link 1')).not.toHaveClass('font-medium')
      expect(onChange.mock.calls.length).toBe(changeCallsAfterClick)
    })
  })

  it('migrates on updates when a stable getContainer getter or ancestor overflow changes, never without render', async () => {
    const outerA = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const outerB = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    const bpOuter = makeEl('div', 'width:300px;height:200px;overflow-y:auto')
    let current = outerA
    const stableGetter = () => current
    const ta = trackListeners(outerA)
    const tb = trackListeners(outerB)
    const tbp = trackListeners(bpOuter)
    const tw = trackListeners(window)
    const links = <AnchorLink href="#section1" title="One" />
    try {
      const { rerender, unmount } = render(
        <Anchor affix={false} getContainer={stableGetter}>
          {links}
        </Anchor>
      )
      await waitFor(() => expect(ta.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      current = outerB
      await new Promise((r) => setTimeout(r, 30))
      expect(ta.net('scroll')).toBe(1)
      expect(tb.net('scroll')).toBe(0)
      rerender(
        <Anchor affix={false} getContainer={stableGetter} className="tick-1">
          {links}
        </Anchor>
      )
      expect(tb.net('scroll')).toBe(1)
      expect(ta.net('scroll')).toBe(0)
      unmount()
      expect(tb.net('scroll')).toBe(0)

      const mountHost = document.createElement('div')
      bpOuter.appendChild(mountHost)
      const bpRender = render(<Anchor affix={false}>{links}</Anchor>, { container: mountHost })
      await waitFor(() => expect(tbp.net('scroll')).toBe(1))
      await new Promise((r) => setTimeout(r, 20))
      bpOuter.style.overflowY = 'visible'
      await new Promise((r) => setTimeout(r, 30))
      expect(tbp.net('scroll')).toBe(1)
      bpRender.rerender(
        <Anchor affix={false} className="bp-tick">
          {links}
        </Anchor>
      )
      expect(tbp.net('scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(1)
      bpRender.unmount()
      expect(tw.net('scroll')).toBe(0)
    } finally {
      ta.restore()
      tb.restore()
      tbp.restore()
      tw.restore()
      outerA.remove()
      outerB.remove()
      bpOuter.remove()
    }
  })

  it('binds an implicit overflow ancestor once on mount and unbinds it symmetrically', async () => {
    const outer = makeEl('div', 'width:400px;height:300px;overflow:auto')
    const mountHost = document.createElement('div')
    outer.appendChild(mountHost)
    const tw = trackListeners(window)
    const adds = vi.spyOn(outer, 'addEventListener')
    const rems = vi.spyOn(outer, 'removeEventListener')
    const countType = (spy: typeof adds, type: string) =>
      spy.mock.calls.filter(([name]) => name === type).length
    try {
      const { rerender, unmount } = render(
        <Anchor affix={false}>
          <AnchorLink href="#section1" title="One" />
          <AnchorLink href="#section2" title="Two" />
        </Anchor>,
        { container: mountHost }
      )
      await new Promise((r) => setTimeout(r, 30))
      expect(countType(adds, 'scroll')).toBe(1)
      expect(countType(rems, 'scroll')).toBe(0)
      expect(tw.net('scroll')).toBe(0)

      rerender(
        <Anchor affix={false} className="tick">
          <AnchorLink href="#section1" title="One" />
          <AnchorLink href="#section2" title="Two" />
        </Anchor>
      )
      await new Promise((r) => setTimeout(r, 20))
      expect(countType(adds, 'scroll')).toBe(1)
      expect(countType(rems, 'scroll')).toBe(0)

      unmount()
      expect(countType(rems, 'scroll')).toBe(1)
      expect(tw.net('scroll')).toBe(0)
    } finally {
      adds.mockRestore()
      rems.mockRestore()
      tw.restore()
      outer.remove()
    }
  })

  it('creates the programmatic scroll lock once on demand across rerenders and disposes it on unmount', () => {
    scrollLockCounts.create = 0
    scrollLockCounts.dispose = 0
    const getContainer = () => scrollContainer
    const links = [
      <AnchorLink key="1" href="#section1" title="One" />,
      <AnchorLink key="2" href="#section2" title="Two" />
    ]
    const view = render(
      <Anchor affix={false} getContainer={getContainer}>
        {links}
      </Anchor>
    )
    expect(scrollLockCounts.create).toBe(0)
    for (let i = 1; i <= 5; i++) {
      view.rerender(
        <Anchor affix={false} getContainer={getContainer} data-tick={i}>
          {links}
        </Anchor>
      )
    }
    expect(scrollLockCounts.create).toBe(0)
    fireEvent.click(screen.getByText('Two'))
    expect(scrollLockCounts.create).toBe(1)
    for (let i = 6; i <= 10; i++) {
      view.rerender(
        <Anchor affix={false} getContainer={getContainer} data-tick={i}>
          {links}
        </Anchor>
      )
    }
    expect(scrollLockCounts.create).toBe(1)
    expect(scrollLockCounts.dispose).toBe(0)
    view.unmount()
    expect(scrollLockCounts.dispose).toBe(1)
  })
})
