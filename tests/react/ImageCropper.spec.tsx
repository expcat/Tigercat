/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { act, render, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { ImageCropper } from '@expcat/tigercat-react/ImageCropper'
import type { ImageCropperRef } from '@expcat/tigercat-react/ImageCropper'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolationsIsolated } from '../utils/react'
import { MockResizeObserver } from '../utils/mock-observers'

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    value: 800
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    value: 600
  })

  vi.stubGlobal(
    'Image',
    class MockImage {
      naturalWidth = 800
      naturalHeight = 600
      src = ''
      onload: (() => void) | null = null
      onerror: (() => void) | null = null

      constructor() {
        setTimeout(() => {
          if (this.src.includes('fail') || this.src.includes('invalid')) {
            this.onerror?.()
            return
          }
          this.onload?.()
        }, 0)
      }
    }
  )
})

const renderLoadedCropper = async (element: React.ReactElement) => {
  const result = render(element)
  await waitFor(() =>
    expect(
      result.container.querySelector('[data-image-cropper-status="ready"]')
    ).toBeInTheDocument()
  )
  return result
}

describe('ImageCropper', () => {
  it('shows loading state initially', () => {
    const { container } = render(<ImageCropper src="/test.jpg" />)
    expect(container.querySelector('[data-image-cropper-status="loading"]')).toBeInTheDocument()
  })

  it('applies className', () => {
    const { container } = render(<ImageCropper src="/test.jpg" className="custom-cropper" />)
    expect(container.firstElementChild?.className).toContain('custom-cropper')
  })

  it('forwards id onto the root', () => {
    const { container } = render(<ImageCropper src="/test.jpg" id="crop-root" data-demo="yes" />)
    expect(container.firstElementChild).toHaveAttribute('id', 'crop-root')
    expect(container.firstElementChild).toHaveAttribute('data-demo', 'yes')
  })

  it('uses the loading name from locale while the image is pending', () => {
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <ImageCropper src="/test.jpg" />
      </ConfigProvider>
    )
    expect(container.querySelector('[data-image-cropper]')).toHaveAttribute(
      'aria-label',
      '正在加载待裁剪图片'
    )
  })

  it('shows an error when the image fails to load', async () => {
    const { container } = render(<ImageCropper src="/fail.jpg" />)
    await waitFor(() =>
      expect(container.querySelector('[data-image-cropper-status="error"]')).toBeInTheDocument()
    )
    expect(container.querySelector('[data-image-cropper-stage]')).not.toBeInTheDocument()
    expect(container.querySelector('[data-crop-tools]')).not.toBeInTheDocument()
  })

  it('treats invalid intrinsic dimensions as a failed load', async () => {
    vi.stubGlobal(
      'Image',
      class InvalidImage {
        naturalWidth = 0
        naturalHeight = Number.POSITIVE_INFINITY
        onload: (() => void) | null = null
        onerror: (() => void) | null = null

        set src(_value: string) {
          this.onload?.()
        }
      }
    )

    const { container } = render(<ImageCropper src="/invalid.jpg" />)
    await waitFor(() =>
      expect(container.querySelector('[data-image-cropper-status="error"]')).toBeInTheDocument()
    )
    expect(container.innerHTML).not.toMatch(/NaN|Infinity/)
  })

  it('renders with guides prop', async () => {
    const { container } = await renderLoadedCropper(<ImageCropper src="/test.jpg" guides />)
    expect(container.querySelectorAll('[data-guide="true"]')).toHaveLength(4)
  })

  it('puts aspect presets in a toolbar above the stage', async () => {
    const { container } = render(<ImageCropper src="/test.jpg" />)
    expect(container.querySelector('[data-crop-tools]')).not.toBeInTheDocument()

    await waitFor(() =>
      expect(container.querySelector('[data-image-cropper-status="ready"]')).toBeInTheDocument()
    )
    const host = container.querySelector('[data-image-cropper]') as HTMLElement
    const tools = host.querySelector('[data-crop-tools]') as HTMLElement
    const stage = host.querySelector('[data-image-cropper-stage]') as HTMLElement
    expect(host.className).toContain('flex-col')
    expect(tools.className).toContain('tiger-image-cropper-toolbar')
    expect(tools.compareDocumentPosition(stage) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(
      Array.from(tools.querySelectorAll('[data-crop-preset]')).map((node) =>
        node.getAttribute('data-crop-preset')
      )
    ).toEqual(['1:1', '4:3', '16:9', 'free'])
    for (const button of tools.querySelectorAll('[data-crop-preset], [data-crop-action]')) {
      expect(button.tagName).toBe('BUTTON')
      expect(button.className).toContain('tiger-image-cropper-tool')
    }
    expect(tools.querySelector('[role="group"]')).toHaveAttribute('aria-label', 'Crop ratio')
    expect(tools.querySelector('[data-crop-preset="free"]')).toHaveAttribute('aria-pressed', 'true')

    fireEvent.click(tools.querySelector('[data-crop-preset="16:9"]')!)
    expect(host).toHaveAttribute('data-crop-aspect', '16:9')
    expect(tools.querySelector('[data-crop-preset="16:9"]')).toHaveAttribute('aria-pressed', 'true')
    expect(tools.querySelector('[data-crop-preset="free"]')).toHaveAttribute(
      'aria-pressed',
      'false'
    )
  })

  it('highlights a numeric ratio on the matching toolbar button', async () => {
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" aspectRatio={1} />
    )
    expect(container.querySelector('[data-crop-preset="1:1"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
  })

  it('follows aspectPreset updates from the parent', async () => {
    const onCropChange = vi.fn()
    const { container, rerender } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" aspectPreset="1:1" onCropChange={onCropChange} />
    )
    expect(container.querySelector('[data-crop-preset="1:1"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(onCropChange).toHaveBeenLastCalledWith({ x: 160, y: 60, width: 480, height: 480 })

    rerender(<ImageCropper src="/test.jpg" aspectPreset="16:9" onCropChange={onCropChange} />)
    expect(container.querySelector('[data-crop-preset="16:9"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(container.querySelector('[data-image-cropper]')).toHaveAttribute(
      'data-crop-aspect',
      '16:9'
    )
    expect(onCropChange).toHaveBeenLastCalledWith({ x: 80, y: 120, width: 640, height: 360 })

    rerender(<ImageCropper src="/test.jpg" onCropChange={onCropChange} />)
    expect(container.querySelector('[data-crop-preset="free"]')).toHaveAttribute(
      'aria-pressed',
      'true'
    )
    expect(container.querySelector('[data-image-cropper]')).toHaveAttribute('data-crop-aspect', '')
    expect(onCropChange).toHaveBeenLastCalledWith({ x: 80, y: 60, width: 640, height: 480 })
  })

  it('moves crop area with pointer drag and clamps to image bounds', async () => {
    const onCropChange = vi.fn()
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
    )

    const moveArea = container.querySelector('[data-crop-move]') as HTMLElement
    fireEvent.pointerDown(moveArea, { pointerId: 1, clientX: 100, clientY: 100, button: 0 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 140, clientY: 130 })
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 160, clientY: 150 })
    expect(onCropChange.mock.calls.slice(-2)).toEqual([
      [{ x: 120, y: 90, width: 640, height: 480 }],
      [{ x: 140, y: 110, width: 640, height: 480 }]
    ])
    const beforeClamp = onCropChange.mock.calls.length

    fireEvent.pointerDown(moveArea, { pointerId: 1, clientX: 140, clientY: 130, button: 0 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: -1000, clientY: -1000 })
    fireEvent.pointerUp(document, { pointerId: 1, clientX: -1200, clientY: -1200 })
    expect(onCropChange.mock.calls).toHaveLength(beforeClamp + 1)

    expect(onCropChange).toHaveBeenLastCalledWith({ x: 0, y: 0, width: 640, height: 480 })
  })

  it('stops resizing after pointercancel', async () => {
    const onCropChange = vi.fn()
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
    )
    const handle = container.querySelector('[data-crop-handle="e"]') as HTMLElement
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 640, clientY: 300, button: 0 })
    onCropChange.mockClear()
    fireEvent.pointerCancel(document, { pointerId: 1 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 700, clientY: 300 })
    expect(onCropChange).not.toHaveBeenCalled()
  })

  it('resizes crop area with a handle and preserves aspect ratio', async () => {
    const onCropChange = vi.fn()
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" aspectRatio={1} onCropChange={onCropChange} />
    )

    const handle = container.querySelector('[data-crop-handle="e"]') as HTMLElement
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 640, clientY: 300, button: 0 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 680, clientY: 300 })
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 700, clientY: 300 })

    const last = onCropChange.mock.calls.at(-1)?.[0] as { width: number; height: number; x: number }
    expect(last.width).toBe(540)
    expect(last.width).toBe(last.height)
    expect(last.x).toBe(160)
  })

  it('moves crop area with keyboard and shift acceleration', async () => {
    const onCropChange = vi.fn()
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
    )

    const moveArea = container.querySelector('[data-crop-move]') as HTMLElement
    fireEvent.keyDown(moveArea, { key: 'ArrowRight' })
    expect(onCropChange).toHaveBeenLastCalledWith({ x: 81, y: 60, width: 640, height: 480 })

    fireEvent.keyDown(moveArea, { key: 'ArrowDown', shiftKey: true })
    expect(onCropChange).toHaveBeenLastCalledWith({ x: 81, y: 70, width: 640, height: 480 })
  })

  it('resizes crop area with keyboard and respects min width', async () => {
    const onCropChange = vi.fn()
    const { container } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" minWidth={630} onCropChange={onCropChange} />
    )

    const handle = container.querySelector('[data-crop-handle="e"]') as HTMLElement
    fireEvent.pointerDown(handle, { pointerId: 1, clientX: 720, clientY: 300, button: 0 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 700, clientY: 300 })
    fireEvent.pointerMove(document, { pointerId: 1, clientX: 680, clientY: 300 })
    fireEvent.pointerUp(document, { pointerId: 1, clientX: 680, clientY: 300 })

    expect(onCropChange).toHaveBeenLastCalledWith({ x: 80, y: 60, width: 630, height: 480 })
  })

  it('does not fire onReady again when only aspectRatio changes', async () => {
    const onReady = vi.fn()
    const { rerender } = await renderLoadedCropper(
      <ImageCropper src="/test.jpg" aspectRatio={1} onReady={onReady} />
    )
    expect(onReady).toHaveBeenCalledTimes(1)
    rerender(<ImageCropper src="/test.jpg" aspectRatio={16 / 9} onReady={onReady} />)
    expect(onReady).toHaveBeenCalledTimes(1)
  })

  it('returns a blob from getCropResult after load', async () => {
    const cropperRef = React.createRef<ImageCropperRef>()
    await renderLoadedCropper(<ImageCropper ref={cropperRef} src="/test.jpg" />)
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn()
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/png;base64,xx')
    HTMLCanvasElement.prototype.toBlob = ((cb: BlobCallback, _type?: string, _quality?: number) => {
      cb(new Blob(['x'], { type: 'image/png' }))
    }) as typeof HTMLCanvasElement.prototype.toBlob

    const result = await cropperRef.current!.getCropResult()
    expect(result.blob).toBeInstanceOf(Blob)
    expect(result.cropRect.width).toBeGreaterThan(0)
  })

  it('rejects getCropResult before the image is ready', async () => {
    const cropperRef = React.createRef<ImageCropperRef>()
    render(<ImageCropper ref={cropperRef} src="/test.jpg" />)
    await expect(cropperRef.current!.getCropResult()).rejects.toThrow('Image not loaded')
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations on the loaded cropper', async () => {
      const { container } = await renderLoadedCropper(
        <ConfigProvider locale={zhCN}>
          <ImageCropper src="/test.jpg" />
        </ConfigProvider>
      )
      const root = container.querySelector('[data-image-cropper-stage]')
      expect(root).toHaveAttribute('aria-label', '图片裁剪器')
      expect(container.querySelector('[data-crop-move]')).toHaveAttribute(
        'aria-label',
        '移动裁剪区域'
      )
      await expectNoA11yViolationsIsolated(container)
    })
  })

  it('hides guides when guides is false', async () => {
    const { container } = await renderLoadedCropper(<ImageCropper src="/test.jpg" guides={false} />)
    expect(container.querySelectorAll('[data-guide="true"]')).toHaveLength(0)
  })

  it('uses unique SVG mask ids for multiple instances', async () => {
    const { container } = await renderLoadedCropper(
      <>
        <ImageCropper src="/a.jpg" />
        <ImageCropper src="/b.jpg" />
      </>
    )

    await waitFor(() => expect(container.querySelectorAll('mask')).toHaveLength(2))
    const masks = Array.from(container.querySelectorAll('mask')).map((mask) => mask.id)
    expect(masks).toHaveLength(2)
    expect(new Set(masks).size).toBe(2)
    for (const mask of masks) {
      expect(container.querySelector(`[mask="url(#${mask})"]`)).toBeTruthy()
    }
  })

  it('shows an error when src is missing', async () => {
    const { container } = render(<ImageCropper src="" />)
    await waitFor(() =>
      expect(container.querySelector('[data-image-cropper-status="error"]')).toBeInTheDocument()
    )
  })

  describe('size host layout', () => {
    beforeEach(() => {
      MockResizeObserver.reset()
      vi.stubGlobal('ResizeObserver', MockResizeObserver)
    })

    it('does not write the fitted bitmap size onto the observed host', async () => {
      const { container } = await renderLoadedCropper(<ImageCropper src="/test.jpg" />)
      const host = container.querySelector('[data-image-cropper]') as HTMLElement
      const stage = container.querySelector('[data-image-cropper-stage]') as HTMLElement
      expect(host.style.width).toBe('')
      expect(host.style.height).toBe('')
      expect(stage.style.width).toBe('800px')
      expect(stage.style.height).toBe('600px')
    })

    it('ignores a collapsed host so the bitmap does not snap to intrinsic size', async () => {
      const onCropChange = vi.fn()
      const { container } = await renderLoadedCropper(
        <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
      )
      const host = container.querySelector('[data-image-cropper]') as HTMLElement
      const stage = container.querySelector('[data-image-cropper-stage]') as HTMLElement
      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      onCropChange.mockClear()
      Object.defineProperty(host, 'clientWidth', { configurable: true, value: 0 })
      Object.defineProperty(host, 'clientHeight', { configurable: true, value: 0 })
      MockResizeObserver.instances[0].trigger(0, 0)
      expect(stage.style.width).toBe('800px')
      expect(stage.style.height).toBe('600px')
      expect(onCropChange).not.toHaveBeenCalled()
    })

    it('remaps the displayed controlled crop after the parent declines a toolbar edit', async () => {
      const props = {
        src: '/test.jpg',
        cropRect: { x: 170, y: -10, width: 0, height: 60 },
        minWidth: 65,
        onCropChange: vi.fn()
      }
      const { container, rerender } = await renderLoadedCropper(<ImageCropper {...props} />)
      const move = container.querySelector('[data-crop-move]')!
      expect(move).toHaveStyle({ left: '170px', top: '0px', width: '65px', height: '60px' })
      rerender(<ImageCropper {...props} aspectPreset="1:1" />)
      expect(move).toHaveStyle({ height: '65px' })
      expect(props.onCropChange).not.toHaveBeenCalled()
      fireEvent.click(container.querySelector('[data-crop-preset="16:9"]')!)
      expect(props.onCropChange.mock.calls).toEqual([[{ x: 80, y: 120, width: 640, height: 360 }]])

      const host = container.querySelector('[data-image-cropper]')!
      Object.defineProperty(host, 'clientWidth', { configurable: true, value: 400 })
      act(() => MockResizeObserver.instances.at(-1)!.trigger(400, 300))
      expect(props.onCropChange).toHaveBeenLastCalledWith({
        x: 85,
        y: 0,
        width: 65,
        height: 36.5625
      })
      expect(move).toHaveStyle({ left: '170px', width: '65px', height: '36.5625px' })
    })

    it('remaps the crop when the host actually narrows', async () => {
      const onCropChange = vi.fn()
      const { container } = await renderLoadedCropper(
        <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
      )
      const host = container.querySelector('[data-image-cropper]') as HTMLElement
      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      onCropChange.mockClear()
      Object.defineProperty(host, 'clientWidth', { configurable: true, value: 400 })
      MockResizeObserver.instances[0].trigger(400, 300)
      await waitFor(() =>
        expect(container.querySelector('[data-image-cropper-stage]')).toHaveStyle({
          width: '400px',
          height: '300px'
        })
      )
      expect(onCropChange).toHaveBeenLastCalledWith({ x: 40, y: 30, width: 320, height: 240 })
    })

    it('remaps the crop when the host grows back to the bitmap', async () => {
      Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
        configurable: true,
        value: 400
      })
      const onCropChange = vi.fn()
      const { container } = await renderLoadedCropper(
        <ImageCropper src="/test.jpg" onCropChange={onCropChange} />
      )
      const host = container.querySelector('[data-image-cropper]') as HTMLElement
      await waitFor(() => expect(MockResizeObserver.instances).toHaveLength(1))
      expect(onCropChange).toHaveBeenLastCalledWith({ x: 40, y: 30, width: 320, height: 240 })
      onCropChange.mockClear()
      Object.defineProperty(host, 'clientWidth', { configurable: true, value: 800 })
      MockResizeObserver.instances[0].trigger(800, 600)
      await waitFor(() =>
        expect(container.querySelector('[data-image-cropper-stage]')).toHaveStyle({
          width: '800px',
          height: '600px'
        })
      )
      expect(onCropChange).toHaveBeenLastCalledWith({ x: 80, y: 60, width: 640, height: 480 })
    })
  })
})
