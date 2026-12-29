/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react'
import React from 'react'
import { CropUpload } from '@expcat/tigercat-react/CropUpload'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { expectNoA11yViolations } from '../utils/react'

function createFile(name: string, size: number, type = 'image/png'): File {
  const content = new ArrayBuffer(size)
  return new File([content], name, { type })
}

async function changeInputFile(input: HTMLInputElement, file: File): Promise<void> {
  Object.defineProperty(input, 'files', { value: [file], configurable: true })
  await act(async () => {
    fireEvent.change(input)
    await Promise.resolve()
  })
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
    it('renders a labelled file trigger', () => {
      render(<CropUpload />)
      expect(screen.getByText('Select image')).toBeInTheDocument()
      expect(screen.getByLabelText('Select image to crop and upload')).toBeInTheDocument()
    })

    it('uses component locale for default trigger text', () => {
      render(<CropUpload locale={zhCN} />)
      expect(screen.getByText('选择图片')).toBeInTheDocument()
    })

    it('does not override custom children with the default aria-label', () => {
      render(
        <CropUpload>
          <span>上传头像</span>
        </CropUpload>
      )
      expect(screen.getByText('上传头像')).toBeInTheDocument()
      expect(screen.queryByLabelText('Select image to crop and upload')).not.toBeInTheDocument()
    })

    it('preserves an explicit aria-label for an icon-only trigger', () => {
      render(
        <CropUpload aria-label="Upload company logo">
          <svg aria-hidden="true" />
        </CropUpload>
      )
      expect(screen.getByRole('button')).toHaveAccessibleName('Upload company logo')
    })

    it('applies accept filter to file input', () => {
      const { container } = render(<CropUpload accept="image/png" />)
      expect(container.querySelector('input[type="file"]')).toHaveAttribute('accept', 'image/png')
    })

    it('disables the hidden file input when disabled', () => {
      const { container } = render(<CropUpload disabled />)
      expect(container.querySelector('input[type="file"]')).toBeDisabled()
    })
  })

  describe('File Selection', () => {
    it('opens the crop modal after a valid image is selected', async () => {
      const { container } = render(<CropUpload />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await changeInputFile(input, createFile('avatar.png', 32))
      expect(URL.createObjectURL).toHaveBeenCalled()
      expect(screen.getByText('Crop image')).toBeInTheDocument()
    })

    it('calls onError for oversize files and does not open the modal', async () => {
      const onError = vi.fn()
      const { container } = render(<CropUpload maxSize={10} onError={onError} />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await changeInputFile(input, createFile('big.png', 40))
      expect(onError).toHaveBeenCalled()
      expect(screen.queryByText('Crop image')).not.toBeInTheDocument()
    })

    it('revokes the previous object URL when selecting another file', async () => {
      const { container } = render(<CropUpload />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await changeInputFile(input, createFile('a.png', 8))
      await changeInputFile(input, createFile('b.png', 8))
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:crop')
    })

    it('keeps confirm disabled until the cropper is ready', async () => {
      const { container } = render(<CropUpload />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      await changeInputFile(input, createFile('avatar.png', 32))
      const confirm = screen.getByRole('button', { name: 'Confirm crop' })
      expect(confirm).toBeDisabled()
    })

    it('crops the selected file instead of cropperProps.src and keeps its name', async () => {
      const stub = stubCropCanvas()
      vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:selected-crop')
      try {
        const onCropComplete = vi.fn()
        const cropperProps = {
          src: 'data:image/png;base64,other'
        } as unknown as NonNullable<React.ComponentProps<typeof CropUpload>['cropperProps']>
        const { container } = render(
          <CropUpload cropperProps={cropperProps} onCropComplete={onCropComplete} />
        )
        const input = container.querySelector('input[type="file"]') as HTMLInputElement
        await changeInputFile(input, createFile('chosen.png', 32))
        await waitFor(() =>
          expect(screen.getByRole('button', { name: 'Confirm crop' })).toBeEnabled()
        )
        fireEvent.click(screen.getByRole('button', { name: 'Confirm crop' }))
        await waitFor(() => expect(onCropComplete).toHaveBeenCalledTimes(1))
        expect(stub.drawn).toEqual(['blob:selected-crop'])
        expect(onCropComplete.mock.calls[0][0].file.name).toBe('chosen.png')
      } finally {
        stub.restore()
      }
    })
  })

  describe('Accessibility', () => {
    it('passes axe on the default trigger', async () => {
      const { container } = render(<CropUpload />)
      await expectNoA11yViolations(container)
    })
  })
})
