/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/vue'
import { defineComponent, h, nextTick, shallowRef } from 'vue'
import { FullscreenButton } from '@expcat/tigercat-vue/FullscreenButton'
import { useFullscreen } from '@expcat/tigercat-vue/useFullscreen'
import { expectNoA11yViolationsIsolated } from '../utils'

describe('FullscreenButton (Vue)', () => {
  it('renders a labelled toggle and reads fullscreen support after mount', () => {
    render(FullscreenButton)
    const button = screen.getByRole('button', { name: 'Enter fullscreen' })
    expect(button).toHaveAttribute('aria-pressed', 'false')
    expect(button).not.toHaveAttribute('disabled')
  })

  it('unsubscribes document fullscreen events on unmount', () => {
    const onChange = vi.fn()
    const Host = defineComponent({
      setup() {
        useFullscreen({ onChange })
        return () => h('div')
      }
    })
    const { unmount } = render(Host)

    document.dispatchEvent(new Event('fullscreenchange'))
    const before = onChange.mock.calls.length
    expect(before).toBeGreaterThan(0)

    unmount()
    document.dispatchEvent(new Event('fullscreenchange'))
    document.dispatchEvent(new Event('webkitfullscreenchange'))

    expect(onChange.mock.calls.length).toBe(before)
  })

  it('respects caller disabled even when fullscreen is supported', async () => {
    const request = vi.fn().mockResolvedValue(undefined)
    document.documentElement.requestFullscreen = request
    const onClick = vi.fn()
    try {
      // The bare template attribute arrives as an empty string, the stricter
      // form of the native boolean attribute.
      render(FullscreenButton, { attrs: { disabled: '', onClick } })
      await nextTick()
      const button = screen.getByRole('button', { name: 'Enter fullscreen' })
      expect(button).toBeDisabled()
      await fireEvent.click(button)
      expect(request).not.toHaveBeenCalled()
      expect(onClick).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
    }
  })

  it('syncs the pressed state and next request when the target changes during fullscreen', async () => {
    const targetA = document.createElement('div')
    const targetB = document.createElement('div')
    const request = vi.fn().mockResolvedValue(undefined)
    targetB.requestFullscreen = request
    document.documentElement.requestFullscreen = vi.fn()
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: targetA })

    try {
      const { rerender } = render(FullscreenButton, { props: { target: targetA } })
      await nextTick()
      const button = screen.getByRole('button', { name: 'Exit fullscreen' })
      expect(button).toHaveAttribute('aria-pressed', 'true')

      await rerender({ target: targetB })

      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button).toHaveAccessibleName('Enter fullscreen')
      await fireEvent.click(button)
      expect(request).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
    }
  })

  it('drops the old document subscription when a getter moves away from a WebKit iframe', async () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const doc = frame.contentDocument!
    const target = shallowRef(doc.documentElement)
    const exit = vi.fn()
    const onChange = vi.fn()
    let ready = false
    const getTarget = () => {
      const element = target.value
      return ready ? element : null
    }
    document.documentElement.requestFullscreen = vi.fn()
    Object.assign(doc.documentElement, { webkitRequestFullscreen: vi.fn() })
    Object.assign(doc, { webkitExitFullscreen: exit })
    try {
      render(FullscreenButton, { props: { target: getTarget, onChange } })
      const button = screen.getByRole('button')
      // The native request finishes before the getter exposes its target.
      Object.assign(doc, { webkitFullscreenElement: target.value })
      ready = true
      await fireEvent.click(button)
      expect(exit).toHaveBeenCalledOnce()
      expect(button).toHaveAttribute('aria-pressed', 'true')
      Object.assign(doc, { webkitFullscreenElement: null })
      await fireEvent(doc, new Event('webkitfullscreenchange'))
      expect(button).toHaveAttribute('aria-pressed', 'false')

      Object.assign(doc, { webkitFullscreenElement: target.value })
      await fireEvent(doc, new Event('webkitfullscreenchange'))
      expect(button).toHaveAttribute('aria-pressed', 'true')
      await fireEvent.click(button)
      expect(exit).toHaveBeenCalledTimes(2)

      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
      target.value = document.documentElement
      await nextTick()
      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button).toBeDisabled()
      onChange.mockClear()
      doc.dispatchEvent(new Event('webkitfullscreenchange'))
      doc.dispatchEvent(new Event('fullscreenchange'))
      expect(onChange).not.toHaveBeenCalled()
      document.dispatchEvent(new Event('fullscreenchange'))
      expect(onChange).toHaveBeenCalledExactlyOnceWith(false)
    } finally {
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
      frame.remove()
    }
  })

  it('has no obvious a11y violations', async () => {
    const { container } = render(FullscreenButton)
    await expectNoA11yViolationsIsolated(container)
  })
})
