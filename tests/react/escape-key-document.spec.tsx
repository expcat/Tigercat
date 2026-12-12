/**
 * @vitest-environment happy-dom
 *
 * Anchored layers render inline on the first commit and portal into their resolved
 * target on the next one. That target can be a same-origin iframe and can change to
 * another frame while the layer stays open, so Escape has to be heard from whichever
 * document currently hosts the layer.
 */

import { useLayoutEffect, useRef, useState } from 'react'
import { fireEvent, render } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { renderOverlayPortal, useEscapeKey } from '../../packages/react/src/utils/overlay'

function Probe({ onEscape, frame }: { onEscape: () => void; frame: HTMLElement }) {
  const layerRef = useRef<HTMLDivElement>(null)
  const [isResolved, setIsResolved] = useState(false)
  useEscapeKey({ enabled: true, onEscape, layerRef })
  useLayoutEffect(() => setIsResolved(true), [])
  return renderOverlayPortal(<div ref={layerRef}>panel</div>, isResolved ? frame : null)
}

describe('useEscapeKey across documents', () => {
  it('dismisses from the document hosting the layer and follows it to a new one', () => {
    const frameB = document.createElement('iframe')
    const frameC = document.createElement('iframe')
    document.body.append(frameB, frameC)
    const targetB = frameB.contentDocument!.body
    const targetC = frameC.contentDocument!.body
    const onEscape = vi.fn()

    try {
      const view = render(<Probe onEscape={onEscape} frame={targetB} />)
      expect(targetB.textContent).toBe('panel')

      fireEvent.keyDown(targetB, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(1)

      view.rerender(<Probe onEscape={onEscape} frame={targetC} />)
      expect(targetC.textContent).toBe('panel')

      fireEvent.keyDown(targetC, { key: 'Escape' })
      fireEvent.keyDown(targetB, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(2)

      view.unmount()
      fireEvent.keyDown(targetC, { key: 'Escape' })
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(2)
    } finally {
      frameB.remove()
      frameC.remove()
    }
  })
})
