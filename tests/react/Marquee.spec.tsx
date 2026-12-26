/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useState } from 'react'
import { Marquee } from '@expcat/tigercat-react/Marquee'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { marqueeBaseStyles } from '@expcat/tigercat-core'
import {
  MARQUEE_COPY_INDEX_VAR,
  MARQUEE_DURATION_VAR,
  MARQUEE_INLINE_SIGN_VAR
} from '../../packages/core/src/utils/marquee-utils'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { MockResizeObserver } from '../utils/mock-observers'
import { axe, expectNoA11yViolationsIsolated } from '../utils/react'

function stubReducedMotion(initial: boolean): {
  setMatches: (next: boolean) => void
} {
  let matches = initial
  const listeners = new Set<() => void>()
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      get matches() {
        return matches
      },
      media: query,
      addEventListener: (_type: string, fn: () => void) => listeners.add(fn),
      removeEventListener: (_type: string, fn: () => void) => listeners.delete(fn),
      addListener: (fn: () => void) => listeners.add(fn),
      removeListener: (fn: () => void) => listeners.delete(fn)
    }))
  )
  return {
    setMatches(next: boolean) {
      matches = next
      act(() => {
        listeners.forEach((fn) => fn())
      })
    }
  }
}

function stubRootOverflow(root: HTMLElement, scrollHeight: number, clientHeight = 50): void {
  Object.defineProperties(root, {
    scrollHeight: { configurable: true, get: () => scrollHeight },
    clientHeight: { configurable: true, get: () => clientHeight },
    scrollWidth: { configurable: true, get: () => 120 },
    clientWidth: { configurable: true, get: () => 120 }
  })
}

function getRoot(container: HTMLElement): HTMLElement {
  return container.querySelector('[data-marquee]') as HTMLElement
}

function getTrack(container: HTMLElement): HTMLElement {
  return container.querySelector('[data-marquee-track]') as HTMLElement
}

describe('Marquee', () => {
  describe('Rendering', () => {
    it('duplicates children for a seamless loop without becoming a landmark', () => {
      const { container } = render(
        <Marquee>
          <span>Vue React</span>
        </Marquee>
      )
      const root = getRoot(container)
      expect(root.tagName).toBe('DIV')
      expect(root).not.toHaveAttribute('role')
      expect(root).not.toHaveAttribute('aria-label')
      expect(root).toHaveAttribute('data-marquee-direction', 'start')
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(2)
      expect(root.querySelectorAll('[data-marquee-clone]')).toHaveLength(1)
      const clone = root.querySelector('[data-marquee-clone]')
      expect(clone).toHaveAttribute('aria-hidden', 'true')
      expect(clone).toHaveAttribute('inert')
      expect(clone).toHaveTextContent('Vue React')
    })

    it('copies a child-local update into the inert clone without rerendering Marquee', async () => {
      let updateChild = (): void => {}
      function Child() {
        const [count, setCount] = useState(0)
        updateChild = () => setCount((value) => value + 1)
        return <span>{count}</span>
      }
      const { container } = render(
        <Marquee pauseOnHover={false} pauseOnFocus={false}>
          <Child />
        </Marquee>
      )
      const texts = () =>
        [...container.querySelectorAll('[data-marquee-content]')].map((node) => node.textContent)
      expect(texts()).toEqual(['0', '0'])
      await React.act(async () => {
        updateChild()
      })
      expect(texts()).toEqual(['1', '1'])
    })

    it('keeps nested marquee clones owned by the inner marquee', async () => {
      const { container } = render(
        <Marquee repeat={2}>
          <Marquee repeat={2}>
            <button id="nested-live">A</button>
          </Marquee>
        </Marquee>
      )
      const roots = container.querySelectorAll('[data-marquee]')
      const innerRoot = roots[1] as HTMLElement
      const directClones = (root: HTMLElement) => {
        const track = root.querySelector(':scope > [data-marquee-track]') as HTMLElement
        return Array.from(track.children).filter((el) => el.hasAttribute('data-marquee-clone'))
      }
      expect(directClones(innerRoot)).toHaveLength(1)
      expect(directClones(innerRoot)[0].querySelectorAll('button')).toHaveLength(1)
      expect(directClones(innerRoot)[0].querySelectorAll('[data-marquee]')).toHaveLength(0)

      const liveButton = innerRoot.querySelector('#nested-live') as HTMLButtonElement
      liveButton.firstChild!.textContent = 'B'
      await React.act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 0))
      })

      expect(directClones(innerRoot)[0].querySelectorAll('button')).toHaveLength(1)
      expect(directClones(innerRoot)[0].textContent).toBe('B')
      for (const clone of directClones(getRoot(container))) {
        expect(clone.querySelectorAll('button')).toHaveLength(2)
        expect(clone.textContent).toBe('BB')
      }
      expect(container.querySelectorAll('#nested-live')).toHaveLength(1)
    })

    it('forwards the ref to the root region', () => {
      const rootRef = React.createRef<HTMLDivElement>()
      const { container } = render(
        <Marquee ref={rootRef} id="ticker">
          News
        </Marquee>
      )
      expect(rootRef.current).toBe(getRoot(container))
      expect(getRoot(container).id).toBe('ticker')
    })

    it('renders a single static copy when repeat is 1', () => {
      const { container } = render(<Marquee repeat={1}>Once</Marquee>)
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toBeNull()
      expect(root.className).toContain('tiger-marquee-static')
    })

    it('treats repeat 0 as a single static copy', () => {
      const { container } = render(<Marquee repeat={0}>Once</Marquee>)
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toBeNull()
    })
  })

  describe('direction duration gap', () => {
    it.each(['start', 'end', 'up', 'down'] as const)('renders direction="%s"', (direction) => {
      const { container } = render(<Marquee direction={direction}>{direction}</Marquee>)
      expect(getRoot(container)).toHaveAttribute('data-marquee-direction', direction)
    })

    it('takes vertical clones out of flow so the viewport is the first copy', () => {
      const { container } = render(
        <Marquee direction="up">
          <div style={{ height: 48 }}>A</div>
        </Marquee>
      )
      const root = getRoot(container)
      const first = root.querySelector(
        '[data-marquee-content]:not([data-marquee-clone])'
      ) as HTMLElement
      const clone = root.querySelector('[data-marquee-clone]') as HTMLElement
      expect(root.className).toContain('tiger-marquee-vertical')
      expect(clone.className).toContain('tiger-marquee-clone')
      expect(
        marqueeBaseStyles['.tiger-marquee-vertical > .tiger-marquee-track > .tiger-marquee-clone']
          .position
      ).toBe('absolute')
      expect(clone.style.getPropertyValue(MARQUEE_COPY_INDEX_VAR)).toBe('1')
      const rootHeight = root.getBoundingClientRect().height
      const firstHeight = first.getBoundingClientRect().height
      if (firstHeight > 0 && rootHeight > 0) {
        expect(rootHeight).toBeCloseTo(firstHeight, 0)
        expect(rootHeight).toBeLessThan(firstHeight * 2)
      }
    })

    it('flips the inline motion sign under dir=rtl', () => {
      const { container } = render(
        <div dir="rtl">
          <Marquee>News</Marquee>
        </div>
      )
      const root = getRoot(container)
      const sign = getComputedStyle(root).getPropertyValue(MARQUEE_INLINE_SIGN_VAR).trim()
      if (sign) expect(sign).toBe('-1')
      expect(root.className).toContain('tiger-marquee-horizontal')
      expect(
        marqueeBaseStyles['.tiger-marquee-horizontal > .tiger-marquee-track'].flexDirection
      ).toBe('row')
    })

    it('writes duration and gap onto the track as CSS variables', () => {
      const { container } = render(
        <Marquee duration={8000} gap={24}>
          News
        </Marquee>
      )
      const track = getTrack(container)
      expect(track.style.getPropertyValue(MARQUEE_DURATION_VAR)).toBe('8000ms')
      expect(track.style.getPropertyValue('--tiger-marquee-gap')).toBe('24px')
    })
  })

  describe('pause on hover and focus', () => {
    it('pauses while hovered and resumes on leave', () => {
      const { container } = render(
        <Marquee>
          <span>Ticker</span>
        </Marquee>
      )
      const root = getRoot(container)
      fireEvent.mouseEnter(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      fireEvent.mouseLeave(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('pauses while focus is inside and resumes when it leaves', () => {
      const { container } = render(
        <Marquee>
          <button type="button">Item</button>
        </Marquee>
      )
      const root = getRoot(container)
      const button = screen.getByRole('button', { name: 'Item' })
      fireEvent.focusIn(button)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      fireEvent.focusOut(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('does not pause on hover when pauseOnHover is false', () => {
      const { container } = render(<Marquee pauseOnHover={false}>Live</Marquee>)
      const root = getRoot(container)
      expect(root).toHaveAttribute('data-marquee-pause-on-hover', 'false')
      fireEvent.mouseEnter(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('still pauses on focus when pauseOnHover is false', () => {
      const { container } = render(
        <Marquee pauseOnHover={false}>
          <button type="button">Item</button>
        </Marquee>
      )
      const root = getRoot(container)
      fireEvent.focusIn(screen.getByRole('button', { name: 'Item' }))
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
    })

    it('honors a controlled paused flag', () => {
      const { container, rerender } = render(<Marquee paused>Live</Marquee>)
      const root = getRoot(container)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      fireEvent.mouseLeave(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      rerender(<Marquee paused={false}>Live</Marquee>)
      const next = getRoot(container)
      fireEvent.mouseEnter(next)
      expect(next).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('does not reconnect the observer or deep-copy clones when only paused changes', () => {
      const observeSpy = vi.spyOn(MutationObserver.prototype, 'observe')
      const disconnectSpy = vi.spyOn(MutationObserver.prototype, 'disconnect')
      const cloneSpy = vi.spyOn(Element.prototype, 'cloneNode')
      try {
        const { container, rerender } = render(
          <Marquee repeat={3} paused={false}>
            <span>Live</span>
          </Marquee>
        )
        expect(container.querySelectorAll('[data-marquee-clone]')).toHaveLength(2)
        observeSpy.mockClear()
        disconnectSpy.mockClear()
        cloneSpy.mockClear()

        rerender(
          <Marquee repeat={3} paused>
            <span>Live</span>
          </Marquee>
        )

        expect(getRoot(container)).toHaveAttribute('data-marquee-paused', 'true')
        expect(observeSpy).not.toHaveBeenCalled()
        expect(disconnectSpy).not.toHaveBeenCalled()
        expect(cloneSpy.mock.calls.some(([deep]) => deep)).toBe(false)
      } finally {
        observeSpy.mockRestore()
        disconnectSpy.mockRestore()
        cloneSpy.mockRestore()
      }
    })

    it('does not resume a stale focus pause after pauseOnFocus is turned back on', () => {
      const { container, rerender } = render(
        <Marquee pauseOnFocus>
          <button type="button">Docs</button>
        </Marquee>
      )
      const root = getRoot(container)
      const paused = () => root.getAttribute('data-marquee-paused')
      fireEvent.focusIn(screen.getByRole('button', { name: 'Docs' }))
      expect(paused()).toBe('true')
      rerender(
        <Marquee pauseOnFocus={false}>
          <button type="button">Docs</button>
        </Marquee>
      )
      expect(paused()).toBe('false')
      fireEvent.focusOut(root, { relatedTarget: document.body })
      expect(paused()).toBe('false')
      rerender(
        <Marquee pauseOnFocus>
          <button type="button">Docs</button>
        </Marquee>
      )
      expect(paused()).toBe('false')
    })
  })

  describe('style integration', () => {
    it('merges className and style onto the root', () => {
      const { container } = render(
        <Marquee className="from-prop" style={{ color: 'red' }}>
          K
        </Marquee>
      )
      const root = getRoot(container)
      expect(root.className).toContain('from-prop')
      expect(root.className).toContain('tiger-marquee')
      expect(root.style.color).toBe('red')
    })

    it('becomes a named region only with an explicit accessible name', () => {
      const { container } = render(<Marquee aria-label="Latest headlines">News</Marquee>)
      const root = getRoot(container)
      expect(root).toHaveAttribute('role', 'region')
      expect(root).toHaveAttribute('aria-label', 'Latest headlines')
    })

    it('does not write a default name over aria-labelledby', () => {
      const { container } = render(
        <>
          <span id="ticker-title">Headlines</span>
          <Marquee aria-labelledby="ticker-title">News</Marquee>
        </>
      )
      const root = getRoot(container)
      expect(root).toHaveAttribute('role', 'region')
      expect(root).toHaveAttribute('aria-labelledby', 'ticker-title')
      expect(root).not.toHaveAttribute('aria-label')
    })
  })

  describe('a11y', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
      vi.restoreAllMocks()
    })

    it('adds tabindex=0 only for overflowing reduced-motion text without tabbable children', async () => {
      const motion = stubReducedMotion(false)
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const { container, rerender, unmount } = render(
        <Marquee direction="up">Plain scrolling text</Marquee>
      )
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      expect(root).not.toHaveAttribute('tabindex')

      act(() => {
        motion.setMatches(true)
      })
      expect(root).toHaveAttribute('tabindex', '0')
      expect(root).not.toHaveAttribute('role')
      expect(root).not.toHaveAttribute('aria-label')
      const scanned = await axe(root, { rules: { region: { enabled: false } } })
      expect(scanned.violations.map((v) => v.id)).not.toContain('scrollable-region-focusable')
      await expectNoA11yViolationsIsolated(container)

      // Non-overflowing content in reduced motion stays out of the Tab order.
      stubRootOverflow(root, 40, 50)
      act(() => {
        MockResizeObserver.instances.forEach((instance) => instance.trigger(120, 50))
      })
      expect(root).not.toHaveAttribute('tabindex')

      // Tabbable source children already provide keyboard access.
      stubRootOverflow(root, 200, 50)
      rerender(
        <Marquee direction="up">
          <button type="button">Read more</button>
        </Marquee>
      )
      expect(root).not.toHaveAttribute('tabindex')

      // Explicit user tabIndex wins and is preserved on leaving reduced motion.
      rerender(
        <Marquee direction="up" tabIndex={-1}>
          Plain scrolling text
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '-1')
      act(() => {
        motion.setMatches(false)
      })
      expect(root).toHaveAttribute('tabindex', '-1')

      // Leaving reduced motion removes auto-added tabindex and resets scroll.
      rerender(<Marquee direction="up">Plain scrolling text</Marquee>)
      act(() => {
        motion.setMatches(true)
      })
      expect(root).toHaveAttribute('tabindex', '0')
      root.scrollTop = 80
      act(() => {
        motion.setMatches(false)
      })
      expect(root).not.toHaveAttribute('tabindex')
      expect(root.scrollTop).toBe(0)
      unmount()
    })

    it('preserves late explicit tabIndex and ignores hidden descendants when auto-tabbing', async () => {
      const motion = stubReducedMotion(true)
      const { container, rerender } = render(
        <Marquee direction="up">
          <style>{'.o325-dn{display:none}.o325-vh{visibility:hidden}'}</style>
          Plain text
        </Marquee>
      )
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')

      rerender(
        <Marquee direction="up" tabIndex={0}>
          <style>{'.o325-dn{display:none}.o325-vh{visibility:hidden}'}</style>
          Plain text
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '0')
      motion.setMatches(false)
      expect(root).toHaveAttribute('tabindex', '0')

      motion.setMatches(true)
      for (const style of [{ display: 'none' }, { visibility: 'hidden' }]) {
        rerender(
          <Marquee direction="up">
            <style>{'.o325-dn{display:none}.o325-vh{visibility:hidden}'}</style>
            <button type="button" style={style}>
              Hidden
            </button>
            Plain text
          </Marquee>
        )
        expect(root).toHaveAttribute('tabindex', '0')
      }

      rerender(
        <Marquee direction="up">
          <style>{'.o325-dn{display:none}.o325-vh{visibility:hidden}'}</style>
          <div className="o325-dn">
            <button type="button">Hidden</button>
          </div>
          <div className="o325-vh">
            <button type="button">Also hidden</button>
          </div>
          Plain text
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '0')

      rerender(
        <Marquee direction="up">
          <button type="button">Visible</button>
          Plain text
        </Marquee>
      )
      expect(root).not.toHaveAttribute('tabindex')

      rerender(
        <Marquee direction="up" {...{ tabindex: -1 }}>
          Plain text
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '-1')
      motion.setMatches(false)
      expect(root).toHaveAttribute('tabindex', '-1')
    })

    it('cleans auto-added tabindex after StrictMode replay when leaving reduce or shrinking', () => {
      const motion = stubReducedMotion(true)
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockImplementation(() => 200)
      vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => 50)
      const view = (childHeight: number, tabIndex?: number) => (
        <React.StrictMode>
          <Marquee direction="up" tabIndex={tabIndex}>
            <div style={{ height: childHeight }}>Plain scrolling text</div>
          </Marquee>
        </React.StrictMode>
      )
      const { container, rerender, unmount } = render(view(200))
      const root = getRoot(container)
      expect(root).toHaveAttribute('tabindex', '0')

      motion.setMatches(false)
      expect(root).not.toHaveAttribute('tabindex')

      motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')

      stubRootOverflow(root, 50, 50)
      rerender(view(20))
      expect(root).not.toHaveAttribute('tabindex')

      // Explicit user tabIndex takes over an auto-added value and survives cleanup.
      stubRootOverflow(root, 200, 50)
      motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')
      rerender(view(200, 0))
      expect(root).toHaveAttribute('tabindex', '0')
      motion.setMatches(false)
      expect(root).toHaveAttribute('tabindex', '0')

      rerender(view(200, -1))
      expect(root).toHaveAttribute('tabindex', '-1')
      unmount()
    })

    it('auto-tabs root before contenteditable without explicit tabindex and skips root with tabbable children', async () => {
      const motion = stubReducedMotion(true)
      const user = userEvent.setup()
      const outside = document.createElement('button')
      outside.textContent = 'Outside'
      document.body.appendChild(outside)
      const ceChild = (attrs: Record<string, unknown> = {}) => (
        <div
          contentEditable="true"
          suppressContentEditableWarning
          {...attrs}
          style={{ height: 200 }}>
          Editable ticker text
        </div>
      )
      const { container, rerender, unmount } = render(<Marquee direction="up">{ceChild()}</Marquee>)
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')
      const editor = container.querySelector(
        '[data-marquee-content]:not([data-marquee-clone]) [contenteditable="true"]'
      ) as HTMLElement
      expect(editor).not.toHaveAttribute('tabindex')
      const scanned = await axe(root, { rules: { region: { enabled: false } } })
      expect(scanned.violations.map((v) => v.id)).not.toContain('scrollable-region-focusable')

      outside.focus()
      await user.tab()
      expect(root).toHaveFocus()
      await user.tab()
      expect(editor).toHaveFocus()
      expect(editor).not.toHaveAttribute('tabindex')
      expect(container.querySelectorAll('[contenteditable="true"]')).toHaveLength(2)

      // Leaving reduce removes the auto-added root tabindex.
      act(() => motion.setMatches(false))
      expect(root).not.toHaveAttribute('tabindex')

      act(() => motion.setMatches(true))
      rerender(<Marquee direction="up">{ceChild({ tabIndex: 0 })}</Marquee>)
      expect(root).not.toHaveAttribute('tabindex')
      rerender(
        <Marquee direction="up">
          <button type="button">Native</button>
        </Marquee>
      )
      expect(root).not.toHaveAttribute('tabindex')

      // plaintext-only and nested contenteditable=false without explicit tabindex do not exempt the root.
      rerender(
        <Marquee direction="up">
          <div
            contentEditable="plaintext-only"
            suppressContentEditableWarning
            style={{ height: 200 }}>
            Plaintext ticker
          </div>
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '0')
      rerender(
        <Marquee direction="up">
          <div contentEditable="true" suppressContentEditableWarning style={{ height: 200 }}>
            <span contentEditable="false" suppressContentEditableWarning>
              Nested non-editable
            </span>
          </div>
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '0')
      // Explicit root tabindex is still respected when contenteditable needs scrolling access.
      rerender(
        <Marquee direction="up" tabIndex={-1}>
          {ceChild()}
        </Marquee>
      )
      expect(root).toHaveAttribute('tabindex', '-1')
      unmount()
      outside.remove()
    })

    it('keeps cloned interactive nodes out of the tab order', async () => {
      const { container } = render(
        <Marquee ariaLabel={enUS.marquee?.ariaLabel}>
          <button type="button">Item</button>
        </Marquee>
      )
      const root = getRoot(container)
      expect(root.querySelectorAll('button')).toHaveLength(2)
      expect(screen.getAllByRole('button')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toHaveAttribute('inert')
      expect(screen.getByRole('region')).toHaveAttribute('aria-label', enUS.marquee?.ariaLabel)
      expect(screen.queryByRole('marquee')).not.toBeInTheDocument()
      await expectNoA11yViolationsIsolated(container)
    })

    it('does not take a landmark name from ConfigProvider locale', () => {
      const { container } = render(
        <ConfigProvider locale={zhCN}>
          <Marquee>News</Marquee>
        </ConfigProvider>
      )
      expect(getRoot(container)).not.toHaveAttribute('role')
      expect(screen.queryByRole('region')).not.toBeInTheDocument()
    })

    it('uses an explicit labels.ariaLabel as the landmark name', () => {
      const { container } = render(
        <Marquee labels={{ ariaLabel: zhCN.marquee?.ariaLabel }}>News</Marquee>
      )
      expect(getRoot(container)).toHaveAttribute('aria-label', zhCN.marquee?.ariaLabel)
    })

    it('keeps reduced-motion rules in the stylesheet object and does not write a style tag', () => {
      render(<Marquee>News</Marquee>)
      const reduced = marqueeBaseStyles['@media (prefers-reduced-motion: reduce)']
      expect(reduced['.tiger-marquee > .tiger-marquee-track'].animation).toBe('none')
      expect(reduced['.tiger-marquee .tiger-marquee-clone'].display).toBe('none')
      expect(document.getElementById('tiger-ui-marquee-styles')).toBeNull()
    })
  })

  describe('boundary', () => {
    it('renders an empty looping track when children are empty', () => {
      const { container } = render(<Marquee />)
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(2)
      expect(root.textContent).toBe('')
    })

    it('renders special characters as text, not HTML', () => {
      const { container } = render(<Marquee>{'<script>alert("xss")</script>'}</Marquee>)
      const root = getRoot(container)
      expect(root).toHaveTextContent('<script>alert("xss")</script>')
      expect(root.querySelectorAll('script')).toHaveLength(0)
    })
  })
})
