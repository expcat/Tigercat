/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { defineComponent, h, ref } from 'vue'
import { Tour } from '@expcat/tigercat-vue/Tour'
import { Modal } from '@expcat/tigercat-vue/Modal'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Dropdown, DropdownItem, DropdownMenu } from '@expcat/tigercat-vue/Dropdown'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { getBodyScrollLockCount } from '@expcat/tigercat-core'
import type { TourStep } from '@expcat/tigercat-core'
import { expectNoA11yViolations } from '../utils'

const baseSteps: TourStep[] = [
  { title: 'Step 1', description: 'First step description' },
  { title: 'Step 2', description: 'Second step description' },
  { title: 'Step 3', description: 'Last step description' }
]

function mountTarget(id = 'tour-target') {
  const target = document.createElement('div')
  target.id = id
  target.getBoundingClientRect = () =>
    ({
      top: 100,
      left: 200,
      width: 50,
      height: 30,
      right: 250,
      bottom: 130,
      x: 200,
      y: 100,
      toJSON: () => ({})
    }) as DOMRect
  document.body.appendChild(target)
  return target
}

describe('Tour', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('should not render when open is false', () => {
    render(Tour, { props: { steps: baseSteps, open: false } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('should render the first step when open is true', async () => {
    render(Tour, { props: { steps: baseSteps, open: true } })
    expect(await screen.findByRole('dialog', { name: 'Step 1' })).toBeInTheDocument()
    expect(screen.getByText('First step description')).toBeInTheDocument()
  })

  it('should show indicator with current/total when showIndicators is true', async () => {
    render(Tour, { props: { steps: baseSteps, open: true } })
    expect(await screen.findByText('1 / 3')).toBeInTheDocument()
  })

  it('should hide indicator when showIndicators is false', async () => {
    render(Tour, { props: { steps: baseSteps, open: true, showIndicators: false } })
    await screen.findByRole('dialog')
    expect(screen.queryByText('1 / 3')).not.toBeInTheDocument()
  })

  it('should advance to next step on Next click and emit change events', async () => {
    const onChange = vi.fn()
    const onUpdateCurrent = vi.fn()
    render(Tour, {
      props: {
        steps: baseSteps,
        open: true,
        onChange,
        'onUpdate:current': onUpdateCurrent
      }
    })

    await fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    expect(onUpdateCurrent).toHaveBeenCalledWith(1)
    expect(onChange).toHaveBeenCalledWith(1)
    expect(await screen.findByRole('dialog', { name: 'Step 2' })).toBeInTheDocument()
  })

  it('should not show Previous button on the first step', async () => {
    render(Tour, { props: { steps: baseSteps, open: true } })
    await screen.findByRole('dialog')
    expect(screen.queryByRole('button', { name: 'Previous' })).not.toBeInTheDocument()
  })

  it('should go back to previous step on Previous click', async () => {
    render(Tour, { props: { steps: baseSteps, open: true } })
    await fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    await fireEvent.click(await screen.findByRole('button', { name: 'Previous' }))
    expect(await screen.findByRole('dialog', { name: 'Step 1' })).toBeInTheDocument()
  })

  it('follows the merged locale direction when it overrides ConfigProvider', async () => {
    const target = mountTarget('tour-direction-target')
    target.getBoundingClientRect = () =>
      ({
        top: 100,
        left: 400,
        width: 40,
        height: 20,
        right: 440,
        bottom: 120,
        x: 400,
        y: 100,
        toJSON: () => ({})
      }) as DOMRect
    render(ConfigProvider, {
      props: { direction: 'rtl' },
      slots: {
        default: () =>
          h(Tour, {
            steps: [{ title: 'Direction', target, placement: 'bottom-start' }],
            open: true,
            locale: { locale: 'en-US', direction: 'ltr' }
          })
      }
    })
    const bubble = await screen.findByRole('dialog', { name: 'Direction' })
    await waitFor(() => expect(bubble).toHaveStyle({ left: '400px' }))
  })

  it('follows an overriding locale id when ConfigProvider is rtl', async () => {
    const target = mountTarget('tour-locale-id-target')
    target.getBoundingClientRect = () =>
      ({
        top: 100,
        left: 400,
        width: 40,
        height: 20,
        right: 440,
        bottom: 120,
        x: 400,
        y: 100,
        toJSON: () => ({})
      }) as DOMRect
    render(ConfigProvider, {
      props: { direction: 'rtl' },
      slots: {
        default: () =>
          h(Tour, {
            steps: [{ title: 'Direction', target, placement: 'bottom-start' }],
            open: true,
            locale: { locale: 'ar-SA' }
          })
      }
    })
    await waitFor(() =>
      expect(screen.getByRole('dialog', { name: 'Direction' })).toHaveStyle({ left: '440px' })
    )
  })

  it('emits finish then close then update:open on Finish', async () => {
    const onFinish = vi.fn()
    const onClose = vi.fn()
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: {
        steps: baseSteps,
        open: true,
        current: 2,
        onFinish,
        onClose,
        'onUpdate:open': onUpdateOpen
      }
    })

    await fireEvent.click(await screen.findByRole('button', { name: 'Finish' }))
    expect(onFinish.mock.invocationCallOrder[0]).toBeLessThan(onClose.mock.invocationCallOrder[0])
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      onUpdateOpen.mock.invocationCallOrder[0]
    )
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
  })

  it('should respect controlled current prop', async () => {
    render(Tour, { props: { steps: baseSteps, open: true, current: 1 } })
    expect(await screen.findByRole('dialog', { name: 'Step 2' })).toBeInTheDocument()
  })

  it('should skip conditional steps while navigating', async () => {
    const onChange = vi.fn()
    render(Tour, {
      props: {
        steps: [baseSteps[0], { ...baseSteps[1], skipWhen: true }, baseSteps[2]],
        open: true,
        onChange
      }
    })

    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: 'Next' }))
    expect(onChange).toHaveBeenCalledWith(2)
    expect(await screen.findByRole('dialog', { name: 'Step 3' })).toBeInTheDocument()
  })

  it('re-evaluates skipWhen without reloading steps', async () => {
    const skip = ref(true)
    render({
      setup() {
        return () => [
          h('button', { onClick: () => (skip.value = false) }, 'include'),
          h(Tour, {
            open: true,
            steps: [baseSteps[0], { ...baseSteps[1], skipWhen: () => skip.value }, baseSteps[2]]
          })
        ]
      }
    })

    expect(await screen.findByText('1 / 2')).toBeInTheDocument()
    await fireEvent.click(screen.getByRole('button', { name: 'include' }))
    expect(await screen.findByText('1 / 3')).toBeInTheDocument()
  })

  it('traps Tab after loadSteps inserts the first dialog', async () => {
    const user = userEvent.setup()
    let resolveSteps: ((next: TourStep[]) => void) | undefined
    const loadSteps = () =>
      new Promise<TourStep[]>((resolve) => {
        resolveSteps = resolve
      })

    render(Tour, { props: { steps: [], open: true, loadSteps } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).not.toBe('hidden')

    resolveSteps?.([{ title: 'Loaded', description: 'Async step' }])
    const dialog = await screen.findByRole('dialog', { name: 'Loaded' })
    expect(document.body.style.overflow).toBe('hidden')

    const focusable = dialog.querySelectorAll('button')
    const last = focusable[focusable.length - 1] as HTMLElement
    last.focus()
    await user.tab()
    expect(focusable[0]).toHaveFocus()
  })

  it('traps Tab after opening from closed with existing steps', async () => {
    const user = userEvent.setup()
    const { rerender } = render(Tour, { props: { steps: baseSteps, open: false } })
    await rerender({ steps: baseSteps, open: true })
    const dialog = await screen.findByRole('dialog')
    const focusable = dialog.querySelectorAll('button')
    const last = focusable[focusable.length - 1] as HTMLElement
    last.focus()
    await user.tab()
    expect(focusable[0]).toHaveFocus()
  })

  it('resets uncontrolled current when closed and reopened', async () => {
    const { rerender } = render(Tour, { props: { steps: baseSteps, open: true } })
    await fireEvent.click(await screen.findByRole('button', { name: 'Next' }))
    expect(await screen.findByRole('dialog', { name: 'Step 2' })).toBeInTheDocument()
    await rerender({ steps: baseSteps, open: false })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    await rerender({ steps: baseSteps, open: true })
    expect(await screen.findByRole('dialog', { name: 'Step 1' })).toBeInTheDocument()
  })

  it('should render close button by default and emit close then update:open', async () => {
    const onClose = vi.fn()
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: { steps: baseSteps, open: true, onClose, 'onUpdate:open': onUpdateOpen }
    })

    await fireEvent.click(await screen.findByRole('button', { name: 'Close tour' }))
    expect(onClose.mock.invocationCallOrder[0]).toBeLessThan(
      onUpdateOpen.mock.invocationCallOrder[0]
    )
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
  })

  it('hides the close button when closable is false and focuses the dialog', async () => {
    render(Tour, { props: { steps: baseSteps, open: true, closable: false } })
    const dialog = await screen.findByRole('dialog')
    expect(screen.queryByRole('button', { name: 'Close tour' })).not.toBeInTheDocument()
    await waitFor(() => expect(dialog).toHaveFocus())
  })

  it('does not close from Escape when keyboard is false', async () => {
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: { steps: baseSteps, open: true, keyboard: false, 'onUpdate:open': onUpdateOpen }
    })
    await screen.findByRole('dialog')
    await fireEvent.keyDown(document, { key: 'Escape' })
    expect(onUpdateOpen).not.toHaveBeenCalled()
  })

  it('should support custom button labels', async () => {
    render(Tour, {
      props: {
        steps: baseSteps,
        open: true,
        current: 1,
        nextText: '下一步',
        prevText: '上一步',
        finishText: '完成'
      }
    })
    expect(await screen.findByRole('button', { name: '下一步' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '上一步' })).toBeInTheDocument()
  })

  it('reads official locale objects for chrome text', async () => {
    const zh = render({
      components: { ConfigProvider, Tour },
      setup: () => ({ locale: zhCN, steps: baseSteps }),
      template: '<ConfigProvider :locale="locale"><Tour :steps="steps" open /></ConfigProvider>'
    })
    expect(await screen.findByRole('button', { name: '关闭导览' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '下一步' })).toBeInTheDocument()
    zh.unmount()

    const tw = render({
      components: { ConfigProvider, Tour },
      setup: () => ({ locale: zhTW, steps: baseSteps }),
      template: '<ConfigProvider :locale="locale"><Tour :steps="steps" open /></ConfigProvider>'
    })
    expect(await screen.findByRole('button', { name: '關閉導覽' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '关闭导览' })).not.toBeInTheDocument()
    tw.unmount()

    render({
      components: { ConfigProvider, Tour },
      setup: () => ({ locale: jaJP, steps: baseSteps }),
      template: '<ConfigProvider :locale="locale"><Tour :steps="steps" open /></ConfigProvider>'
    })
    expect(await screen.findByRole('button', { name: 'ツアーを閉じる' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close tour' })).not.toBeInTheDocument()
  })

  it('names a dialog without a title', async () => {
    render(Tour, { props: { steps: [{ description: 'No title here' }], open: true } })
    expect(await screen.findByRole('dialog', { name: 'Tour' })).toBeInTheDocument()
  })

  it('merges attrs class and style onto the dialog', async () => {
    render(Tour, {
      props: { steps: baseSteps, open: true },
      attrs: { class: 'from-attrs', style: { color: 'rgb(255, 0, 0)' } }
    })
    const dialog = await screen.findByRole('dialog')
    expect(dialog).toHaveClass('from-attrs')
    expect(dialog).toHaveStyle({ color: 'rgb(255, 0, 0)' })
  })

  it('should close when clicking the full-screen mask (no target)', async () => {
    const onClose = vi.fn()
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: {
        steps: [{ title: 'Solo', description: 'no target' }],
        open: true,
        onClose,
        'onUpdate:open': onUpdateOpen
      }
    })

    await screen.findByRole('dialog')
    await fireEvent.click(document.querySelector('[data-tiger-tour-mask]')!)
    expect(onClose).toHaveBeenCalled()
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
  })

  it('does not close from the mask when maskClosable is false', async () => {
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: {
        steps: baseSteps,
        open: true,
        maskClosable: false,
        'onUpdate:open': onUpdateOpen
      }
    })
    await screen.findByRole('dialog')
    await fireEvent.click(document.querySelector('[data-tiger-tour-mask]')!)
    expect(onUpdateOpen).not.toHaveBeenCalled()
  })

  it('should not render mask when step.mask is false', async () => {
    render(Tour, {
      props: { steps: [{ title: 'No mask', description: '...', mask: false }], open: true }
    })
    await screen.findByRole('dialog')
    expect(document.querySelector('[data-tiger-tour-mask]')).not.toBeInTheDocument()
  })

  it('punches a mask hole and does not center when the loaded step has a target', async () => {
    const target = mountTarget()
    let resolveSteps: ((next: TourStep[]) => void) | undefined
    const loadSteps = () =>
      new Promise<TourStep[]>((resolve) => {
        resolveSteps = resolve
      })

    render(Tour, { props: { steps: [], open: true, loadSteps } })
    resolveSteps?.([{ title: 'With target', target: '#tour-target' }])

    const dialog = await screen.findByRole('dialog', { name: 'With target' })
    await waitFor(() => {
      const node = document.querySelector('[data-tiger-tour-shade]') as HTMLElement | null
      expect(node?.style.boxShadow).toContain('9999px')
      expect(node?.style.left).toBe('196px')
      expect(node?.style.top).toBe('96px')
      expect(node?.style.pointerEvents).toBe('none')
    })
    expect((document.querySelector('[data-tiger-tour-mask]') as HTMLElement).style.clipPath).toBe(
      ''
    )
    expect(dialog.style.top).not.toBe('50%')
    target.remove()
  })

  it('centers instead of throwing on an illegal selector', async () => {
    render(Tour, { props: { steps: [{ title: 'Broken', target: '##' }], open: true } })
    const dialog = await screen.findByRole('dialog', { name: 'Broken' })
    expect(document.querySelector('[data-tiger-tour-mask]')).toBeInTheDocument()
    expect((document.querySelector('[data-tiger-tour-mask]') as HTMLElement).style.clipPath).toBe(
      ''
    )
    expect(dialog.style.top).not.toBe('')
  })

  it('should close when clicking the mask when a target exists', async () => {
    const target = mountTarget()
    const onClose = vi.fn()
    const onUpdateOpen = vi.fn()
    render(Tour, {
      props: {
        steps: [{ title: 'With target', description: '...', target: '#tour-target' }],
        open: true,
        onClose,
        'onUpdate:open': onUpdateOpen
      }
    })

    const mask = await waitFor(() => {
      const node = document.querySelector('[data-tiger-tour-mask]') as HTMLElement | null
      expect(node).toBeTruthy()
      const shade = document.querySelector('[data-tiger-tour-shade]') as HTMLElement | null
      expect(shade?.style.boxShadow).toContain('9999px')
      return node!
    })
    await fireEvent.click(mask)
    expect(onClose).toHaveBeenCalled()
    expect(onUpdateOpen).toHaveBeenCalledWith(false)
    target.remove()
  })

  it('should apply custom className to the popover', async () => {
    render(Tour, { props: { steps: baseSteps, open: true, className: 'my-custom-tour' } })
    expect(await screen.findByRole('dialog')).toHaveClass('my-custom-tour')
  })

  it('should render nothing if step does not exist (out-of-range current)', () => {
    render(Tour, { props: { steps: baseSteps, open: true, current: 99 } })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(document.body.style.overflow).not.toBe('hidden')
  })

  describe('Overlay lifecycle', () => {
    it('moves focus to the dialog when opened', async () => {
      render(Tour, { props: { steps: baseSteps, open: true } })
      const dialog = await screen.findByRole('dialog')
      await waitFor(() => expect(dialog).toHaveFocus())
    })

    it('owns an overlay-host so nested layers stay inside the tour', async () => {
      render(Tour, { props: { steps: baseSteps, open: true } })
      const dialog = await screen.findByRole('dialog')
      const layer = dialog.closest('[data-tiger-overlay-layer]')
      expect(layer?.querySelector(':scope > [data-tiger-overlay-host]')).toBeInTheDocument()
    })

    it('keeps a content-slot Dropdown inside the tour overlay-host', async () => {
      render({
        setup() {
          return () =>
            h(
              Tour,
              { steps: baseSteps, open: true },
              {
                content: () =>
                  h(Dropdown, { defaultOpen: true }, () => [
                    h('button', null, 'Tour menu'),
                    h(DropdownMenu, null, () => [h(DropdownItem, null, () => 'Nested action')])
                  ])
              }
            )
        }
      })

      const item = await screen.findByText('Nested action')
      const nestedLayer = item.closest('[data-tiger-overlay-layer]')
      expect(nestedLayer?.parentElement).not.toBe(document.body)
      expect(nestedLayer?.parentElement).toHaveAttribute('data-tiger-overlay-host')
    })

    it('closes on Escape', async () => {
      const onClose = vi.fn()
      const onUpdateOpen = vi.fn()
      render(Tour, {
        props: { steps: baseSteps, open: true, onClose, 'onUpdate:open': onUpdateOpen }
      })
      await screen.findByRole('dialog')
      await fireEvent.keyDown(document, { key: 'Escape' })
      expect(onClose).toHaveBeenCalled()
      expect(onUpdateOpen).toHaveBeenCalledWith(false)
    })

    it('locks body scroll while open and restores it on close', async () => {
      const { rerender } = render(Tour, { props: { steps: baseSteps, open: true } })
      await screen.findByRole('dialog')
      expect(document.body.style.overflow).toBe('hidden')
      await rerender({ steps: baseSteps, open: false })
      await waitFor(() => expect(document.body.style.overflow).not.toBe('hidden'))
    })

    it('scrolls the page back to where it was before the tour opened', async () => {
      const target = mountTarget()
      const trigger = document.createElement('button')
      trigger.textContent = 'Open tour'
      document.body.appendChild(trigger)
      trigger.focus()
      // happy-dom does no layout: the page sits at 240 before the tour opens, and
      // scrolling the target into view moves it to 657, where the lock is taken.
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => {
          scrollY = 657
        })
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [{ title: 'With target', description: '...', target: '#tour-target' }]
      try {
        const { rerender } = render(Tour, { props: { steps, open: true } })
        await screen.findByRole('dialog')
        expect(scrollIntoView).toHaveBeenCalledTimes(1)
        expect(getBodyScrollLockCount()).toBe(1)

        await rerender({ steps, open: false })
        await waitFor(() => expect(trigger).toHaveFocus())
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
        // The lock restores the position it was taken at, then the tour puts the
        // page back to where it was before the target was scrolled into view.
        expect(scrollTo.mock.calls).toEqual([
          [0, 657],
          [0, 240]
        ])
        expect(getBodyScrollLockCount()).toBe(0)
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
        target.remove()
        trigger.remove()
      }
    })

    it('scrolls a target rendered in the same update as the opening into view', async () => {
      // The target mounts in the update that opens the tour. Vue patches the
      // tour before it mounts the new sibling, so the target is not in the
      // document during the pre flush: the page is scrolled once the render is
      // committed, and the lock is taken after that scroll, as on the pre flush
      // path.
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrolled: Element[] = []
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(function (this: Element) {
          scrolled.push(this)
          scrollY = 657
        })
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const shown = ref(false)
      const steps = [{ title: 'With target', description: '...', target: '#tour-target' }]
      try {
        render(
          defineComponent({
            setup() {
              return () => [
                shown.value ? h('div', { id: 'tour-target' }, 'Tour target') : null,
                h(Tour, { steps, open: shown.value })
              ]
            }
          })
        )
        shown.value = true
        await screen.findByRole('dialog', { name: 'With target' })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))
        expect(scrolled).toEqual([document.getElementById('tour-target')])

        shown.value = false
        await waitFor(() =>
          expect(screen.queryByRole('dialog', { name: 'With target' })).not.toBeInTheDocument()
        )
        // The lock restores the position it was taken at, after the target was
        // scrolled into view, then the tour puts the page back to where it was
        // before the tour opened.
        expect(scrollTo.mock.calls).toEqual([
          [0, 657],
          [0, 240]
        ])
        expect(getBodyScrollLockCount()).toBe(0)
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
      }
    })

    it('does not warn for a target inserted in the same render as the tour', async () => {
      // Both openings resolve the selector before the target is in the
      // document: at mount the watcher runs during setup, and an update patches
      // the tour before it mounts the sibling holding the target. The
      // development warning is reserved for a target that stays missing.
      const warnings: string[] = []
      const warn = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
        warnings.push(args.map(String).join(' '))
      })
      const scrolled: string[] = []
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(function (this: Element) {
          scrolled.push(this.id)
        })
      try {
        // Open at mount, with the target after the tour.
        const mounted = render(
          defineComponent({
            setup() {
              return () => [
                h(Tour, {
                  steps: [{ title: 'Mounted open', target: '#tour-mounted-target' }],
                  open: true
                }),
                h('div', { id: 'tour-mounted-target' }, 'Tour target')
              ]
            }
          })
        )
        await screen.findByRole('dialog', { name: 'Mounted open' })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))
        mounted.unmount()
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(0))

        // Opened by the same update that inserts the target.
        const shown = ref(false)
        render(
          defineComponent({
            setup() {
              return () => [
                shown.value ? h('div', { id: 'tour-same-render-target' }, 'Tour target') : null,
                h(Tour, {
                  steps: [{ title: 'Same render', target: '#tour-same-render-target' }],
                  open: shown.value
                })
              ]
            }
          })
        )
        shown.value = true
        await screen.findByRole('dialog', { name: 'Same render' })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))

        expect(warnings.filter((text) => text.includes('Tour target not found'))).toEqual([])
        expect(scrolled).toEqual(['tour-mounted-target', 'tour-same-render-target'])
      } finally {
        scrollIntoView.mockRestore()
        warn.mockRestore()
      }
    })

    it('does not scroll and still locks when a declared target never renders', async () => {
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => undefined)
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [{ title: 'Missing target', description: '...', target: '#tour-missing' }]
      try {
        const { rerender } = render(Tour, { props: { steps, open: true } })
        await screen.findByRole('dialog', { name: 'Missing target' })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))
        expect(scrollIntoView).not.toHaveBeenCalled()

        await rerender({ steps, open: false })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(0))
        // Nothing moved the page: the lock's release and the tour both put it
        // back where it already was.
        expect(scrollTo.mock.calls).toEqual([
          [0, 240],
          [0, 240]
        ])
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
      }
    })

    it('warns once for a declared target that never renders', async () => {
      const warnings: string[] = []
      const warn = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
        warnings.push(args.map(String).join(' '))
      })
      try {
        render(Tour, {
          props: {
            steps: [{ title: 'Absent target', target: '#tour-absent-target' }],
            open: true
          }
        })
        await screen.findByRole('dialog', { name: 'Absent target' })
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))
        // The tour resolves the target again while open (after the render, in
        // measure and in the resize observer); the report stays at one.
        expect(warnings.filter((text) => text.includes('Tour target not found'))).toEqual([
          'Tour target not found: #tour-absent-target'
        ])
      } finally {
        warn.mockRestore()
      }
    })

    it('leaves the page position to the outer layer when the tour opens under a held scroll lock', async () => {
      const target = mountTarget()
      // happy-dom does no layout: the page sits at 240 before the outer modal
      // opens and keeps reading 240 under the lock.
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => undefined)
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [{ title: 'With target', description: '...', target: '#tour-target' }]
      const modalOpen = ref(false)
      const tourOpen = ref(false)
      try {
        render(
          defineComponent({
            setup() {
              return () => [
                h(Modal, { open: modalOpen.value, title: 'Outer' }),
                h(Tour, { steps, open: tourOpen.value })
              ]
            }
          })
        )
        modalOpen.value = true
        await screen.findByRole('dialog', { name: 'Outer' })
        expect(getBodyScrollLockCount()).toBe(1)

        tourOpen.value = true
        await screen.findByRole('dialog', { name: 'With target' })
        expect(scrollIntoView).toHaveBeenCalledTimes(1)
        expect(getBodyScrollLockCount()).toBe(2)

        // The outer layer closes first: its release leaves the page alone.
        modalOpen.value = false
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(1))
        expect(scrollTo).not.toHaveBeenCalled()

        // The tour closes last. The lock's final release puts the page back to
        // where it was before the outer layer opened; the tour, which recorded
        // nothing, does not scroll it away.
        tourOpen.value = false
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(0))
        expect(screen.queryByRole('dialog', { name: 'With target' })).not.toBeInTheDocument()
        expect(scrollTo.mock.calls).toEqual([[0, 240]])
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
        target.remove()
      }
    })

    it('does not restore a position when only the tour closes under a held scroll lock', async () => {
      const target = mountTarget()
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => undefined)
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [{ title: 'With target', description: '...', target: '#tour-target' }]
      const modalOpen = ref(false)
      const tourOpen = ref(false)
      try {
        render(
          defineComponent({
            setup() {
              return () => [
                h(Modal, { open: modalOpen.value, title: 'Outer' }),
                h(Tour, { steps, open: tourOpen.value })
              ]
            }
          })
        )
        modalOpen.value = true
        await screen.findByRole('dialog', { name: 'Outer' })
        tourOpen.value = true
        await screen.findByRole('dialog', { name: 'With target' })
        expect(getBodyScrollLockCount()).toBe(2)

        // Only the tour closes: the outer layer still holds its lock, so the
        // page must not move.
        tourOpen.value = false
        await waitFor(() =>
          expect(screen.queryByRole('dialog', { name: 'With target' })).not.toBeInTheDocument()
        )
        expect(getBodyScrollLockCount()).toBe(1)
        expect(scrollTo).not.toHaveBeenCalled()

        modalOpen.value = false
        await waitFor(() => expect(getBodyScrollLockCount()).toBe(0))
        expect(scrollTo.mock.calls).toEqual([[0, 240]])
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
        target.remove()
      }
    })

    it('restores focus to the previously focused element on close', async () => {
      const trigger = document.createElement('button')
      trigger.textContent = 'Open tour'
      document.body.appendChild(trigger)
      trigger.focus()

      const { rerender } = render(Tour, { props: { steps: baseSteps, open: true } })
      await screen.findByRole('dialog')
      await rerender({ steps: baseSteps, open: false })
      await waitFor(() => expect(trigger).toHaveFocus())
      trigger.remove()
    })

    it('restores focus when the instance unmounts', async () => {
      const trigger = document.createElement('button')
      trigger.textContent = 'Open tour'
      document.body.appendChild(trigger)
      trigger.focus()

      const { unmount } = render(Tour, { props: { steps: baseSteps, open: true } })
      await screen.findByRole('dialog')
      unmount()
      await waitFor(() => expect(trigger).toHaveFocus())
      trigger.remove()
    })

    it('scrolls an off-screen step target into view on Next and still returns to the opening position', async () => {
      const user = userEvent.setup()
      const near = mountTarget('tour-target-near')
      const far = mountTarget('tour-target-far')
      // happy-dom does no layout: the near target sits inside the 768px viewport,
      // the far target below it.
      far.getBoundingClientRect = () =>
        ({
          top: 1620,
          left: 200,
          width: 50,
          height: 30,
          right: 250,
          bottom: 1650,
          x: 200,
          y: 1620,
          toJSON: () => ({})
        }) as DOMRect
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(function (this: Element) {
          // Scrolling the far target into view takes the page to where that
          // target is at the top of the viewport.
          if (this === far) scrollY = 1620
        })
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [
        { title: 'Near', description: 'near', target: '#tour-target-near' },
        { title: 'Far', description: 'far', target: '#tour-target-far' }
      ]
      try {
        const { rerender } = render(Tour, { props: { steps, open: true } })
        await screen.findByRole('dialog', { name: 'Near' })
        // The near target is already in view: the opening took the lock at 240
        // without scrolling.
        expect(scrollIntoView).toHaveBeenCalledTimes(1)
        expect(getBodyScrollLockCount()).toBe(1)
        expect(document.body.style.position).toBe('fixed')

        await user.click(screen.getByRole('button', { name: 'Next' }))
        await screen.findByRole('dialog', { name: 'Far' })
        // Next scrolled the far target into view while the lock was released,
        // then retook the lock: the body is fixed again and the count is back to
        // one. The release scrolled back to where the lock was taken (a no-op on
        // a real page, already there); the retaken lock holds the page at 1620.
        expect(scrollIntoView).toHaveBeenCalledTimes(2)
        expect(scrollY).toBe(1620)
        expect(getBodyScrollLockCount()).toBe(1)
        expect(document.body.style.position).toBe('fixed')
        expect(scrollTo.mock.calls).toEqual([[0, 240]])

        await rerender({ steps, open: false })
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
        // The lock restores the position it was retaken at, then the tour puts
        // the page back to where it was before the tour opened.
        expect(scrollTo.mock.calls).toEqual([
          [0, 240],
          [0, 1620],
          [0, 240]
        ])
        expect(getBodyScrollLockCount()).toBe(0)
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
        near.remove()
        far.remove()
      }
    })

    it('does not release the scroll lock when the next step target is already in view', async () => {
      const user = userEvent.setup()
      const first = mountTarget('tour-target-first')
      const second = mountTarget('tour-target-second')
      let scrollY = 240
      const scrollYDescriptor = Object.getOwnPropertyDescriptor(window, 'scrollY')
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => scrollY })
      const scrollIntoView = vi
        .spyOn(Element.prototype, 'scrollIntoView')
        .mockImplementation(() => undefined)
      const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined)
      const steps = [
        { title: 'First', description: 'first', target: '#tour-target-first' },
        { title: 'Second', description: 'second', target: '#tour-target-second' }
      ]
      try {
        const { rerender } = render(Tour, { props: { steps, open: true } })
        await screen.findByRole('dialog', { name: 'First' })
        expect(getBodyScrollLockCount()).toBe(1)

        await user.click(screen.getByRole('button', { name: 'Next' }))
        await screen.findByRole('dialog', { name: 'Second' })
        // Both targets are in view: Next leaves the lock alone, so the body never
        // loses its fixed position and nothing scrolls the page.
        expect(scrollIntoView).toHaveBeenCalledTimes(2)
        expect(getBodyScrollLockCount()).toBe(1)
        expect(document.body.style.position).toBe('fixed')
        expect(scrollTo).not.toHaveBeenCalled()

        await rerender({ steps, open: false })
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
        expect(scrollTo.mock.calls).toEqual([
          [0, 240],
          [0, 240]
        ])
        expect(getBodyScrollLockCount()).toBe(0)
      } finally {
        scrollTo.mockRestore()
        scrollIntoView.mockRestore()
        if (scrollYDescriptor) Object.defineProperty(window, 'scrollY', scrollYDescriptor)
        else delete window.scrollY
        first.remove()
        second.remove()
      }
    })
  })

  describe('Accessibility', () => {
    it('passes axe for titled, untitled, unclosable, and loaded dialogs', async () => {
      const { rerender, unmount } = render(Tour, { props: { steps: baseSteps, open: true } })
      await expectNoA11yViolations(await screen.findByRole('dialog'))

      await rerender({ steps: [{ description: 'No title' }], open: true })
      await expectNoA11yViolations(await screen.findByRole('dialog', { name: 'Tour' }))

      await rerender({ steps: baseSteps, open: true, closable: false })
      await expectNoA11yViolations(await screen.findByRole('dialog'))
      unmount()

      const loadSteps = vi.fn().mockResolvedValue([{ title: 'Loaded' }])
      render(Tour, { props: { steps: [], open: true, loadSteps } })
      await expectNoA11yViolations(await screen.findByRole('dialog', { name: 'Loaded' }))
    })
  })
})
