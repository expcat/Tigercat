/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, fireEvent, waitFor } from '@testing-library/vue'
import { CropUpload } from '@expcat/tigercat-vue/CropUpload'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils'

function createFile(name: string, size: number, type = 'image/png'): File {
  const content = new ArrayBuffer(size)
  return new File([content], name, { type })
}

function stubCropCanvas(): { drawn: string[]; restore: () => void } {
  const originalGetContext = HTMLCanvasElement.prototype.getContext
  const originalToBlob = HTMLCanvasElement.prototype.toBlob
  const originalWidth = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  const originalHeight = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientHeight')
  const drawn: string[] = []
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', {
    configurable: true,
    value: 400
  })
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    value: 400
  })
  vi.stubGlobal(
    'Image',
    class MockImage {
      naturalWidth = 40
      naturalHeight = 40
      crossOrigin = ''
      onload: (() => void) | null = null
      onerror: (() => void) | null = null
      private value = ''
      get src(): string {
        return this.value
      }
      set src(value: string) {
        this.value = value
        queueMicrotask(() => this.onload?.())
      }
    }
  )
  Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
    configurable: true,
    value: () => ({ drawImage: (img: { src: string }) => drawn.push(img.src) })
  })
  Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
    configurable: true,
    value: (cb: BlobCallback) => cb(new Blob(['ok'], { type: 'image/png' }))
  })
  return {
    drawn,
    restore: () => {
      vi.unstubAllGlobals()
      Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
        configurable: true,
        value: originalGetContext
      })
      Object.defineProperty(HTMLCanvasElement.prototype, 'toBlob', {
        configurable: true,
        value: originalToBlob
      })
      if (originalWidth) Object.defineProperty(HTMLElement.prototype, 'clientWidth', originalWidth)
      if (originalHeight)
        Object.defineProperty(HTMLElement.prototype, 'clientHeight', originalHeight)
    }
  }
}

describe('CropUpload', () => {
  beforeEach(() => {
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:crop')
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.restoreAllMocks()
  })

  describe('Rendering', () => {
    it('renders default trigger text', () => {
      const { container } = render(CropUpload)
      expect(container.textContent).toContain('Select image')
    })

    it('uses component locale for default trigger text', () => {
      const { container } = render(CropUpload, { props: { locale: zhCN } })
      expect(container.textContent).toContain('选择图片')
    })

    it('renders custom slot content without the default aria-label', () => {
      const { container } = render(CropUpload, {
        slots: {
          default: '<span data-testid="custom">上传头像</span>'
        }
      })
      expect(container.querySelector('[data-testid="custom"]')).toBeInTheDocument()
      expect(container.querySelector('[aria-label="Select image to crop and upload"]')).toBeNull()
    })

    it('preserves an explicit aria-label for an icon-only trigger', () => {
      const { getByRole } = render(CropUpload, {
        attrs: { 'aria-label': 'Upload company logo' },
        slots: { default: '<svg aria-hidden="true" />' }
      })
      expect(getByRole('button')).toHaveAccessibleName('Upload company logo')
    })

    it('uses the explicit id for the trigger and file input', () => {
      const { container, getByRole } = render(CropUpload, {
        attrs: { id: 'avatar-picker' }
      })
      expect(getByRole('button')).toHaveAttribute('id', 'avatar-picker')
      expect(container.querySelector('input[type="file"]')).toHaveAttribute(
        'id',
        'avatar-picker-input'
      )
    })

    it('has a visually hidden file input with default accept', () => {
      const { container } = render(CropUpload)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      expect(input).toHaveAttribute('accept', 'image/*')
      expect(input.className).toContain('sr-only')
    })
  })

  describe('File Selection', () => {
    it('opens the crop modal after a valid image is selected', async () => {
      const { container, getByText } = render(CropUpload)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      Object.defineProperty(input, 'files', {
        value: [createFile('avatar.png', 32)],
        configurable: true
      })
      await fireEvent.change(input)
      expect(getByText('Crop image')).toBeInTheDocument()
    })

    it('emits error for oversize files', async () => {
      const { container, emitted, queryByText } = render(CropUpload, { props: { maxSize: 10 } })
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      Object.defineProperty(input, 'files', {
        value: [createFile('big.png', 40)],
        configurable: true
      })
      await fireEvent.change(input)
      expect(emitted().error).toBeTruthy()
      expect(queryByText('Crop image')).toBeNull()
    })

    it('crops the selected file instead of cropperProps.src and keeps its name', async () => {
      const stub = stubCropCanvas()
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:selected-crop')
      try {
        const { container, emitted, getByText } = render(CropUpload, {
          props: {
            cropperProps: { src: 'data:image/png;base64,other' } as unknown as Record<
              string,
              unknown
            >
          }
        })
        const input = container.querySelector('input[type="file"]') as HTMLInputElement
        Object.defineProperty(input, 'files', {
          value: [createFile('chosen.png', 32)],
          configurable: true
        })
        await fireEvent.change(input)
        await waitFor(() => expect(getByText('Confirm crop')).not.toBeDisabled())
        await fireEvent.click(getByText('Confirm crop'))
        await waitFor(() => expect(emitted()['crop-complete']).toHaveLength(1))
        expect(stub.drawn).toEqual(['blob:selected-crop'])
        const result = emitted()['crop-complete'][0][0] as { file: File }
        expect(result.file.name).toBe('chosen.png')
      } finally {
        stub.restore()
      }
    })
  })

  describe('Accessibility', () => {
    it('passes axe on the default trigger', async () => {
      const { container } = render(CropUpload)
      await expectNoA11yViolations(container)
    })
  })
})
