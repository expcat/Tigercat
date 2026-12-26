/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent, waitFor, screen } from '@testing-library/vue'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Upload } from '@expcat/tigercat-vue/Upload'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import {
  getImageViewerLabels,
  type UploadFile,
  type UploadRequestOptions
} from '@expcat/tigercat-core'
import { defineComponent, h, reactive } from 'vue'
import { axe, renderWithProps, expectNoA11yViolations } from '../utils'

const previewLabels = getImageViewerLabels()

describe('Upload', () => {
  describe('Rendering', () => {
    it('includes only successful URLs in native form values', async () => {
      const files: UploadFile[] = (
        ['ready', 'queued', 'uploading', 'error', 'success'] as const
      ).map((status) => ({
        uid: status,
        name: `${status}.txt`,
        status,
        url: `https://cdn.example/${status}.txt`
      }))
      const { container, rerender } = render(Upload, { props: { name: 'files', fileList: files } })

      const values = () =>
        Array.from(container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')).map(
          (input) => [input.name, input.value]
        )
      expect(values()).toEqual([['files', 'https://cdn.example/success.txt']])

      await rerender({ fileList: files.slice(0, -1) })
      expect(values()).toEqual([['files', '']])
    })

    it('reads FormItem fileList when the public list is omitted', () => {
      const { getByText } = render({
        components: { Form, FormItem, Upload },
        template: `<Form :model-value="{ files: [{ uid: '1', name: 'seeded.txt', status: 'success' }] }">
          <FormItem name="files" label="Files">
            <Upload />
          </FormItem>
        </Form>`
      })
      expect(getByText('seeded.txt')).toBeInTheDocument()
    })

    it('should render with default props', () => {
      const { container } = render(Upload)

      const input = container.querySelector('input[type="file"]')
      expect(input).toBeInTheDocument()

      const button = container.querySelector('button')
      expect(button).toBeInTheDocument()
      expect(button).toHaveTextContent('Select File')
    })

    it('should render with custom slot content', () => {
      const { getByText } = render(Upload, {
        slots: {
          default: 'Custom Upload Button'
        }
      })

      expect(getByText('Custom Upload Button')).toBeInTheDocument()
    })

    it('should render drag area when drag prop is true', () => {
      const { container } = renderWithProps(Upload, {
        drag: true
      })

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toBeInTheDocument()
      expect(dragArea).toHaveTextContent('Click to upload')
      expect(dragArea).toHaveTextContent('or drag and drop')
    })

    it('should honor default slot in drag area (Pages /upload 02)', () => {
      const { container } = render(Upload, {
        props: {
          drag: true,
          multiple: true,
          accept: '.pdf,.doc,.docx'
        },
        slots: {
          default: '点击或拖拽文档到此处'
        }
      })

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toBeInTheDocument()
      expect(dragArea).toHaveAttribute('role', 'button')
      expect(dragArea).toHaveTextContent('点击或拖拽文档到此处')
      expect(dragArea).not.toHaveTextContent('Click to upload')
      expect(dragArea).not.toHaveTextContent('or drag and drop')
      expect(container).not.toHaveTextContent('Accepted:')
    })

    it('should show accept info in drag area', () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        accept: 'image/*'
      })

      expect(container).toHaveTextContent('Accepted: image/*')
    })

    it('should show max size info in drag area', () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        maxSize: 5 * 1024 * 1024
      })

      expect(container).toHaveTextContent('Max size: 5.00 MB')
    })

    it('should use locale upload texts when provided', () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        accept: 'image/*',
        locale: {
          upload: {
            clickToUploadText: '点击上传',
            dragAndDropText: '或拖拽到此处',
            acceptInfoText: '支持：{accept}'
          }
        }
      })

      expect(container).toHaveTextContent('点击上传')
      expect(container).toHaveTextContent('或拖拽到此处')
      expect(container).toHaveTextContent('支持：image/*')
    })

    it('should prefer labels overrides over locale', () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        accept: 'image/*',
        locale: {
          upload: {
            acceptInfoText: '支持：{accept}'
          }
        },
        labels: {
          acceptInfoText: '仅允许：{accept}'
        }
      })

      expect(container).toHaveTextContent('仅允许：image/*')
      expect(container).not.toHaveTextContent('支持：image/*')
    })

    it('should use ConfigProvider locale when locale prop is not provided', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(
              ConfigProvider,
              {
                locale: {
                  upload: {
                    clickToUploadText: '点击上传',
                    dragAndDropText: '或拖拽到此处'
                  }
                }
              },
              {
                default: () => h(Upload, { drag: true })
              }
            )
        }
      })

      const { container } = render(Wrapper)
      expect(container).toHaveTextContent('点击上传')
      expect(container).toHaveTextContent('或拖拽到此处')
    })

    it('should use built-in zhCN Upload labels from ConfigProvider', () => {
      const Wrapper = defineComponent({
        setup() {
          return () =>
            h(
              ConfigProvider,
              { locale: zhCN },
              {
                default: () => h(Upload, { drag: true, accept: 'image/*' })
              }
            )
        }
      })

      const { container } = render(Wrapper)
      expect(container).toHaveTextContent('点击上传')
      expect(container).toHaveTextContent('或拖拽到此处')
      expect(container).toHaveTextContent('支持：image/*')
    })
  })

  it('updates queue, retry and an existing single-file notice with locale and labels', async () => {
    const files: UploadFile[] = [
      { uid: 'queued', name: 'queued.txt', status: 'queued' },
      { uid: 'failed', name: 'failed.txt', status: 'error' }
    ]
    const { container, getByRole, getByText, findByText, rerender } = render(Upload, {
      props: { drag: true, autoUpload: false, fileList: files, locale: zhCN }
    })
    expect(getByText('排队中')).toBeInTheDocument()
    expect(getByRole('button', { name: '重试 failed.txt' })).toBeInTheDocument()

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await fireEvent.change(input, {
      target: { files: [new File(['a'], 'first.txt'), new File(['b'], 'second.txt')] }
    })
    expect(await findByText('仅保留了第一个文件。')).toBeInTheDocument()

    await rerender({ locale: enUS })
    expect(getByText('Queued')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Retry failed.txt' })).toBeInTheDocument()
    expect(getByText('Only the first file was kept.')).toBeInTheDocument()

    await rerender({
      labels: {
        queuedStatusText: '待处理',
        retryFileAriaLabel: '再次上传 {fileName}',
        singleFileText: '只保留首项'
      }
    })
    expect(getByText('待处理')).toBeInTheDocument()
    expect(getByRole('button', { name: '再次上传 failed.txt' })).toBeInTheDocument()
    expect(getByText('只保留首项')).toBeInTheDocument()
  })

  describe('Props', () => {
    it('should set accept attribute on input', () => {
      const { container } = renderWithProps(Upload, {
        accept: 'image/*'
      })

      const input = container.querySelector('input[type="file"]')
      expect(input).toHaveAttribute('accept', 'image/*')
    })

    it('should set multiple attribute when multiple is true', () => {
      const { container } = renderWithProps(Upload, {
        multiple: true
      })

      const input = container.querySelector('input[type="file"]')
      expect(input).toHaveAttribute('multiple')
    })

    it('should disable input when disabled is true', () => {
      const { container } = renderWithProps(Upload, {
        disabled: true
      })

      const input = container.querySelector('input[type="file"]')
      expect(input).toBeDisabled()
    })

    it('should hide file list when showFileList is false', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ],
        showFileList: false
      })

      const fileList = container.querySelector('[role="list"]')
      expect(fileList).not.toBeInTheDocument()
    })
  })

  describe('Events', () => {
    it('settles synchronous customRequest errors once and retries successfully', async () => {
      const error = new Error('Request setup failed')
      const onError = vi.fn()
      const onSuccess = vi.fn()
      const customRequest = vi
        .fn(({ onSuccess }: UploadRequestOptions) => {
          onSuccess?.({ url: '/retry.txt' })
        })
        .mockImplementationOnce(() => {
          throw error
        })
      const { container, getByRole } = render(Upload, {
        props: { customRequest, onError, onSuccess }
      })
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'retry.txt', { type: 'text/plain' })

      await fireEvent.change(input, { target: { files: [file] } })

      await waitFor(() => expect(onError).toHaveBeenCalledOnce())
      expect(onError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ status: 'error', error: error.message, file })
      )
      expect(customRequest).toHaveBeenCalledOnce()

      await fireEvent.click(getByRole('button', { name: 'Retry retry.txt' }))

      await waitFor(() => expect(onSuccess).toHaveBeenCalledOnce())
      expect(onSuccess).toHaveBeenCalledWith(
        { url: '/retry.txt' },
        expect.objectContaining({ status: 'success', file })
      )
      expect(customRequest).toHaveBeenCalledTimes(2)
      expect(onError).toHaveBeenCalledOnce()
    })

    it('settles chunk-limit files on manual submit and keeps the queue moving', async () => {
      const onError = vi.fn()
      const customRequest = vi.fn(({ onSuccess }: UploadRequestOptions) => onSuccess?.({}))
      let uploadRef: { submit: () => Promise<void> } | undefined
      const Host = defineComponent({
        setup() {
          return () =>
            h(Upload, {
              ref: (instance) => {
                uploadRef = (instance ?? undefined) as { submit: () => Promise<void> } | undefined
              },
              autoUpload: false,
              queue: true,
              chunkSize: 1,
              customRequest,
              onError
            })
        }
      })
      const { container, getByText } = render(Host)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await fireEvent.change(input, {
        target: { files: [new File([new Uint8Array(10_001)], 'over.bin')] }
      })
      await uploadRef?.submit()

      await waitFor(() => expect(onError).toHaveBeenCalledOnce())
      expect(onError).toHaveBeenCalledWith(
        new Error('Upload exceeds the chunk limit of 10000'),
        expect.objectContaining({ name: 'over.bin', status: 'error' })
      )
      const errorRow = getByText('over.bin').closest('li')
      const errorText = getByText('Upload exceeds the chunk limit of 10000')
      expect(errorRow).toHaveAttribute('aria-describedby', errorText.id)
      expect(errorText.id).not.toBe('')

      await fireEvent.change(input, { target: { files: [new File(['k'], 'ok.txt')] } })
      await uploadRef?.submit()

      await waitFor(() => expect(customRequest).toHaveBeenCalledOnce())
      expect(customRequest.mock.calls[0]?.[0].file.name).toBe('ok.txt')
    })

    it('slices queued chunks once on submit and keeps customRequest order after queue-change', async () => {
      const file = new File(['abcdefghijkl'], 'queued.bin', { type: 'application/octet-stream' })
      let sliceCount = 0
      const originalSlice = file.slice.bind(file)
      file.slice = (start, end) => {
        sliceCount += 1
        return originalSlice(start, end)
      }
      const customRequest = vi.fn((req: UploadRequestOptions) => {
        req.onProgress?.(50)
        req.onSuccess?.({})
      })
      const onQueueChange = vi.fn((items: import('@expcat/tigercat-core').UploadQueueItem[]) => {
        for (const item of items) {
          item.chunks.reverse()
          if (item.chunks[0]) item.chunks[0].start = -1
        }
      })
      const onChunkProgress = vi.fn()
      let uploadRef: { submit: () => Promise<void> } | undefined
      const Host = defineComponent({
        setup() {
          return () =>
            h(Upload, {
              ref: (instance) => {
                uploadRef = (instance ?? undefined) as { submit: () => Promise<void> } | undefined
              },
              autoUpload: false,
              queue: true,
              chunkSize: 2,
              customRequest,
              onQueueChange,
              onChunkProgress
            })
        }
      })
      const { container } = render(Host)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await fireEvent.change(input, { target: { files: [file] } })
      expect(customRequest).not.toHaveBeenCalled()

      await uploadRef?.submit()

      await waitFor(() => expect(customRequest).toHaveBeenCalledTimes(6))
      expect(sliceCount).toBe(6)
      expect(customRequest.mock.calls.map(([req]) => req.chunkIndex)).toEqual([0, 1, 2, 3, 4, 5])
      expect(customRequest.mock.calls.map(([req]) => [req.chunk?.start, req.chunk?.end])).toEqual([
        [0, 2],
        [2, 4],
        [4, 6],
        [6, 8],
        [8, 10],
        [10, 12]
      ])
      expect(onChunkProgress).toHaveBeenCalledTimes(6)
      expect(onChunkProgress.mock.calls.map(([chunk]) => chunk.start)).toEqual([0, 2, 4, 6, 8, 10])
      expect(onQueueChange.mock.lastCall?.[0]?.[0]?.status).toBe('success')
    })

    it('should emit change event when file is selected', async () => {
      const onChange = vi.fn()
      const { container } = render(Upload, {
        props: {
          'onUpdate:fileList': onChange
        }
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should call onRemove once when a file is removed', async () => {
      const onRemove = vi.fn()
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ],
        onRemove
      })

      const removeButton = container.querySelector('[aria-label*="Remove"]') as HTMLButtonElement
      await fireEvent.click(removeButton)

      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(onRemove.mock.calls[0][1]).toEqual([])
    })

    it('should keep the file when onRemove returns false', async () => {
      const onRemove = vi.fn(() => false)
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ],
        onRemove
      })

      const removeButton = container.querySelector('[aria-label*="Remove"]') as HTMLButtonElement
      await fireEvent.click(removeButton)

      expect(onRemove).toHaveBeenCalledTimes(1)
      expect(container.textContent).toContain('test.jpg')
    })

    it('keeps files added while async removal is pending', async () => {
      let allowRemove: ((allowed: boolean) => void) | undefined
      const confirmation = new Promise<boolean>((resolve) => {
        allowRemove = resolve
      })
      const onRemove = vi.fn(() => confirmation)
      const onFileListChange = vi.fn()
      const { container, getByRole, getByText, queryByText } = render(Upload, {
        props: {
          multiple: true,
          autoUpload: false,
          onRemove,
          'onUpdate:fileList': onFileListChange
        }
      })
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await fireEvent.change(input, { target: { files: [new File(['a'], 'a.txt')] } })
      await waitFor(() => expect(getByText('a.txt')).toBeInTheDocument())
      await fireEvent.click(getByRole('button', { name: 'Remove a.txt' }))
      expect(onRemove).toHaveBeenCalledTimes(1)

      await fireEvent.change(input, { target: { files: [new File(['b'], 'b.txt')] } })
      await waitFor(() => expect(getByText('b.txt')).toBeInTheDocument())
      expect(getByText('a.txt')).toBeInTheDocument()

      allowRemove?.(true)
      await waitFor(() => expect(queryByText('a.txt')).not.toBeInTheDocument())

      expect(onFileListChange).toHaveBeenLastCalledWith([
        expect.objectContaining({ name: 'b.txt' })
      ])
      expect(getByText('b.txt')).toBeInTheDocument()
    })

    it('should emit exceed event when file limit is exceeded', async () => {
      const onExceed = vi.fn()
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test1.jpg',
            status: 'success'
          }
        ],
        limit: 1,
        onExceed
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test2.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(onExceed).toHaveBeenCalled()
      })
    })

    it('should emit preview event when preview button is clicked in picture-card mode', async () => {
      const onPreview = vi.fn()
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success',
            url: 'https://example.com/test.jpg'
          }
        ],
        listType: 'picture-card',
        onPreview
      })

      const previewButton = container.querySelector('[aria-label*="Preview"]') as HTMLButtonElement
      await fireEvent.click(previewButton)

      expect(onPreview).toHaveBeenCalled()
    })

    it('should accumulate multiple selected files into fileList', async () => {
      const { container, emitted } = renderWithProps(Upload, {
        multiple: true,
        fileList: []
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file1 = new File(['a'], 'a.txt', { type: 'text/plain' })
      const file2 = new File(['b'], 'b.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file1, file2],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(emitted()).toHaveProperty('update:fileList')
      })

      const updates = emitted()['update:fileList'] as unknown[]
      const last = updates[updates.length - 1] as [unknown]
      const lastList = last[0] as Array<{ name: string }>
      expect(lastList).toHaveLength(2)
      expect(lastList.map((f) => f.name)).toEqual(['a.txt', 'b.txt'])
    })
  })

  describe('File Validation', () => {
    it('should validate file type', async () => {
      const onChange = vi.fn()
      const { container, emitted } = renderWithProps(Upload, {
        accept: 'image/*',
        'onUpdate:fileList': onChange
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(emitted()).not.toHaveProperty('update:fileList')
      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })

    it('should validate file size', async () => {
      const onChange = vi.fn()
      const { container, emitted } = renderWithProps(Upload, {
        maxSize: 50,
        'onUpdate:fileList': onChange
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      // Create content that's definitely larger than 50 bytes
      const largeContent = 'x'.repeat(100)
      const file = new File([largeContent], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(emitted()).not.toHaveProperty('update:fileList')
      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })

    it('should prevent upload when beforeUpload returns false', async () => {
      const beforeUpload = vi.fn(() => false)
      const onChange = vi.fn()
      const { container, emitted } = renderWithProps(Upload, {
        beforeUpload,
        'onUpdate:fileList': onChange
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(beforeUpload).toHaveBeenCalled()
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(emitted()).not.toHaveProperty('update:fileList')
      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })

    it('should prevent upload when beforeUpload throws', async () => {
      const beforeUpload = vi.fn(() => {
        throw new Error('boom')
      })
      const onChange = vi.fn()
      const { container, emitted } = renderWithProps(Upload, {
        beforeUpload,
        'onUpdate:fileList': onChange
      })

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        expect(beforeUpload).toHaveBeenCalled()
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(emitted()).not.toHaveProperty('update:fileList')
      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })
  })

  describe('List Types', () => {
    it('should render text list by default', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ]
      })

      const fileList = container.querySelector('[role="list"]')
      expect(fileList).toBeInTheDocument()
    })

    it('should render picture card list when listType is picture-card', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success',
            url: 'https://example.com/test.jpg'
          }
        ],
        listType: 'picture-card'
      })

      const img = container.querySelector('img')
      expect(img).toBeInTheDocument()
      expect(img).toHaveAttribute('src', 'https://example.com/test.jpg')
      expect(container.querySelector('[aria-label="Preview test.jpg"]')).toBeInTheDocument()
    })

    it('reuses and revokes local picture-card object URLs', async () => {
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
      const file = new File(['image'], 'preview.png', { type: 'image/png' })
      const uploadFile = {
        uid: 'local-file',
        name: file.name,
        status: 'success' as const,
        file
      }

      try {
        const view = render(Upload, {
          props: { fileList: [uploadFile], listType: 'picture-card' }
        })
        await view.rerender({
          fileList: [{ ...uploadFile, progress: 50 }],
          listType: 'picture-card'
        })

        expect(createObjectURL).toHaveBeenCalledTimes(1)

        await view.rerender({ fileList: [], listType: 'picture-card' })
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview')

        await view.rerender({ fileList: [uploadFile], listType: 'picture-card' })
        view.unmount()
        expect(createObjectURL).toHaveBeenCalledTimes(2)
        expect(revokeObjectURL).toHaveBeenCalledTimes(2)
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('updates local thumbnails when controlled fileList replaces File with the same uid', async () => {
      const createObjectURL = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValueOnce('blob:first')
        .mockReturnValueOnce('blob:second')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
      const firstFile = new File(['first'], 'first.png', { type: 'image/png' })
      const secondFile = new File(['second'], 'second.png', { type: 'image/png' })
      const firstItem: UploadFile = {
        uid: 'same',
        name: 'first.png',
        status: 'ready',
        file: firstFile
      }

      try {
        const view = render(Upload, {
          props: { fileList: [firstItem], listType: 'picture-card' }
        })
        expect(view.container.querySelector('img')).toHaveAttribute('src', 'blob:first')

        await view.rerender({
          fileList: [{ ...firstItem, progress: 40 }],
          listType: 'picture-card'
        })
        expect(view.container.querySelector('img')).toHaveAttribute('src', 'blob:first')
        expect(createObjectURL).toHaveBeenCalledTimes(1)
        expect(revokeObjectURL).not.toHaveBeenCalled()

        const list = reactive([firstItem])
        await view.rerender({ fileList: list, listType: 'picture-card' })
        list[0].file = secondFile
        await view.rerender({ fileList: list, listType: 'picture-card' })
        await waitFor(() =>
          expect(view.container.querySelector('img')).toHaveAttribute('src', 'blob:second')
        )
        expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:first')

        await view.rerender({
          fileList: [
            {
              uid: 'same',
              name: 'remote.png',
              status: 'success',
              url: 'https://cdn.example/remote.png',
              file: secondFile
            }
          ],
          listType: 'picture-card'
        })
        expect(view.container.querySelector('img')).toHaveAttribute(
          'src',
          'https://cdn.example/remote.png'
        )
        view.unmount()
        expect(revokeObjectURL).toHaveBeenCalledTimes(2)
        expect(revokeObjectURL).not.toHaveBeenCalledWith('https://cdn.example/remote.png')
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('does not create or revoke object URLs for external previews', () => {
      const createObjectURL = vi.spyOn(URL, 'createObjectURL')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL')

      try {
        const view = renderWithProps(Upload, {
          fileList: [
            {
              uid: 'external-file',
              name: 'preview.png',
              status: 'success',
              url: 'https://example.com/preview.png',
              file: new File(['image'], 'preview.png', { type: 'image/png' })
            }
          ],
          listType: 'picture-card'
        })
        view.unmount()

        expect(createObjectURL).not.toHaveBeenCalled()
        expect(revokeObjectURL).not.toHaveBeenCalled()
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })
  })

  describe('States', () => {
    it('should show disabled state on button', () => {
      const { container } = renderWithProps(Upload, {
        disabled: true
      })

      const button = container.querySelector('button')
      expect(button).toBeDisabled()
    })

    it('should show disabled state on drag area', () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        disabled: true
      })

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toHaveAttribute('aria-disabled', 'true')
      expect(dragArea).toHaveAttribute('tabindex', '-1')
    })

    it('should display success status icon', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ]
      })

      const successIcon = container.querySelector('[aria-label="Success"]')
      expect(successIcon).toBeInTheDocument()
    })

    it('should display error status icon', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'error'
          }
        ]
      })

      const errorIcon = container.querySelector('[aria-label="Error"]')
      expect(errorIcon).toBeInTheDocument()
    })

    it('should display uploading status icon', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'uploading'
          }
        ]
      })

      const uploadingIcon = container.querySelector('[aria-label="Uploading"]')
      expect(uploadingIcon).toBeInTheDocument()
    })

    it('shows uploading progress on picture-card', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'uploading',
            progress: 40,
            url: 'https://example.com/test.jpg'
          }
        ],
        listType: 'picture-card'
      })

      const bar = container.querySelector('[role="progressbar"]')
      expect(bar).toHaveAttribute('aria-valuenow', '40')
      expect(container.querySelector('[aria-label="Uploading"]')).toBeInTheDocument()
    })
  })

  describe('Drag and Drop', () => {
    it('should handle drag over event', async () => {
      const { container } = renderWithProps(Upload, {
        drag: true
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement

      await fireEvent.dragOver(dragArea)

      // Should add dragging state classes
      expect(dragArea.className).toContain('cursor-copy')
    })

    it('should clear dragging state on drag leave', async () => {
      const { container } = renderWithProps(Upload, {
        drag: true
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement

      await fireEvent.dragOver(dragArea)
      expect(dragArea.className).toContain('cursor-copy')

      await fireEvent.dragLeave(dragArea)
      expect(dragArea.className).not.toContain('cursor-copy')
    })

    it('should handle drop event', async () => {
      const onChange = vi.fn()
      const { container } = render(Upload, {
        props: {
          drag: true,
          'onUpdate:fileList': onChange
        }
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      const dataTransfer = {
        files: [file]
      }

      await fireEvent.drop(dragArea, { dataTransfer })

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should open file dialog and accept drop when drag area has default slot', async () => {
      const onChange = vi.fn()
      const { container } = render(Upload, {
        props: {
          drag: true,
          'onUpdate:fileList': onChange
        },
        slots: {
          default: '点击或拖拽文档到此处'
        }
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      await fireEvent.click(dragArea)
      expect(clickSpy).toHaveBeenCalled()

      await fireEvent.drop(dragArea, { dataTransfer: { files: [file] } })

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should not handle drag events when disabled', async () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        disabled: true
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const initialClassName = dragArea.className

      await fireEvent.dragOver(dragArea)

      expect(dragArea.className).toBe(initialClassName)
    })

    it('should not process dropped files when disabled', async () => {
      const onChange = vi.fn()
      const { container } = render(Upload, {
        props: {
          drag: true,
          disabled: true,
          'onUpdate:fileList': onChange
        }
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      await fireEvent.drop(dragArea, { dataTransfer: { files: [file] } })

      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Keyboard Interaction', () => {
    it('should open file dialog on Enter/Space in drag mode', async () => {
      const { container } = renderWithProps(Upload, {
        drag: true
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      await fireEvent.keyDown(dragArea, { key: 'Enter' })
      await fireEvent.keyDown(dragArea, { key: ' ' })

      expect(clickSpy).toHaveBeenCalled()
    })

    it('should not open file dialog on keydown when disabled', async () => {
      const { container } = renderWithProps(Upload, {
        drag: true,
        disabled: true
      })

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      await fireEvent.keyDown(dragArea, { key: 'Enter' })
      await fireEvent.keyDown(dragArea, { key: ' ' })

      expect(clickSpy).not.toHaveBeenCalled()
    })
  })

  describe('Controlled and Uncontrolled', () => {
    it('should work in uncontrolled mode', async () => {
      const { container } = render(Upload)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await fireEvent.change(input)

      await waitFor(() => {
        const fileList = container.querySelector('[role="list"]')
        expect(fileList).toBeInTheDocument()
      })
    })
  })

  describe('Accessibility', () => {
    it.each([false, true])('uses allowed ARIA in a required FormItem (drag=%s)', async (drag) => {
      const { container, getByRole } = render({
        components: { Form, FormItem, Upload },
        setup: () => ({ drag }),
        template: `<Form>
          <FormItem name="files" label="Files" required>
            <Upload :drag="drag" />
          </FormItem>
        </Form>`
      })
      expect(getByRole('button', { name: 'Files' })).toBeInTheDocument()
      const results = await axe(container, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('should have proper ARIA attributes on upload button', () => {
      const { container } = renderWithProps(Upload, {})

      const button = container.querySelector('button')
      expect(button).toHaveAttribute('aria-label', 'Upload file')
    })

    it('should have proper ARIA attributes on drag area', () => {
      const { container } = renderWithProps(Upload, {
        drag: true
      })

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toHaveAttribute('role', 'button')
      expect(dragArea).toHaveAttribute('aria-label', 'Upload file by clicking or dragging')
      expect(dragArea).toHaveAttribute('tabindex', '0')
    })

    it('should have proper ARIA attributes on file list', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ]
      })

      const fileList = container.querySelector('[role="list"]')
      expect(fileList).toHaveAttribute('aria-label', 'Uploaded files')
    })

    it('should have descriptive aria-label on remove button', () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ]
      })

      const removeButton = container.querySelector('[aria-label*="Remove"]')
      expect(removeButton).toHaveAttribute('aria-label', 'Remove test.jpg')
    })

    it('should pass accessibility checks', async () => {
      const { container } = renderWithProps(Upload, {
        fileList: [
          {
            uid: 'file-1',
            name: 'test.jpg',
            status: 'success'
          }
        ]
      })

      await expectNoA11yViolations(container)
    })
  })

  describe('Built-in preview', () => {
    const fileList: UploadFile[] = [
      { uid: 'file-1', name: 'test.jpg', status: 'success', url: 'https://example.com/test.jpg' }
    ]

    // 预览实现按需加载，这里记录它的模块第一次被求值的时机。
    // failNextLoad 让下一次读取 ImagePreview 导出失败，等于加载它的 promise 拒绝一次，之后恢复真实实现。
    const previewModule = { loads: vi.fn(), failNextLoad: false }

    const mockImagePreview = async (importOriginal: <T>() => Promise<T>) => {
      previewModule.loads()
      const actual = await importOriginal<typeof import('@expcat/tigercat-vue/ImagePreview')>()
      return {
        ...actual,
        get ImagePreview() {
          if (previewModule.failNextLoad) {
            previewModule.failNextLoad = false
            throw new Error('Failed to fetch dynamically imported module')
          }
          return actual.ImagePreview
        }
      }
    }

    // 预览组件在模块级缓存，mock 模块也只求值一次，所以每个用例都重新注册 mock 并重新导入 Upload。
    beforeEach(() => {
      vi.resetModules()
      vi.doMock('@expcat/tigercat-vue/ImagePreview', mockImagePreview)
    })

    it('loads the preview implementation on the first preview and restores focus on close', async () => {
      const { Upload: FreshUpload } = await import('@expcat/tigercat-vue/Upload')
      const { container } = render(FreshUpload, {
        props: { fileList, listType: 'picture-card' }
      })

      expect(previewModule.loads).not.toHaveBeenCalled()
      const previewButton = container.querySelector(
        '[aria-label="Preview test.jpg"]'
      ) as HTMLButtonElement
      previewButton.focus()
      await fireEvent.click(previewButton)

      await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument())
      const dialog = document.querySelector('[role="dialog"]') as HTMLElement
      expect(previewModule.loads).toHaveBeenCalledTimes(1)
      expect(dialog.querySelector('img')).toHaveAttribute('src', 'https://example.com/test.jpg')
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))

      await fireEvent.click(
        screen.getByRole('button', { name: previewLabels.closePreviewAriaLabel })
      )
      await waitFor(() => expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument())
      expect(previewButton).toHaveFocus()

      await fireEvent.click(previewButton)
      await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument())
      expect(previewModule.loads).toHaveBeenCalledTimes(1)
    })

    it('keeps an open preview on the previous image until close and cleans retired URLs on unmount', async () => {
      const createObjectURL = vi
        .spyOn(URL, 'createObjectURL')
        .mockReturnValueOnce('blob:first')
        .mockReturnValueOnce('blob:second')
        .mockReturnValueOnce('blob:third')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
      const firstItem: UploadFile = {
        uid: 'same',
        name: 'first.png',
        status: 'success',
        file: new File(['first'], 'first.png', { type: 'image/png' })
      }

      try {
        const { Upload: FreshUpload } = await import('@expcat/tigercat-vue/Upload')
        const { container, rerender, unmount } = render(FreshUpload, {
          props: { fileList: [firstItem], listType: 'picture-card' }
        })
        const previewButton = container.querySelector(
          '[aria-label="Preview first.png"]'
        ) as HTMLButtonElement
        await fireEvent.click(previewButton)
        await waitFor(() => {
          const dialog = document.querySelector('[role="dialog"]')
          expect(dialog?.querySelector('img')).toHaveAttribute('src', 'blob:first')
        })

        const secondItem: UploadFile = {
          ...firstItem,
          name: 'second.png',
          file: new File(['second'], 'second.png', { type: 'image/png' })
        }
        await rerender({ fileList: [secondItem], listType: 'picture-card' })
        await waitFor(() =>
          expect(container.querySelector('img')).toHaveAttribute('src', 'blob:second')
        )

        expect(document.querySelector('[role="dialog"] img')).toHaveAttribute('src', 'blob:first')
        expect(revokeObjectURL).not.toHaveBeenCalledWith('blob:first')

        await fireEvent.click(
          screen.getByRole('button', { name: previewLabels.closePreviewAriaLabel })
        )
        await waitFor(() =>
          expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
        )
        await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:first'))
        expect(revokeObjectURL).toHaveBeenCalledTimes(1)

        const secondPreview = container.querySelector(
          '[aria-label="Preview second.png"]'
        ) as HTMLButtonElement
        await fireEvent.click(secondPreview)
        await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument())
        await rerender({
          fileList: [
            {
              ...secondItem,
              name: 'third.png',
              file: new File(['third'], 'third.png', { type: 'image/png' })
            }
          ],
          listType: 'picture-card'
        })
        unmount()
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:second')
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:third')
        expect(revokeObjectURL).toHaveBeenCalledTimes(3)
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('keeps Upload mounted after a failed preview load and retries on the next preview', async () => {
      const errorHandler = vi.fn()
      const { Upload: FreshUpload } = await import('@expcat/tigercat-vue/Upload')
      const { container } = render(FreshUpload, {
        props: { fileList, listType: 'picture-card' },
        global: { config: { errorHandler } }
      })
      const previewButton = container.querySelector(
        '[aria-label="Preview test.jpg"]'
      ) as HTMLButtonElement

      previewModule.failNextLoad = true
      await fireEvent.click(previewButton)

      await waitFor(() => expect(errorHandler).toHaveBeenCalledTimes(1))
      expect(errorHandler.mock.calls[0][0]).toHaveProperty(
        'message',
        'Failed to fetch dynamically imported module'
      )
      expect(document.querySelector('[role="dialog"]')).not.toBeInTheDocument()
      expect(container.querySelector('[aria-label="Preview test.jpg"]')).toBeInTheDocument()

      await fireEvent.click(previewButton)
      await waitFor(() => expect(document.querySelector('[role="dialog"]')).toBeInTheDocument())
      expect(errorHandler).toHaveBeenCalledTimes(1)
    })
  })
})
