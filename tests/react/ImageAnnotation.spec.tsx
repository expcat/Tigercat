/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { render, fireEvent, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ImageAnnotation } from '@expcat/tigercat-react/ImageAnnotation'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import type { ImageAnnotation as CoreImageAnnotation } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils/react'

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    value: 800
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    value: 600
  })
  SVGElement.prototype.getBoundingClientRect = () =>
    ({ left: 0, top: 0, width: 800, height: 600 }) as DOMRect

  vi.stubGlobal(
    'Image',
    class MockImage {
      naturalWidth = 800
      naturalHeight = 600
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      _src = ''

      set src(value: string) {
        this._src = value
        queueMicrotask(() => {
          if (String(value).includes('missing') || String(value).includes('fail')) {
            this.onerror?.()
          } else {
            this.onload?.()
          }
        })
      }

      get src() {
        return this._src
      }
    }
  )
})

function drawBox(
  canvas: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number }
) {
  fireEvent.pointerDown(canvas, {
    clientX: from.x,
    clientY: from.y,
    button: 0,
    pointerId: 1
  })
  fireEvent.pointerMove(document, { clientX: to.x, clientY: to.y, pointerId: 1 })
  fireEvent.pointerUp(document, { clientX: to.x, clientY: to.y, pointerId: 1 })
}

const renderLoadedAnnotation = async (element: React.ReactElement) => {
  const result = render(element)
  await waitFor(() => expect(result.getByLabelText(/Image annotation canvas/)).toBeInTheDocument())
  return result
}

describe('ImageAnnotation', () => {
  it('shows loading state before image is ready', () => {
    const { getByLabelText } = render(<ImageAnnotation src="/scene.jpg" />)
    expect(getByLabelText('Loading image for annotation')).toBeInTheDocument()
  })

  it('renders toolbar tools and image canvas', async () => {
    const { getByRole, getByLabelText } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" />
    )

    expect(getByRole('button', { name: 'Rectangle' })).toHaveAttribute('aria-pressed', 'false')
    expect(getByLabelText(/Image annotation canvas/)).toBeInTheDocument()
  })

  it('switches drawing tools', async () => {
    const onToolChange = vi.fn()
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" onToolChange={onToolChange} />
    )

    fireEvent.click(getByRole('button', { name: 'Rectangle' }))

    expect(getByRole('button', { name: 'Rectangle' })).toHaveAttribute('aria-pressed', 'true')
    expect(onToolChange).toHaveBeenCalledWith('rectangle')
  })

  it('draws rectangle annotations with normalized coordinates', async () => {
    const onChange = vi.fn()
    const { getByRole, getByLabelText } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" onChange={onChange} />
    )

    fireEvent.click(getByRole('button', { name: 'Rectangle' }))
    const canvas = getByLabelText(/Image annotation canvas/)
    drawBox(canvas, { x: 80, y: 60 }, { x: 240, y: 180 })

    const [annotations, meta] = onChange.mock.lastCall as [CoreImageAnnotation[], unknown]
    expect(annotations[0]).toMatchObject({ type: 'rectangle', x: 0.1, y: 0.1 })
    expect(annotations[0].id).not.toBe('')
    expect('width' in annotations[0] ? annotations[0].width : 0).toBeCloseTo(0.2)
    expect('height' in annotations[0] ? annotations[0].height : 0).toBeCloseTo(0.2)
    expect(meta).toMatchObject({ type: 'add', annotation: annotations[0] })
  })

  it('draws ellipse annotations', async () => {
    const onChange = vi.fn()
    const { getByRole, getByLabelText } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" onChange={onChange} />
    )

    fireEvent.click(getByRole('button', { name: 'Ellipse' }))
    const canvas = getByLabelText(/Image annotation canvas/)
    drawBox(canvas, { x: 160, y: 120 }, { x: 320, y: 240 })

    expect(onChange.mock.lastCall[0][0]).toMatchObject({ type: 'ellipse', width: 0.2, height: 0.2 })
  })

  it('renders existing annotations and selects one', async () => {
    const onSelect = vi.fn()
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2, label: 'Face' }
    ]
    const { getByRole, getByText } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} onSelect={onSelect} />
    )

    fireEvent.pointerDown(getByRole('option', { name: 'Face, Rectangle annotation' }))

    expect(getByText('Face')).toBeInTheDocument()
    expect(onSelect).toHaveBeenCalledWith(annotations[0])
  })

  it('removes selected annotations', async () => {
    const onChange = vi.fn()
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 }
    ]
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" defaultValue={annotations} onChange={onChange} />
    )

    fireEvent.pointerDown(getByRole('option', { name: 'Rectangle annotation' }))
    fireEvent.click(getByRole('button', { name: 'Delete' }))

    expect(onChange).toHaveBeenLastCalledWith([], {
      type: 'remove',
      annotation: annotations[0]
    })
  })

  it('moves listbox focus one annotation at a time from the first item', async () => {
    const annotations: CoreImageAnnotation[] = [
      {
        id: 'entrance',
        type: 'rectangle',
        x: 0.1,
        y: 0.1,
        width: 0.2,
        height: 0.2,
        label: 'Entrance'
      },
      { id: 'work', type: 'ellipse', x: 0.4, y: 0.2, width: 0.2, height: 0.2, label: 'Work' },
      { id: 'door', type: 'rectangle', x: 0.7, y: 0.3, width: 0.1, height: 0.1, label: 'Door' }
    ]
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} />
    )
    const listbox = getByRole('listbox')
    listbox.focus()
    fireEvent.keyDown(listbox, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAccessibleName('Entrance, Rectangle annotation')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAccessibleName('Work, Ellipse annotation')
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
    expect(document.activeElement).toHaveAccessibleName('Door, Rectangle annotation')
  })

  it('notifies caller keydown once after moving shape focus', async () => {
    const annotations: CoreImageAnnotation[] = [
      { id: 'first', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
      { id: 'second', type: 'ellipse', x: 0.4, y: 0.2, width: 0.2, height: 0.2 }
    ]
    const onKeyDown = vi.fn((event: React.KeyboardEvent) => ({
      defaultPrevented: event.defaultPrevented,
      activeElement: document.activeElement
    }))
    const { getAllByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} onKeyDown={onKeyDown} />
    )
    const shapes = getAllByRole('option')
    shapes[0].focus()

    fireEvent.keyDown(shapes[0], { key: 'ArrowRight' })

    expect(document.activeElement).toBe(shapes[1])
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveReturnedWith({
      defaultPrevented: true,
      activeElement: shapes[1]
    })
  })

  it('selects an annotation with Enter/Space on its shape (C20-3)', async () => {
    const onSelect = vi.fn()
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2, label: 'Face' }
    ]
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} onSelect={onSelect} />
    )
    const shape = getByRole('option', { name: 'Face, Rectangle annotation' })
    fireEvent.keyDown(shape, { key: 'Enter' })
    expect(onSelect).toHaveBeenLastCalledWith(annotations[0])

    onSelect.mockClear()
    fireEvent.keyDown(shape, { key: ' ' })
    expect(onSelect).toHaveBeenLastCalledWith(annotations[0])
  })

  it('removes the focused editable annotation with Delete (C20-3)', async () => {
    const onChange = vi.fn()
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 }
    ]
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" defaultValue={annotations} onChange={onChange} />
    )
    const shape = getByRole('option', { name: 'Rectangle annotation' })
    fireEvent.keyDown(shape, { key: 'Delete' })
    expect(onChange).toHaveBeenLastCalledWith([], { type: 'remove', annotation: annotations[0] })
  })

  it('does not remove via keyboard when readonly (C20-3)', async () => {
    const onChange = vi.fn()
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 }
    ]
    const { getByRole } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} readonly onChange={onChange} />
    )
    const shape = getByRole('option', { name: 'Rectangle annotation' })
    fireEvent.keyDown(shape, { key: 'Delete' })
    expect(onChange).not.toHaveBeenCalled()
  })

  it('renders polygon and freehand annotations', async () => {
    const annotations: CoreImageAnnotation[] = [
      {
        id: 'poly',
        type: 'polygon',
        points: [
          { x: 0.1, y: 0.1 },
          { x: 0.3, y: 0.1 },
          { x: 0.3, y: 0.3 }
        ]
      },
      {
        id: 'draw',
        type: 'freehand',
        points: [
          { x: 0.5, y: 0.5 },
          { x: 0.6, y: 0.6 }
        ]
      }
    ]
    const { container } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" value={annotations} />
    )

    const paths = [...container.querySelectorAll('path')].map(
      (node) => node.getAttribute('d') ?? ''
    )
    expect(paths.filter((d) => d.endsWith('Z'))).toHaveLength(1)
    const freehand = container.querySelector('[data-tiger-annotation-shape="freehand"]')
    const ink = [...(freehand?.querySelectorAll('path') ?? [])].find(
      (node) => node.getAttribute('stroke') !== 'transparent'
    )
    expect(ink).toHaveAttribute('fill', 'none')
    expect(ink).toHaveAttribute('stroke-linejoin', 'round')
    expect(ink?.getAttribute('d')).not.toContain('Z')
  })

  it('keeps a clicked shape selected so Delete enables', async () => {
    const annotations: CoreImageAnnotation[] = [
      { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 }
    ]
    const onSelect = vi.fn()
    const { getByRole, getByLabelText } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" defaultValue={annotations} onSelect={onSelect} />
    )
    const shape = getByRole('option', { name: 'Rectangle annotation' })
    const remove = getByRole('button', { name: 'Delete' })
    expect(remove).toBeDisabled()
    expect(shape.querySelector('rect')).toHaveAttribute('fill-opacity', '0.1')
    expect(shape.querySelector('rect')).toHaveAttribute('stroke-width', '2')

    fireEvent.pointerDown(shape)
    fireEvent.click(shape)

    expect(remove).toBeEnabled()
    expect(onSelect).toHaveBeenLastCalledWith(annotations[0])
    expect(shape.querySelector('rect')).toHaveAttribute('stroke-width', '3')

    fireEvent.click(getByLabelText(/Image annotation canvas/))
    expect(remove).toBeDisabled()
    expect(onSelect).toHaveBeenLastCalledWith(null)
  })

  it('keeps the last queued freehand move before the release point', async () => {
    const onChange = vi.fn()
    const { getByRole, getByLabelText, container } = await renderLoadedAnnotation(
      <ImageAnnotation src="/scene.jpg" onChange={onChange} />
    )
    fireEvent.click(getByRole('button', { name: 'Freehand' }))
    const canvas = getByLabelText(/Image annotation canvas/)
    vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
    try {
      fireEvent.pointerDown(canvas, { clientX: 80, clientY: 60, button: 0, pointerId: 1 })
      fireEvent.pointerMove(document, { clientX: 160, clientY: 120, pointerId: 1 })
      fireEvent.pointerMove(document, { clientX: 240, clientY: 60, pointerId: 1 })
      expect(vi.getTimerCount()).toBe(1)
      expect(onChange).not.toHaveBeenCalled()
      fireEvent.pointerUp(document, { clientX: 240, clientY: 180, pointerId: 1 })
      expect(vi.getTimerCount()).toBe(0)
    } finally {
      vi.useRealTimers()
    }

    expect(onChange).toHaveBeenCalledTimes(1)
    const annotations = onChange.mock.calls.at(-1)?.[0] as CoreImageAnnotation[]
    const stroke = annotations[0]
    expect(stroke).toMatchObject({
      type: 'freehand',
      points: [
        { x: 0.1, y: 0.1 },
        { x: 0.3, y: 0.1 },
        { x: 0.3, y: 0.3 }
      ]
    })
    expect(onChange).toHaveBeenLastCalledWith(annotations, { type: 'add', annotation: stroke })

    const ink = [
      ...container.querySelectorAll('[data-tiger-annotation-shape="freehand"] path')
    ].find((node) => node.getAttribute('stroke') !== 'transparent')
    expect(ink).toHaveAttribute('fill', 'none')
    expect(ink).toHaveAttribute('d', 'M 80 60 L 240 60 L 240 180')
    expect(canvas).toHaveAttribute('preserveAspectRatio', 'none')
    expect(canvas.getAttribute('viewBox')).toBe('0 0 800 600')
    expect(canvas.parentElement).toHaveAttribute('data-tiger-annotation-frame')
    expect((canvas.parentElement as HTMLElement).style.width).toBe('800px')
    expect((canvas.parentElement as HTMLElement).style.height).toBe('600px')
  })

  it('has no accessibility violations', async () => {
    const { container } = await renderLoadedAnnotation(<ImageAnnotation src="/scene.jpg" />)
    await expectNoA11yViolationsIsolated(container)
  })

  describe('Edge Cases and Boundary', () => {
    it('calls onReady after the image loads', async () => {
      const onReady = vi.fn()
      await renderLoadedAnnotation(<ImageAnnotation src="/scene.jpg" onReady={onReady} />)

      expect(onReady).toHaveBeenCalledOnce()
    })

    it('renders custom image alt text', async () => {
      const { getByLabelText, container } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" alt="Floor plan" />
      )

      expect(getByLabelText(/Floor plan/)).toBeInTheDocument()
      expect(container.querySelector('img')).toHaveAttribute('aria-hidden', 'true')
      const img = container.querySelector('img')
      expect(img?.getAttribute('crossorigin')).toBe('anonymous')
      expect(img?.crossOrigin).toBe('anonymous')
    })

    it('disables tools and delete when disabled', async () => {
      const { getByRole } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" disabled />
      )

      expect(getByRole('button', { name: 'Rectangle' })).toBeDisabled()
      expect(getByRole('button', { name: 'Delete' })).toBeDisabled()
    })

    it('hides annotation labels when showLabels is false', async () => {
      const annotations: CoreImageAnnotation[] = [
        { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2, label: 'Face' }
      ]
      const { queryByText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" value={annotations} showLabels={false} />
      )

      expect(queryByText('Face')).not.toBeInTheDocument()
    })

    it('does not commit rectangles below the minimum size', async () => {
      const onChange = vi.fn()
      const { getByRole, getByLabelText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" minSize={0.1} onChange={onChange} />
      )

      fireEvent.click(getByRole('button', { name: 'Rectangle' }))
      const canvas = getByLabelText(/Image annotation canvas/)
      drawBox(canvas, { x: 80, y: 60 }, { x: 82, y: 62 })

      expect(onChange).not.toHaveBeenCalled()
    })

    it('commits polygon annotations after three points and Enter', async () => {
      const onChange = vi.fn()
      const { getByRole, getByLabelText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" onChange={onChange} />
      )

      fireEvent.click(getByRole('button', { name: 'Polygon' }))
      const canvas = getByLabelText(/Image annotation canvas/)
      fireEvent.click(canvas, { clientX: 80, clientY: 60 })
      fireEvent.click(canvas, { clientX: 240, clientY: 60 })
      fireEvent.click(canvas, { clientX: 240, clientY: 180 })
      fireEvent.keyDown(canvas, { key: 'Enter' })

      expect(onChange.mock.lastCall[0][0]).toMatchObject({ type: 'polygon' })
    })

    it('prevents drawing while readonly', async () => {
      const onChange = vi.fn()
      const { getByLabelText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" readonly tool="rectangle" onChange={onChange} />
      )

      const canvas = getByLabelText(/Image annotation canvas/)
      drawBox(canvas, { x: 80, y: 60 }, { x: 240, y: 180 })

      expect(onChange).not.toHaveBeenCalled()
    })

    it('does not collide with an existing rectangle-1 id', async () => {
      const onChange = vi.fn()
      const existing: CoreImageAnnotation[] = [
        { id: 'rectangle-1', type: 'rectangle', x: 0.7, y: 0.7, width: 0.1, height: 0.1 }
      ]
      const { getByRole, getByLabelText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" defaultValue={existing} onChange={onChange} />
      )
      fireEvent.click(getByRole('button', { name: 'Rectangle' }))
      drawBox(getByLabelText(/Image annotation canvas/), { x: 80, y: 60 }, { x: 240, y: 180 })
      const next = onChange.mock.lastCall[0] as CoreImageAnnotation[]
      expect(next[1]?.id).not.toBe('rectangle-1')
      expect(next).toHaveLength(2)
    })

    it('stops drawing after pointercancel', async () => {
      const onChange = vi.fn()
      const { getByRole, getByLabelText } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" onChange={onChange} />
      )
      fireEvent.click(getByRole('button', { name: 'Rectangle' }))
      const canvas = getByLabelText(/Image annotation canvas/)
      fireEvent.pointerDown(canvas, { clientX: 80, clientY: 60, button: 0, pointerId: 1 })
      fireEvent.pointerCancel(document, { clientX: 80, clientY: 60, pointerId: 1 })
      fireEvent.pointerMove(document, { clientX: 240, clientY: 180, pointerId: 1 })
      fireEvent.pointerUp(document, { clientX: 240, clientY: 180, pointerId: 1 })
      expect(onChange).not.toHaveBeenCalled()
    })

    it('names the canvas from locale', async () => {
      const { getByLabelText } = render(
        <ConfigProvider locale={zhCN}>
          <ImageAnnotation src="/scene.jpg" />
        </ConfigProvider>
      )
      await waitFor(() =>
        expect(
          getByLabelText(new RegExp(zhCN.imageEditor!.annotationCanvasAriaLabel!))
        ).toBeInTheDocument()
      )
    })

    it('shows an error instead of a spinner when src fails', async () => {
      const { getByLabelText, getByRole, getByText, queryByLabelText } = render(
        <ImageAnnotation src="/missing.jpg" />
      )
      await waitFor(() =>
        expect(getByLabelText('Failed to load image for annotation')).toBeInTheDocument()
      )
      expect(getByText('Could not load this image.')).toBeInTheDocument()
      expect(getByRole('button', { name: 'Retry' })).toBeInTheDocument()
      expect(queryByLabelText('Loading image for annotation')).not.toBeInTheDocument()
    })

    it('does not select shapes when disabled', async () => {
      const onSelect = vi.fn()
      const annotations: CoreImageAnnotation[] = [
        { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 }
      ]
      const { getByRole } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" value={annotations} disabled onSelect={onSelect} />
      )
      fireEvent.pointerDown(getByRole('option', { name: 'Rectangle annotation' }))
      expect(onSelect).not.toHaveBeenCalled()
    })

    it('keeps a controlled selectedId when onSelect is ignored', async () => {
      const annotations: CoreImageAnnotation[] = [
        { id: 'face', type: 'rectangle', x: 0.1, y: 0.1, width: 0.2, height: 0.2 },
        { id: 'other', type: 'ellipse', x: 0.5, y: 0.5, width: 0.1, height: 0.1 }
      ]
      const { getByRole } = await renderLoadedAnnotation(
        <ImageAnnotation src="/scene.jpg" value={annotations} selectedId="face" />
      )
      fireEvent.pointerDown(getByRole('option', { name: 'Ellipse annotation' }))
      expect(getByRole('option', { name: 'Rectangle annotation' })).toHaveAttribute(
        'aria-selected',
        'true'
      )
    })

    it.each(['Escape', 'pointercancel'])(
      'discards a queued freehand move on %s',
      async (cancel) => {
        const onChange = vi.fn()
        const { getByRole, getByLabelText } = await renderLoadedAnnotation(
          <ImageAnnotation src="/scene.jpg" onChange={onChange} />
        )
        fireEvent.click(getByRole('button', { name: 'Freehand' }))
        const canvas = getByLabelText(/Image annotation canvas/)
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
        try {
          fireEvent.pointerDown(canvas, { clientX: 80, clientY: 60, button: 0, pointerId: 1 })
          fireEvent.pointerMove(document, { clientX: 240, clientY: 60, pointerId: 1 })
          expect(vi.getTimerCount()).toBe(1)
          if (cancel === 'Escape') {
            fireEvent.keyDown(canvas, { key: 'Escape' })
          } else {
            fireEvent.pointerCancel(document, { clientX: 240, clientY: 60, pointerId: 1 })
          }
          fireEvent.pointerUp(document, { clientX: 240, clientY: 180, pointerId: 1 })
          expect(vi.getTimerCount()).toBe(0)
          expect(onChange).not.toHaveBeenCalled()
        } finally {
          vi.useRealTimers()
        }
      }
    )

    it('renders 100 annotations without calling findIndex on the value array', async () => {
      const annotations: CoreImageAnnotation[] = Array.from({ length: 100 }, (_, i) => ({
        id: 'item-' + i,
        type: 'rectangle',
        x: 0.01 * i,
        y: 0.1,
        width: 0.005,
        height: 0.05,
        label: 'Label ' + i
      }))
      const findIndexSpy = vi.spyOn(annotations, 'findIndex')
      try {
        const { getByRole, getAllByRole, rerender } = await renderLoadedAnnotation(
          <ImageAnnotation src="/scene.jpg" value={annotations} />
        )
        expect(getAllByRole('option')).toHaveLength(100)
        expect(findIndexSpy).not.toHaveBeenCalled()

        const next = annotations.map((item) => ({ ...item }))
        const nextFindIndexSpy = vi.spyOn(next, 'findIndex')
        try {
          rerender(<ImageAnnotation src="/scene.jpg" value={next} showLabels={false} />)
          expect(getAllByRole('option')).toHaveLength(100)
          expect(nextFindIndexSpy).not.toHaveBeenCalled()
        } finally {
          nextFindIndexSpy.mockRestore()
        }

        const listbox = getByRole('listbox')
        listbox.focus()
        fireEvent.keyDown(listbox, { key: 'ArrowRight' })
        expect(document.activeElement).toHaveAccessibleName('Label 0, Rectangle annotation')
        fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' })
        expect(document.activeElement).toHaveAccessibleName('Label 1, Rectangle annotation')

        // In-place mutations on the same array reference must stay visible.
        const swapped = annotations.slice(2)
        swapped.unshift(annotations[1], annotations[0])
        annotations.splice(0, annotations.length, ...swapped)
        rerender(<ImageAnnotation src="/scene.jpg" value={annotations} alt="v2" />)
        expect(findIndexSpy).not.toHaveBeenCalled()
        const afterSwap = getAllByRole('option')
        expect(afterSwap[0]).toHaveAccessibleName('Label 1, Rectangle annotation')
        expect(afterSwap[1]).toHaveAccessibleName('Label 0, Rectangle annotation')
        fireEvent.keyDown(afterSwap[0], { key: 'ArrowRight' })
        expect(document.activeElement).toBe(afterSwap[1])

        listbox.focus()
        fireEvent.keyDown(listbox, { key: 'ArrowRight' })
        expect(document.activeElement).toBe(afterSwap[0])

        // Exclude the canvas keydown handler's single active-id lookup from render counts.
        findIndexSpy.mockClear()
        const extra: CoreImageAnnotation = {
          id: 'item-100',
          type: 'rectangle',
          x: 0.2,
          y: 0.2,
          width: 0.005,
          height: 0.05,
          label: 'Label 100'
        }
        annotations.push(extra)
        rerender(<ImageAnnotation src="/scene.jpg" value={annotations} alt="v3" />)
        expect(findIndexSpy).not.toHaveBeenCalled()
        const afterPush = getAllByRole('option')
        fireEvent.keyDown(afterPush[afterPush.length - 1], { key: 'ArrowRight' })
        expect(document.activeElement).toBe(afterPush[0])
      } finally {
        findIndexSpy.mockRestore()
      }
    })
  })
})
