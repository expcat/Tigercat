/**
 * @vitest-environment happy-dom
 */

import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  applyImageLoadError,
  applyImageLoadSuccess,
  clampImageGroupPreviewIndex,
  createImageLoadState,
  createCropperImageLoader,
  formatImagePreviewAriaLabel,
  CROP_ASPECT_PRESETS,
  cropAspectPresetLabelKey,
  getCropperHandleStyle,
  imageCropperBaseStyles,
  imageCropperSizeHostClasses,
  imageCropperToolButtonClasses,
  imageCropperToolbarClasses,
  imagePreviewChromeStyles,
  resolvePressedCropAspectPreset,
  imagePreviewCloseBtnClasses,
  imagePreviewNavNextClasses,
  imagePreviewNavPrevClasses,
  getCropperDisplaySize,
  planCropperDisplaySize,
  resolveCropperAvailableSize,
  CROP_HANDLES,
  clampScale,
  constrainCropRect,
  resizeCropRect,
  moveCropRect,
  getInitialCropRect,
  cropCanvas,
  nudgeCropHandle,
  getImageLabels,
  getTouchDistance,
  toCSSSize,
  resetImageLoadState,
  resolveImageHoverPlacement,
  resolveImagePreviewEnabled,
  resolveImagePreviewSrc
} from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import type { CropRect } from '@expcat/tigercat-core'
import { calculateTransform, getPreviewNavState } from '../../packages/core/src/utils/image-utils'

describe('image-utils — preview and load state', () => {
  it('formats preview names from a locale template and fallback alt', () => {
    expect(formatImagePreviewAriaLabel('Preview {alt}', 'Cat', 'image')).toBe('Preview Cat')
    expect(formatImagePreviewAriaLabel('Preview {alt}', '  ', 'image')).toBe('Preview image')
    expect(formatImagePreviewAriaLabel('预览 {alt}', undefined, '图片')).toBe('预览 图片')
  })

  it('reads image names from locale objects, not a language id', () => {
    expect(getImageLabels().previewAriaLabel).toBe(enUS.image?.previewAriaLabel)
    expect(getImageLabels({ locale: 'zh-CN' }).previewAriaLabel).toBe(enUS.image?.previewAriaLabel)
    expect(getImageLabels(zhCN).previewAriaLabel).toBe('预览 {alt}')
    expect(getImageLabels(zhCN).groupAriaLabel).toBe('图片组')
  })

  it('disables preview when the group preview flag is false', () => {
    expect(resolveImagePreviewEnabled(true)).toBe(true)
    expect(resolveImagePreviewEnabled(true, false)).toBe(false)
    expect(resolveImagePreviewEnabled(false, true)).toBe(false)
  })

  it('places hover overlay on the logical inline-end side', () => {
    expect(resolveImageHoverPlacement('ltr')).toBe('right')
    expect(resolveImageHoverPlacement('rtl')).toBe('left')
  })

  it('resets load state on src change and switches to fallback only once', () => {
    const initial = createImageLoadState('/a.jpg', false)
    expect(initial.actualSrc).toBe('/a.jpg')
    expect(initial.loading).toBe(true)

    const lazyHidden = resetImageLoadState('/b.jpg', true, false)
    expect(lazyHidden.actualSrc).toBe('')
    expect(lazyHidden.error).toBe(false)

    const inView = resetImageLoadState('/b.jpg', true, true)
    expect(inView.actualSrc).toBe('/b.jpg')

    const afterFallback = applyImageLoadError(inView, '/fallback.jpg')
    expect(afterFallback.actualSrc).toBe('/fallback.jpg')
    expect(afterFallback.error).toBe(false)
    expect(afterFallback.loading).toBe(true)

    const afterFallbackError = applyImageLoadError(afterFallback, '/fallback.jpg')
    expect(afterFallbackError.error).toBe(true)
    expect(resolveImagePreviewSrc(afterFallbackError, '/b.jpg')).toBeUndefined()

    const loaded = applyImageLoadSuccess(afterFallback)
    expect(loaded.loading).toBe(false)
    expect(resolveImagePreviewSrc(loaded, '/b.jpg')).toBe('/fallback.jpg')
  })

  it('clamps group preview index into the current list', () => {
    expect(clampImageGroupPreviewIndex(4, 3)).toBe(2)
    expect(clampImageGroupPreviewIndex(-1, 3)).toBe(0)
    expect(clampImageGroupPreviewIndex(0, 0)).toBe(0)
  })
})

describe('image-utils — class generators', () => {
  it('CROP_HANDLES exposes all 8 directions', () => {
    expect(CROP_HANDLES).toHaveLength(8)
    expect(new Set(CROP_HANDLES)).toEqual(new Set(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w']))
  })

  it('centers handle knobs on the crop edge', () => {
    const rect: CropRect = { x: 10, y: 20, width: 100, height: 80 }
    expect(getCropperHandleStyle('nw', rect)).toEqual({
      top: '20px',
      left: '10px',
      transform: 'translate(-50%, -50%)'
    })
    expect(getCropperHandleStyle('e', rect)).toEqual({
      top: '60px',
      left: '110px',
      transform: 'translate(-50%, -50%)'
    })
    expect(getCropperHandleStyle('s', rect)).toEqual({
      top: '100px',
      left: '60px',
      transform: 'translate(-50%, -50%)'
    })
  })

  it('fits the bitmap into the container without upscaling', () => {
    expect(getCropperDisplaySize(800, 600, 400, 400)).toEqual({ width: 400, height: 300 })
    expect(getCropperDisplaySize(100, 50, 400, 400)).toEqual({ width: 100, height: 50 })
    expect(getCropperDisplaySize(0, 50, 400, 400)).toBeNull()
  })

  it('places lightbox chrome with logical insets above the bitmap', () => {
    expect(imagePreviewNavPrevClasses).toContain('tiger-image-preview-nav--prev')
    expect(imagePreviewNavNextClasses).toContain('tiger-image-preview-nav--next')
    expect(imagePreviewCloseBtnClasses).toContain('tiger-image-preview-close')
    expect(imagePreviewNavPrevClasses).not.toContain('inset-inline-start')
    expect(imagePreviewChromeStyles['.tiger-image-preview-nav--prev']).toMatchObject({
      insetInlineStart: '1rem'
    })
    expect(imagePreviewChromeStyles['.tiger-image-preview-nav--next']).toMatchObject({
      insetInlineEnd: '1rem'
    })
    expect(imagePreviewChromeStyles['.tiger-image-preview-close']).toMatchObject({
      insetInlineEnd: '1rem'
    })
    expect(imagePreviewChromeStyles['.tiger-image-preview-chrome'].zIndex).toBe('2')
    expect(imagePreviewChromeStyles['.tiger-image-preview-img'].zIndex).toBe('1')
  })

  it('keeps the crop ratio toolbar in a column above the stage', () => {
    expect(imageCropperSizeHostClasses).toContain('tiger-image-cropper')
    expect(imageCropperSizeHostClasses).toContain('flex-col')
    expect(imageCropperToolbarClasses).toBe('tiger-image-cropper-toolbar')
    expect(imageCropperToolButtonClasses).toBe('tiger-image-cropper-tool')
    expect(imageCropperBaseStyles['.tiger-image-cropper']).toMatchObject({
      display: 'flex',
      flexDirection: 'column'
    })
    expect(imageCropperBaseStyles['.tiger-image-cropper-toolbar']).toMatchObject({
      display: 'flex',
      flexFlow: 'row wrap',
      width: '100%'
    })
    expect(imageCropperBaseStyles['.tiger-image-cropper-tool']).toMatchObject({
      border: '1px solid var(--tiger-border)',
      background: 'var(--tiger-surface)'
    })
    expect(imageCropperBaseStyles['.tiger-image-cropper-tool[aria-pressed="true"]']).toMatchObject({
      background: 'var(--tiger-primary)',
      color: 'var(--tiger-primary-foreground)'
    })
    expect(CROP_ASPECT_PRESETS).toEqual(['1:1', '4:3', '16:9', 'free'])
    expect(cropAspectPresetLabelKey('16:9')).toBe('sixteenNine')
    expect(resolvePressedCropAspectPreset('4:3', 1)).toBe('4:3')
    expect(resolvePressedCropAspectPreset(undefined, 1)).toBe('1:1')
    expect(resolvePressedCropAspectPreset(undefined, 4 / 3)).toBe('4:3')
    expect(resolvePressedCropAspectPreset(undefined, 16 / 9)).toBe('16:9')
    expect(resolvePressedCropAspectPreset(undefined, undefined)).toBe('free')
    expect(resolvePressedCropAspectPreset(undefined, 2)).toBeUndefined()
  })

  it('fits by width when height is unconstrained', () => {
    expect(getCropperDisplaySize(800, 600, 800, 0)).toEqual({ width: 800, height: 600 })
    expect(getCropperDisplaySize(640, 400, 800, 0)).toEqual({ width: 640, height: 400 })
  })
})

describe('image-utils — cropper available size and resize plan', () => {
  it('ignores content-sized host height unless style sets a constraint', () => {
    expect(resolveCropperAvailableSize(720, 200)).toEqual({ width: 720, height: 0 })
    expect(resolveCropperAvailableSize(720, 200, { minHeight: 200 })).toEqual({
      width: 720,
      height: 0
    })
    expect(resolveCropperAvailableSize(720, 200, { height: 300 })).toEqual({
      width: 720,
      height: 300
    })
    expect(resolveCropperAvailableSize(720, 180, { maxHeight: '240px' })).toEqual({
      width: 720,
      height: 240
    })
    expect(resolveCropperAvailableSize(720, 180, { height: '100%' })).toEqual({
      width: 720,
      height: 180
    })
  })

  it('does not shrink when the host width is unchanged', () => {
    expect(planCropperDisplaySize(800, 600, 400, 0, 400, 300)).toBeNull()
  })

  it('skips a collapsed host instead of snapping back to intrinsic size', () => {
    expect(planCropperDisplaySize(800, 600, 0, 0, 10, 8)).toBeNull()
  })

  it('plans a smaller bitmap when the host actually narrows', () => {
    expect(planCropperDisplaySize(800, 600, 400, 0, 800, 600)).toEqual({
      width: 400,
      height: 300
    })
  })
})

describe('image-utils — clampScale', () => {
  it('returns value when within bounds', () => {
    expect(clampScale(1.5, 0.5, 3)).toBe(1.5)
  })

  it('clamps to min when below', () => {
    expect(clampScale(0.1, 0.5, 3)).toBe(0.5)
  })

  it('clamps to max when above', () => {
    expect(clampScale(10, 0.5, 3)).toBe(3)
  })

  it('handles equal min/max', () => {
    expect(clampScale(5, 1, 1)).toBe(1)
  })
})

describe('image-utils — calculateTransform', () => {
  it('builds translate + scale string', () => {
    expect(calculateTransform(1.5, 10, -20)).toBe('translate(10px, -20px) scale(1.5)')
  })

  it('handles zero values', () => {
    expect(calculateTransform(1, 0, 0)).toBe('translate(0px, 0px) scale(1)')
  })
})

describe('image-utils — getPreviewNavState', () => {
  it('returns no prev/next for single image', () => {
    expect(getPreviewNavState(0, 1)).toEqual({ hasPrev: false, hasNext: false, counter: '' })
  })

  it('first of many: no prev, has next, counter shown', () => {
    expect(getPreviewNavState(0, 3)).toEqual({ hasPrev: false, hasNext: true, counter: '1 / 3' })
  })

  it('middle: both prev and next', () => {
    expect(getPreviewNavState(1, 3)).toEqual({ hasPrev: true, hasNext: true, counter: '2 / 3' })
  })

  it('last: prev only', () => {
    expect(getPreviewNavState(2, 3)).toEqual({ hasPrev: true, hasNext: false, counter: '3 / 3' })
  })

  it('clamps an out-of-range index before computing the counter', () => {
    expect(getPreviewNavState(9, 3)).toEqual({ hasPrev: true, hasNext: false, counter: '3 / 3' })
  })

  it('empty gallery has no nav', () => {
    expect(getPreviewNavState(0, 0)).toEqual({ hasPrev: false, hasNext: false, counter: '' })
  })
})

describe('image-utils — constrainCropRect', () => {
  it('keeps valid rect untouched', () => {
    const r: CropRect = { x: 10, y: 10, width: 50, height: 50 }
    expect(constrainCropRect(r, 200, 200)).toEqual(r)
  })

  it('clamps width/height to image bounds', () => {
    const r: CropRect = { x: 0, y: 0, width: 500, height: 500 }
    expect(constrainCropRect(r, 100, 100)).toEqual({ x: 0, y: 0, width: 100, height: 100 })
  })

  it('clamps position so rect stays inside', () => {
    const r: CropRect = { x: 90, y: 90, width: 50, height: 50 }
    const out = constrainCropRect(r, 100, 100)
    expect(out.x).toBe(50)
    expect(out.y).toBe(50)
  })

  it('clamps negative position to 0', () => {
    const r: CropRect = { x: -20, y: -10, width: 50, height: 50 }
    const out = constrainCropRect(r, 100, 100)
    expect(out.x).toBe(0)
    expect(out.y).toBe(0)
  })

  it('enforces aspect ratio (wider currentRatio → shrinks width)', () => {
    const r: CropRect = { x: 0, y: 0, width: 100, height: 50 } // ratio 2
    const out = constrainCropRect(r, 200, 200, 1)
    expect(out.width).toBe(50)
    expect(out.height).toBe(50)
  })

  it('enforces aspect ratio (narrower currentRatio → shrinks height)', () => {
    const r: CropRect = { x: 0, y: 0, width: 50, height: 100 } // ratio 0.5
    const out = constrainCropRect(r, 200, 200, 1)
    expect(out.width).toBe(50)
    expect(out.height).toBe(50)
  })

  it('ignores aspectRatio when 0 or negative', () => {
    const r: CropRect = { x: 0, y: 0, width: 100, height: 50 }
    expect(constrainCropRect(r, 200, 200, 0)).toEqual(r)
    expect(constrainCropRect(r, 200, 200, -1)).toEqual(r)
  })
})

describe('image-utils — resizeCropRect', () => {
  const base: CropRect = { x: 50, y: 50, width: 100, height: 100 }
  const W = 400
  const H = 400

  it('resizes from se handle (grow)', () => {
    const out = resizeCropRect(base, 'se', 30, 40, W, H)
    expect(out.width).toBe(130)
    expect(out.height).toBe(140)
    expect(out.x).toBe(50)
    expect(out.y).toBe(50)
  })

  it('resizes from nw handle (move corner inward)', () => {
    const out = resizeCropRect(base, 'nw', 20, 20, W, H)
    expect(out.x).toBe(70)
    expect(out.y).toBe(70)
    expect(out.width).toBe(80)
    expect(out.height).toBe(80)
  })

  it('resizes from n handle (only y/height)', () => {
    const out = resizeCropRect(base, 'n', 0, 30, W, H)
    expect(out.y).toBe(80)
    expect(out.height).toBe(70)
    expect(out.width).toBe(100)
  })

  it('enforces minimum width when shrinking from west', () => {
    const out = resizeCropRect(base, 'w', 200, 0, W, H, undefined, 30, 30)
    // width would go negative, clamp to minW=30, x adjusts back
    expect(out.width).toBe(30)
    expect(out.x).toBe(120) // 50 + 100 - 30
  })

  it('enforces minimum height when shrinking from north', () => {
    const out = resizeCropRect(base, 'n', 0, 200, W, H, undefined, 30, 30)
    expect(out.height).toBe(30)
    expect(out.y).toBe(120) // 50 + 100 - 30
  })

  it('enforces minimum dimensions on east handle (no x adjust)', () => {
    const small: CropRect = { x: 50, y: 50, width: 30, height: 30 }
    const out = resizeCropRect(small, 'e', -100, 0, W, H, undefined, 20, 20)
    expect(out.width).toBe(20)
    expect(out.x).toBe(50)
  })

  it('keeps the opposite corner fixed when SE hits the image edge', () => {
    const nearEdge: CropRect = { x: 160, y: 160, width: 20, height: 20 }
    const out = resizeCropRect(nearEdge, 'se', 80, 80, 200, 200)
    expect(out.x).toBe(160)
    expect(out.y).toBe(160)
    expect(out.width).toBe(40)
    expect(out.height).toBe(40)
  })

  it('enforces aspect ratio for n handle (width follows height, bottom stays)', () => {
    const out = resizeCropRect(base, 'n', 0, 50, W, H, 1)
    expect(out).toEqual({ x: 75, y: 100, width: 50, height: 50 })
  })

  it('enforces aspect ratio for e handle (height follows width, west stays)', () => {
    const out = resizeCropRect(base, 'e', 50, 0, W, H, 1)
    expect(out.width).toBe(150)
    expect(out.height).toBe(150)
    expect(out.x).toBe(50)
  })

  it('keeps the opposite corner fixed when aspect-locking nw', () => {
    const out = resizeCropRect(base, 'nw', 0, 20, W, H, 1)
    expect(out).toEqual({ x: 70, y: 70, width: 80, height: 80 })
  })

  it('enforces aspect ratio for corner handle (se) and keeps the northwest corner', () => {
    const out = resizeCropRect(base, 'se', 30, 80, W, H, 1)
    expect(out.width).toBe(out.height)
    expect(out.x).toBe(50)
    expect(out.y).toBe(50)
  })

  it('shrinks a locked corner when only the horizontal key changes', () => {
    const rect: CropRect = { x: 41, y: 15, width: 160, height: 120 }
    const out = nudgeCropHandle(rect, 'se', 'ArrowLeft', 1, 240, 150, 4 / 3)
    expect(out).not.toEqual(rect)
    expect(out?.width).toBeCloseTo(159)
    expect(out?.height).toBeCloseTo(119.25)
    expect((out?.width ?? 0) / (out?.height ?? 1)).toBeCloseTo(4 / 3)
  })

  it.each([
    // e handle with the rect hugging the top edge: height cannot grow past
    // the centered room, so the width must follow instead of breaking 1:1
    [{ x: 10, y: 0, width: 40, height: 40 }, 'e', 40, 0, { x: 10, y: 0, width: 40, height: 40 }],
    // se corner near the bottom-right bitmap corner: the anchor stays put
    [
      { x: 60, y: 60, width: 20, height: 20 },
      'se',
      80,
      80,
      { x: 60, y: 60, width: 40, height: 40 }
    ],
    // s handle with the rect hugging the left edge: width follows the room
    [{ x: 0, y: 10, width: 40, height: 40 }, 's', 0, 40, { x: 0, y: 10, width: 40, height: 40 }]
  ] as const)(
    'keeps the locked ratio when %s handle hits the edge',
    (rect, handle, dx, dy, want) => {
      const out = resizeCropRect(rect, handle, dx, dy, 100, 100, 1)
      expect(out.width / out.height).toBeCloseTo(1)
      expect(out).toEqual(want)
    }
  )
})

describe('image-utils — moveCropRect', () => {
  const base: CropRect = { x: 50, y: 50, width: 100, height: 100 }

  it('moves within bounds', () => {
    expect(moveCropRect(base, 10, 20, 400, 400)).toEqual({ x: 60, y: 70, width: 100, height: 100 })
  })

  it('clamps movement at right/bottom edge', () => {
    expect(moveCropRect(base, 500, 500, 200, 200)).toEqual({
      x: 100,
      y: 100,
      width: 100,
      height: 100
    })
  })

  it('clamps movement at left/top edge', () => {
    expect(moveCropRect(base, -200, -200, 400, 400)).toEqual({
      x: 0,
      y: 0,
      width: 100,
      height: 100
    })
  })
})

describe('image-utils — getInitialCropRect', () => {
  it('centers a 80% rect inside the image (no aspect)', () => {
    const r = getInitialCropRect(200, 100)
    expect(r.width).toBeCloseTo(160)
    expect(r.height).toBeCloseTo(80)
    expect(r.x).toBeCloseTo(20)
    expect(r.y).toBeCloseTo(10)
  })

  it('shrinks width when aspect ratio is taller than container', () => {
    const r = getInitialCropRect(200, 100, 1) // square inside 200x100
    // cropW=160, cropH=80 → 160/80=2 > 1 → cropW = 80
    expect(r.width).toBeCloseTo(80)
    expect(r.height).toBeCloseTo(80)
  })

  it('shrinks height when aspect ratio is wider than container', () => {
    const r = getInitialCropRect(100, 200, 1)
    // cropW=80, cropH=160 → 80/160=0.5 < 1 → cropH = 80
    expect(r.width).toBeCloseTo(80)
    expect(r.height).toBeCloseTo(80)
  })

  it('ignores aspectRatio when 0 or negative', () => {
    const r0 = getInitialCropRect(200, 100, 0)
    expect(r0.width).toBeCloseTo(160)
    const rNeg = getInitialCropRect(200, 100, -1)
    expect(rNeg.width).toBeCloseTo(160)
  })

  it('grows to an achievable minimum after locking the aspect ratio', () => {
    const rect = getInitialCropRect(800, 600, 1, 20, 500)
    expect(rect.width).toBeGreaterThanOrEqual(500)
    expect(rect.height).toBeGreaterThanOrEqual(500)
    expect(rect.width / rect.height).toBeCloseTo(1)
    expect(rect.x + rect.width).toBeLessThanOrEqual(800)
    expect(rect.y + rect.height).toBeLessThanOrEqual(600)
  })
})

describe('image-utils — cropCanvas', () => {
  const canvases: HTMLCanvasElement[] = []

  function makeImage(naturalW: number, naturalH: number): HTMLImageElement {
    const img = document.createElement('img')
    Object.defineProperty(img, 'naturalWidth', { value: naturalW, configurable: true })
    Object.defineProperty(img, 'naturalHeight', { value: naturalH, configurable: true })
    return img
  }

  beforeEach(() => {
    canvases.length = 0
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      drawImage: vi.fn(),
      save: vi.fn(),
      restore: vi.fn(),
      translate: vi.fn(),
      rotate: vi.fn(),
      scale: vi.fn(),
      beginPath: vi.fn(),
      arc: vi.fn(),
      clip: vi.fn()
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.toBlob = vi.fn((callback: BlobCallback) => {
      callback(new Blob(['x'], { type: 'image/png' }))
    }) as unknown as typeof HTMLCanvasElement.prototype.toBlob
    const original = document.createElement.bind(document)
    vi.spyOn(document, 'createElement').mockImplementation(
      (tag: string, options?: ElementCreationOptions) => {
        const el = original(tag, options)
        if (tag === 'canvas') canvases.push(el as HTMLCanvasElement)
        return el
      }
    )
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('produces a canvas sized to scaled crop rect', async () => {
    const img = makeImage(800, 600)
    const rect: CropRect = { x: 10, y: 20, width: 100, height: 50 }
    const blob = await cropCanvas(img, rect, 400, 300)
    // displayed 400x300, natural 800x600 → scale 2x
    expect(canvases.at(-1)?.width).toBe(200)
    expect(canvases.at(-1)?.height).toBe(100)
    expect(blob).toBeInstanceOf(Blob)
  })

  it('respects custom output type and quality', async () => {
    const img = makeImage(100, 100)
    const rect: CropRect = { x: 0, y: 0, width: 50, height: 50 }
    const blob = await cropCanvas(img, rect, 100, 100, 'image/jpeg', 0.5)
    expect(canvases.at(-1)?.width).toBe(50)
    expect(canvases.at(-1)?.height).toBe(50)
    expect(blob.type).toBe('image/png')
  })

  it('keeps the crop-rect size when rotating, matching the preview selection', async () => {
    const img = makeImage(100, 100)
    const rect: CropRect = { x: 0, y: 0, width: 50, height: 100 }
    await cropCanvas(img, rect, 100, 100, 'image/png', 0.92, { rotation: 90 })
    // The selection stays in display coordinates: 90° no longer swaps edges.
    expect(canvases.at(-1)?.width).toBe(50)
    expect(canvases.at(-1)?.height).toBe(100)
  })

  it('maps a rotated flipped source onto the transformed preview selection', async () => {
    const img = makeImage(640, 400)
    const rect: CropRect = { x: 40, y: 80, width: 200, height: 150 }
    const displayWidth = 320
    const displayHeight = 200
    type DrawOp =
      | { type: 'translate'; x: number; y: number }
      | { type: 'scale'; x: number; y: number }
      | { type: 'rotate'; angle: number }
    const stack: DrawOp[][] = [[]]
    let drawn: unknown[] = []
    let drawOps: DrawOp[] = []
    const current = () => stack[stack.length - 1] ?? []
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      save: () => {
        stack.push(current().slice())
      },
      restore: () => {
        stack.pop()
      },
      translate: (x: number, y: number) => {
        current().push({ type: 'translate', x, y })
      },
      scale: (x: number, y: number) => {
        current().push({ type: 'scale', x, y })
      },
      rotate: (angle: number) => {
        current().push({ type: 'rotate', angle })
      },
      drawImage: (...args: unknown[]) => {
        drawn = args
        drawOps = current().slice()
      },
      beginPath: vi.fn(),
      arc: vi.fn(),
      clip: vi.fn()
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext

    await cropCanvas(img, rect, displayWidth, displayHeight, 'image/jpeg', 0.8, {
      rotation: 90,
      flipX: true
    })

    // A viewBox-only SVG draws at the 300×150 default object size unless the
    // destination rectangle is explicit. That is smaller than this natural size.
    const svgDefaultWidth = 300
    const svgDefaultHeight = 150
    const destW = typeof drawn[3] === 'number' ? drawn[3] : svgDefaultWidth
    const destH = typeof drawn[4] === 'number' ? drawn[4] : svgDefaultHeight
    const u = 180 / 640
    const v = 130 / 400
    let x = u * destW
    let y = v * destH
    for (let index = drawOps.length - 1; index >= 0; index -= 1) {
      const op = drawOps[index]
      if (!op) continue
      if (op.type === 'translate') {
        x += op.x
        y += op.y
      } else if (op.type === 'scale') {
        x *= op.x
        y *= op.y
      } else {
        const cos = Math.cos(op.angle)
        const sin = Math.sin(op.angle)
        const nextX = x * cos - y * sin
        const nextY = x * sin + y * cos
        x = nextX
        y = nextY
      }
    }

    const centerX = displayWidth / 2
    const centerY = displayHeight / 2
    let previewX = u * displayWidth - centerX
    let previewY = v * displayHeight - centerY
    previewX = -previewX
    const cos = Math.cos(Math.PI / 2)
    const sin = Math.sin(Math.PI / 2)
    const rotatedX = previewX * cos - previewY * sin
    const rotatedY = previewX * sin + previewY * cos
    const canvas = canvases.at(-1)
    expect(canvas).toBeTruthy()
    const expectedX = ((rotatedX + centerX - rect.x) / rect.width) * (canvas?.width ?? 0)
    const expectedY = ((rotatedY + centerY - rect.y) / rect.height) * (canvas?.height ?? 0)
    expect(x).toBeCloseTo(expectedX)
    expect(y).toBeCloseTo(expectedY)
  })

  it('throws when display size or crop rect is not a finite area', async () => {
    const img = makeImage(100, 100)
    const rect: CropRect = { x: 0, y: 0, width: 50, height: 50 }
    await expect(cropCanvas(img, rect, 0, 100)).rejects.toThrow(/finite display size/)
    await expect(cropCanvas(img, { x: 0, y: 0, width: 0, height: 10 }, 100, 100)).rejects.toThrow(
      /finite display size/
    )
  })
})

describe('image-utils — getTouchDistance', () => {
  it('computes Euclidean distance between two touches', () => {
    const a = { clientX: 0, clientY: 0 } as unknown as Touch
    const b = { clientX: 3, clientY: 4 } as unknown as Touch
    expect(getTouchDistance(a, b)).toBe(5)
  })

  it('returns 0 when touches are at same position', () => {
    const a = { clientX: 10, clientY: 10 } as unknown as Touch
    const b = { clientX: 10, clientY: 10 } as unknown as Touch
    expect(getTouchDistance(a, b)).toBe(0)
  })
})

describe('image preview demo viewports', () => {
  it.each([
    'examples/example/vue3/src/examples/image/05/demo.json',
    'examples/example/vue3/src/examples/image-preview/01/demo.json',
    'examples/example/vue3/src/examples/image-preview/02/demo.json',
    'examples/example/react/src/examples/image/05/demo.json',
    'examples/example/react/src/examples/image-preview/01/demo.json',
    'examples/example/react/src/examples/image-preview/02/demo.json'
  ])('%s minHeight fits 90vh preview and does not freeze height', (relativePath) => {
    const demo = JSON.parse(readFileSync(resolve(process.cwd(), relativePath), 'utf-8')) as {
      viewport: { mode: string; minHeight: number; maxHeight: number; height?: number }
    }
    expect(demo.viewport.mode).toBe('auto')
    expect(demo.viewport.minHeight).toBeGreaterThanOrEqual(520)
    expect(demo.viewport.maxHeight).toBeGreaterThanOrEqual(720)
    expect(demo.viewport).not.toHaveProperty('height')
  })
})

describe('image cropper demo copy', () => {
  it.each([
    'examples/example/vue3/src/examples/image-cropper/04/demo.json',
    'examples/example/react/src/examples/image-cropper/04/demo.json'
  ])('%s crops the displayed selection instead of swapping edges', (relativePath) => {
    const demo = JSON.parse(readFileSync(resolve(process.cwd(), relativePath), 'utf-8')) as {
      description: string
    }
    expect(demo.description).not.toContain('旋转会交换宽高')
    expect(demo.description).toContain('显示选区')
  })
})

describe('image-utils — toCSSSize', () => {
  it('returns undefined for undefined input', () => {
    expect(toCSSSize(undefined)).toBeUndefined()
  })

  it('appends px to numbers', () => {
    expect(toCSSSize(120)).toBe('120px')
    expect(toCSSSize(0)).toBe('0px')
  })

  it('passes through string values unchanged', () => {
    expect(toCSSSize('50%')).toBe('50%')
    expect(toCSSSize('auto')).toBe('auto')
    expect(toCSSSize('10rem')).toBe('10rem')
  })
})

describe('createCropperImageLoader cancellation', () => {
  class MockImage {
    src = ''
    crossOrigin = ''
    naturalWidth = 0
    naturalHeight = 0
    onload: (() => void) | null = null
    onerror: (() => void) | null = null
    removeAttribute = vi.fn((name: string) => {
      if (name === 'src') this.src = ''
    })
  }

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('cancels the pending image when src changes without cancelling the loaded replacement', () => {
    const created: MockImage[] = []
    vi.stubGlobal(
      'Image',
      class extends MockImage {
        constructor() {
          super()
          created.push(this)
        }
      }
    )

    const loader = createCropperImageLoader()
    const first = { onLoad: vi.fn(), onError: vi.fn() }
    const second = { onLoad: vi.fn(), onError: vi.fn() }

    loader.load('https://example.com/a.png', first)
    const staleOnload = created[0].onload
    loader.load('https://example.com/b.png', second)

    expect(created).toHaveLength(2)
    expect(created[0].crossOrigin).toBe('anonymous')
    expect(created[0].onload).toBeNull()
    expect(created[0].onerror).toBeNull()
    expect(created[0].removeAttribute).toHaveBeenCalledWith('src')
    expect(created[0].src).toBe('')

    staleOnload?.()
    expect(first.onLoad).not.toHaveBeenCalled()
    expect(first.onError).not.toHaveBeenCalled()

    created[1].naturalWidth = 120
    created[1].naturalHeight = 80
    created[1].onload?.()
    expect(second.onLoad).toHaveBeenCalledTimes(1)
    expect(second.onLoad).toHaveBeenCalledWith(created[1], 120, 80)

    loader.dispose()
    expect(created[1].removeAttribute).not.toHaveBeenCalled()
    expect(created[1].src).toBe('https://example.com/b.png')
  })

  it('cancels a pending image on dispose and never invokes its callbacks', () => {
    const created: MockImage[] = []
    vi.stubGlobal(
      'Image',
      class extends MockImage {
        constructor() {
          super()
          created.push(this)
        }
      }
    )

    const loader = createCropperImageLoader()
    const callbacks = { onLoad: vi.fn(), onError: vi.fn() }

    loader.load('https://example.com/pending.png', callbacks)
    loader.dispose()
    loader.dispose()

    expect(created).toHaveLength(1)
    expect(created[0].onload).toBeNull()
    expect(created[0].onerror).toBeNull()
    expect(created[0].removeAttribute).toHaveBeenCalledTimes(1)
    expect(created[0].removeAttribute).toHaveBeenCalledWith('src')
    expect(created[0].src).toBe('')
    expect(callbacks.onLoad).not.toHaveBeenCalled()
    expect(callbacks.onError).not.toHaveBeenCalled()
  })
})
