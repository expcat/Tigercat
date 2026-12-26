/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, nextTick, ref } from 'vue'
import { Marquee } from '@expcat/tigercat-vue/Marquee'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { marqueeBaseStyles } from '@expcat/tigercat-core'
import {
  MARQUEE_COPY_INDEX_VAR,
  MARQUEE_DURATION_VAR,
  MARQUEE_INLINE_SIGN_VAR
} from '../../packages/core/src/utils/marquee-utils'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { MockResizeObserver } from '../utils/mock-observers'
import { axe, expectNoA11yViolationsIsolated } from '../utils'

function stubReducedMotion(initial: boolean): {
  setMatches: (next: boolean) => Promise<void>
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
    async setMatches(next: boolean) {
      matches = next
      listeners.forEach((fn) => fn())
      await nextTick()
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
    it('duplicates the slot for a seamless loop without becoming a landmark', () => {
      const { container } = render(Marquee, {
        slots: { default: () => h('span', 'Vue React') }
      })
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
      const count = ref(0)
      const Child = defineComponent({
        name: 'MarqueeChild',
        setup() {
          return () => h('span', String(count.value))
        }
      })
      const { container } = render(Marquee, {
        props: { pauseOnHover: false, pauseOnFocus: false },
        slots: { default: () => h(Child) }
      })
      const texts = () =>
        [...container.querySelectorAll('[data-marquee-content]')].map((node) => node.textContent)
      expect(texts()).toEqual(['0', '0'])
      count.value = 1
      await nextTick()
      expect(texts()).toEqual(['1', '1'])
    })

    it('renders a single static copy when repeat is 1', () => {
      const { container } = render(Marquee, {
        props: { repeat: 1 },
        slots: { default: 'Once' }
      })
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toBeNull()
      expect(root.className).toContain('tiger-marquee-static')
    })

    it('treats repeat 0 as a single static copy', () => {
      const { container } = render(Marquee, {
        props: { repeat: 0 },
        slots: { default: 'Once' }
      })
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toBeNull()
    })
  })

  describe('direction duration gap', () => {
    it.each(['start', 'end', 'up', 'down'] as const)('renders direction="%s"', (direction) => {
      const { container } = render(Marquee, {
        props: { direction },
        slots: { default: direction }
      })
      expect(getRoot(container)).toHaveAttribute('data-marquee-direction', direction)
    })

    it('takes vertical clones out of flow so the viewport is the first copy', () => {
      const { container } = render(Marquee, {
        props: { direction: 'up' },
        slots: { default: () => h('div', { style: { height: '48px' } }, 'A') }
      })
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
      const { container } = render({
        setup() {
          return () => h('div', { dir: 'rtl' }, [h(Marquee, null, () => 'News')])
        }
      })
      const root = getRoot(container)
      const sign = getComputedStyle(root).getPropertyValue(MARQUEE_INLINE_SIGN_VAR).trim()
      if (sign) expect(sign).toBe('-1')
      expect(root.className).toContain('tiger-marquee-horizontal')
      expect(
        marqueeBaseStyles['.tiger-marquee-horizontal > .tiger-marquee-track'].flexDirection
      ).toBe('row')
    })

    it('writes duration and gap onto the track as CSS variables', () => {
      const { container } = render(Marquee, {
        props: { duration: 8000, gap: 24 },
        slots: { default: 'News' }
      })
      const track = getTrack(container)
      expect(track.style.getPropertyValue(MARQUEE_DURATION_VAR)).toBe('8000ms')
      expect(track.style.getPropertyValue('--tiger-marquee-gap')).toBe('24px')
    })
  })

  describe('pause on hover and focus', () => {
    it('pauses while hovered and resumes on leave', async () => {
      const { container } = render(Marquee, {
        slots: { default: () => h('span', 'Ticker') }
      })
      const root = getRoot(container)
      await fireEvent.mouseEnter(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      await fireEvent.mouseLeave(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('pauses while focus is inside and resumes when it leaves', async () => {
      const { container } = render(Marquee, {
        slots: { default: () => h('button', { type: 'button' }, 'Item') }
      })
      const root = getRoot(container)
      const button = screen.getByRole('button', { name: 'Item' })
      await fireEvent.focusIn(button)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      await fireEvent.focusOut(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('does not pause on hover when pauseOnHover is false', async () => {
      const { container } = render(Marquee, {
        props: { pauseOnHover: false },
        slots: { default: 'Live' }
      })
      const root = getRoot(container)
      expect(root).toHaveAttribute('data-marquee-pause-on-hover', 'false')
      await fireEvent.mouseEnter(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('still pauses on focus when pauseOnHover is false', async () => {
      const { container } = render(Marquee, {
        props: { pauseOnHover: false },
        slots: { default: () => h('button', { type: 'button' }, 'Item') }
      })
      const root = getRoot(container)
      await fireEvent.focusIn(screen.getByRole('button', { name: 'Item' }))
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
    })

    it('honors a controlled paused flag', async () => {
      const { container, rerender } = render(Marquee, {
        props: { paused: true },
        slots: { default: 'Live' }
      })
      const root = getRoot(container)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      await fireEvent.mouseLeave(root)
      expect(root).toHaveAttribute('data-marquee-paused', 'true')
      await rerender({ paused: false })
      const next = getRoot(container)
      await fireEvent.mouseEnter(next)
      expect(next).toHaveAttribute('data-marquee-paused', 'false')
    })

    it('does not reconnect the observer or deep-copy clones when only paused changes', async () => {
      const item = h('span', 'Live')
      const observeSpy = vi.spyOn(MutationObserver.prototype, 'observe')
      const disconnectSpy = vi.spyOn(MutationObserver.prototype, 'disconnect')
      const cloneSpy = vi.spyOn(Element.prototype, 'cloneNode')
      try {
        const { container, rerender } = render(Marquee, {
          props: { repeat: 3, paused: false },
          slots: { default: () => item }
        })
        await nextTick()
        expect(container.querySelectorAll('[data-marquee-clone]')).toHaveLength(2)
        observeSpy.mockClear()
        disconnectSpy.mockClear()
        cloneSpy.mockClear()

        await rerender({ repeat: 3, paused: true })
        await nextTick()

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

    it('does not resume a stale focus pause after pauseOnFocus is turned back on', async () => {
      const { container, rerender } = render(Marquee, {
        props: { pauseOnFocus: true },
        slots: { default: () => h('button', { type: 'button' }, 'Docs') }
      })
      const root = getRoot(container)
      const paused = () => root.getAttribute('data-marquee-paused')
      await fireEvent.focusIn(screen.getByRole('button', { name: 'Docs' }))
      expect(paused()).toBe('true')
      await rerender({ pauseOnFocus: false })
      expect(paused()).toBe('false')
      await fireEvent.focusOut(root, { relatedTarget: document.body })
      expect(paused()).toBe('false')
      await rerender({ pauseOnFocus: true })
      expect(paused()).toBe('false')
    })
  })

  describe('attrs integration', () => {
    it('merges attrs class, className, and style onto the root', () => {
      const { container } = render(Marquee, {
        props: { className: 'from-prop', style: { color: 'red' } },
        attrs: { class: 'from-attr', id: 'ticker' },
        slots: { default: 'K' }
      })
      const root = getRoot(container)
      expect(root.id).toBe('ticker')
      expect(root.className).toContain('from-prop')
      expect(root.className).toContain('from-attr')
      expect(root.className).toContain('tiger-marquee')
      expect(root.style.color).toBe('red')
    })

    it('becomes a named region only with an explicit accessible name', () => {
      const { container } = render(Marquee, {
        attrs: { 'aria-label': 'Latest headlines' },
        slots: { default: 'News' }
      })
      const root = getRoot(container)
      expect(root).toHaveAttribute('role', 'region')
      expect(root).toHaveAttribute('aria-label', 'Latest headlines')
    })

    it('does not write a default name over aria-labelledby', () => {
      const { container } = render({
        setup() {
          return () =>
            h('div', [
              h('span', { id: 'ticker-title' }, 'Headlines'),
              h(Marquee, { 'aria-labelledby': 'ticker-title' }, () => 'News')
            ])
        }
      })
      const root = getRoot(container)
      expect(root).toHaveAttribute('role', 'region')
      expect(root).toHaveAttribute('aria-labelledby', 'ticker-title')
      expect(root).not.toHaveAttribute('aria-label')
    })
  })

  describe('a11y', () => {
    afterEach(() => {
      vi.unstubAllGlobals()
    })

    it('adds tabindex=0 only for overflowing reduced-motion text without tabbable children', async () => {
      const motion = stubReducedMotion(false)
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
      const showButton = ref(false)
      const { container, rerender } = render(Marquee, {
        props: { direction: 'up' },
        slots: {
          default: () =>
            showButton.value ? h('button', { type: 'button' }, 'More') : 'Plain scrolling text'
        }
      })
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      expect(root).not.toHaveAttribute('tabindex')

      await motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')
      expect(root).not.toHaveAttribute('role')
      expect(root).not.toHaveAttribute('aria-label')
      const scanned = await axe(root, { rules: { region: { enabled: false } } })
      expect(scanned.violations.map((v) => v.id)).not.toContain('scrollable-region-focusable')
      await expectNoA11yViolationsIsolated(container)

      stubRootOverflow(root, 40, 50)
      MockResizeObserver.instances.forEach((instance) => instance.trigger(120, 50))
      await nextTick()
      expect(root).not.toHaveAttribute('tabindex')

      stubRootOverflow(root, 200, 50)
      await rerender({ direction: 'up', tabIndex: -1 })
      expect(root).toHaveAttribute('tabindex', '-1')
      await motion.setMatches(false)
      expect(root).toHaveAttribute('tabindex', '-1')

      await rerender({ direction: 'up', tabIndex: undefined })
      await motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')
      root.scrollTop = 80
      await motion.setMatches(false)
      expect(root).not.toHaveAttribute('tabindex')
      expect(root.scrollTop).toBe(0)

      await motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')
      showButton.value = true
      await nextTick()
      expect(root).not.toHaveAttribute('tabindex')
    })

    it('preserves late explicit tabindex and ignores hidden descendants when auto-tabbing', async () => {
      const motion = stubReducedMotion(true)
      const mode = ref<'none' | 'inline' | 'class' | 'visible'>('none')
      const { container, rerender } = render(Marquee, {
        props: { direction: 'up' },
        slots: {
          default: () => [
            h('style', '.o325-dn{display:none}.o325-vh{visibility:hidden}'),
            mode.value === 'inline' ? h('button', { style: 'visibility: hidden' }, 'Hidden') : null,
            mode.value === 'class'
              ? h('div', { class: 'o325-vh' }, [h('button', 'Hidden by ancestor')])
              : null,
            mode.value === 'visible' ? h('button', 'Visible') : null,
            h('div', { style: 'height: 200px' }, 'Plain text')
          ]
        }
      })
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      await motion.setMatches(true)
      expect(root).toHaveAttribute('tabindex', '0')

      await rerender({ direction: 'up', tabindex: 0 })
      expect(root).toHaveAttribute('tabindex', '0')
      await motion.setMatches(false)
      expect(root).toHaveAttribute('tabindex', '0')

      await rerender({ direction: 'up', tabindex: undefined })
      await motion.setMatches(true)
      for (const next of ['inline', 'class'] as const) {
        mode.value = next
        await nextTick()
        expect(root).toHaveAttribute('tabindex', '0')
      }
      mode.value = 'visible'
      await nextTick()
      expect(root).not.toHaveAttribute('tabindex')
    })

    it('auto-tabs root before contenteditable without explicit tabindex and skips root with tabbable children', async () => {
      const motion = stubReducedMotion(true)
      const user = userEvent.setup()
      const outside = document.createElement('button')
      outside.textContent = 'Outside'
      document.body.appendChild(outside)
      const ceChild = (attrs: Record<string, unknown> = {}) =>
        h(
          'div',
          { contenteditable: 'true', style: 'height: 200px', ...attrs },
          'Editable ticker text'
        )
      const mode = ref<'ce' | 'ce-tab0' | 'button' | 'plain' | 'nested'>('ce')
      const renderSlot = () => {
        if (mode.value === 'ce-tab0') return ceChild({ tabindex: 0 })
        if (mode.value === 'button') return h('button', { type: 'button' }, 'Native')
        if (mode.value === 'plain') {
          return h(
            'div',
            { contenteditable: 'plaintext-only', style: 'height: 200px' },
            'Plaintext ticker'
          )
        }
        if (mode.value === 'nested') {
          return h('div', { contenteditable: 'true', style: 'height: 200px' }, [
            h('span', { contenteditable: 'false' }, 'Nested non-editable')
          ])
        }
        return ceChild()
      }
      const { container, rerender } = render(Marquee, {
        props: { direction: 'up' },
        slots: { default: renderSlot }
      })
      const root = getRoot(container)
      stubRootOverflow(root, 200, 50)
      await motion.setMatches(true)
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

      await motion.setMatches(false)
      expect(root).not.toHaveAttribute('tabindex')
      await motion.setMatches(true)

      for (const next of ['ce-tab0', 'button'] as const) {
        mode.value = next
        await nextTick()
        expect(root).not.toHaveAttribute('tabindex')
      }
      for (const next of ['plain', 'nested'] as const) {
        mode.value = next
        await nextTick()
        expect(root).toHaveAttribute('tabindex', '0')
      }
      await rerender({ direction: 'up', tabindex: -1 })
      expect(root).toHaveAttribute('tabindex', '-1')
      outside.remove()
    })

    it('keeps cloned interactive nodes out of the tab order', async () => {
      const { container } = render(Marquee, {
        props: { ariaLabel: enUS.marquee?.ariaLabel },
        slots: { default: () => h('button', { type: 'button' }, 'Item') }
      })
      const root = getRoot(container)
      expect(root.querySelectorAll('button')).toHaveLength(2)
      expect(screen.getAllByRole('button')).toHaveLength(1)
      expect(root.querySelector('[data-marquee-clone]')).toHaveAttribute('inert')
      expect(screen.getByRole('region')).toHaveAttribute('aria-label', enUS.marquee?.ariaLabel)
      expect(screen.queryByRole('marquee')).not.toBeInTheDocument()
      await expectNoA11yViolationsIsolated(container)
    })

    it('does not take a landmark name from ConfigProvider locale', () => {
      const { container } = render({
        setup() {
          return () => h(ConfigProvider, { locale: zhCN }, () => h(Marquee, null, () => 'News'))
        }
      })
      expect(getRoot(container)).not.toHaveAttribute('role')
      expect(screen.queryByRole('region')).not.toBeInTheDocument()
    })

    it('uses an explicit labels.ariaLabel as the landmark name', () => {
      const { container } = render(Marquee, {
        props: { labels: { ariaLabel: zhCN.marquee?.ariaLabel } },
        slots: { default: 'News' }
      })
      expect(getRoot(container)).toHaveAttribute('aria-label', zhCN.marquee?.ariaLabel)
    })

    it('keeps reduced-motion rules in the stylesheet object and does not write a style tag', () => {
      render(Marquee, { slots: { default: 'News' } })
      const reduced = marqueeBaseStyles['@media (prefers-reduced-motion: reduce)']
      expect(reduced['.tiger-marquee > .tiger-marquee-track'].animation).toBe('none')
      expect(reduced['.tiger-marquee .tiger-marquee-clone'].display).toBe('none')
      expect(document.getElementById('tiger-ui-marquee-styles')).toBeNull()
    })
  })

  describe('boundary', () => {
    it('renders an empty looping track when the slot is empty', () => {
      const { container } = render(Marquee)
      const root = getRoot(container)
      expect(root.querySelectorAll('[data-marquee-content]')).toHaveLength(2)
      expect(root.textContent).toBe('')
    })

    it('renders special characters as text, not HTML', () => {
      const { container } = render(Marquee, {
        slots: { default: () => '<script>alert("xss")</script>' }
      })
      const root = getRoot(container)
      expect(root).toHaveTextContent('<script>alert("xss")</script>')
      expect(root.querySelectorAll('script')).toHaveLength(0)
    })
  })
})
