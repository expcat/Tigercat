/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it, vi } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { FullscreenButton } from '@expcat/tigercat-react/FullscreenButton'
import { expectNoA11yViolationsIsolated } from '../utils/react'

describe('FullscreenButton (React)', () => {
  it('renders a labelled toggle that is disabled without Fullscreen API', () => {
    render(<FullscreenButton />)
    const button = screen.getByRole('button', { name: 'Enter fullscreen' })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-pressed', 'false')
  })

  it('does not mark the button disabled on the server render path', () => {
    const html = renderToStaticMarkup(<FullscreenButton />)
    expect(html).not.toMatch(/\sdisabled(?:=|\s|>)/)
  })

  it('respects caller disabled even when fullscreen is supported', () => {
    const request = vi.fn().mockResolvedValue(undefined)
    document.documentElement.requestFullscreen = request
    const onClick = vi.fn()
    try {
      render(<FullscreenButton disabled onClick={onClick} />)
      const button = screen.getByRole('button', { name: 'Enter fullscreen' })
      expect(button).toBeDisabled()
      fireEvent.click(button)
      expect(request).not.toHaveBeenCalled()
      expect(onClick).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
    }
  })

  it('syncs the pressed state and next request when the target changes during fullscreen', () => {
    const targetA = document.createElement('div')
    const targetB = document.createElement('div')
    const request = vi.fn().mockResolvedValue(undefined)
    targetB.requestFullscreen = request
    document.documentElement.requestFullscreen = vi.fn()
    Object.defineProperty(document, 'fullscreenElement', { configurable: true, value: targetA })

    try {
      const { rerender } = render(<FullscreenButton target={targetA} />)
      const button = screen.getByRole('button', { name: 'Exit fullscreen' })
      expect(button).toHaveAttribute('aria-pressed', 'true')

      rerender(<FullscreenButton target={targetB} />)

      expect(button).toHaveAttribute('aria-pressed', 'false')
      expect(button).toHaveAccessibleName('Enter fullscreen')
      fireEvent.click(button)
      expect(request).toHaveBeenCalledOnce()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
    }
  })

  it('tracks and exits fullscreen in the document returned by a stable target getter', () => {
    const frame = document.body.appendChild(document.createElement('iframe'))
    const doc = frame.contentDocument!
    const request = vi.fn().mockResolvedValue(undefined)
    const exit = vi.fn().mockResolvedValue(undefined)
    doc.documentElement.requestFullscreen = request
    doc.exitFullscreen = exit
    let target: Element | null = document.documentElement
    const getTarget = () => target
    const onChange = vi.fn()
    try {
      const { rerender, unmount } = render(
        <FullscreenButton target={getTarget} onChange={onChange} />
      )
      const button = screen.getByRole('button')
      expect(button).toBeDisabled()

      target = doc.documentElement
      rerender(<FullscreenButton target={getTarget} onChange={onChange} />)
      fireEvent.click(button)
      expect(request).toHaveBeenCalledOnce()

      onChange.mockClear()
      fireEvent(document, new Event('fullscreenchange'))
      expect(onChange).not.toHaveBeenCalled()
      Object.defineProperty(doc, 'fullscreenElement', { value: target })
      fireEvent(doc, new Event('fullscreenchange'))
      expect(button).toHaveAttribute('aria-pressed', 'true')
      expect(button).toHaveAccessibleName('Exit fullscreen')
      fireEvent.click(button)
      expect(exit).toHaveBeenCalledOnce()
      expect(onChange).toHaveBeenCalledExactlyOnceWith(true)

      // The getter falls back to the root while the frame is still fullscreen.
      const enterRoot = vi.fn().mockResolvedValue(undefined)
      document.documentElement.requestFullscreen = enterRoot
      target = null
      fireEvent.click(button)
      expect(enterRoot).toHaveBeenCalledOnce()
      expect(exit).toHaveBeenCalledOnce()
      expect(button).toHaveAttribute('aria-pressed', 'false')
      Object.defineProperty(document, 'fullscreenElement', {
        configurable: true,
        value: document.documentElement
      })
      fireEvent(document, new Event('fullscreenchange'))
      expect(button).toHaveAttribute('aria-pressed', 'true')
      Reflect.deleteProperty(document, 'fullscreenElement')
      fireEvent(document, new Event('fullscreenchange'))
      expect(button).toHaveAttribute('aria-pressed', 'false')
      fireEvent.click(button)
      expect(enterRoot).toHaveBeenCalledTimes(2)

      onChange.mockClear()
      unmount()
      fireEvent(doc, new Event('fullscreenchange'))
      fireEvent(document, new Event('fullscreenchange'))
      expect(onChange).not.toHaveBeenCalled()
    } finally {
      Reflect.deleteProperty(document, 'fullscreenElement')
      Reflect.deleteProperty(document.documentElement, 'requestFullscreen')
      frame.remove()
    }
  })

  it('has no obvious a11y violations', async () => {
    const { container } = render(<FullscreenButton />)
    await expectNoA11yViolationsIsolated(container)
  })
})
