/**
 * @vitest-environment happy-dom
 */

import { beforeEach, describe, it, expect, vi } from 'vitest'
import { act, render, fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React from 'react'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Upload, type UploadRef } from '@expcat/tigercat-react/Upload'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import {
  getImageViewerLabels,
  type UploadFile,
  type UploadRequestOptions
} from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { axe, expectNoA11yViolations } from '../utils/react'

const previewLabels = getImageViewerLabels()

// 预览实现按需加载，这里记录它的模块第一次被求值的时机。
// failNextLoad 让下一次读取 ImagePreview 导出失败，等于加载它的 promise 拒绝一次，之后恢复真实实现。
// 预览组件加载成功后被缓存，读取导出固定拿到下面这个替身。failOnRender 为 true 时替身每次渲染都抛错，
// 因为只在第一次渲染抛错的替身到不了任何错误边界。
const previewModule = vi.hoisted(() => ({
  loads: vi.fn(),
  failNextLoad: false,
  failOnRender: false
}))

vi.mock('@expcat/tigercat-react/ImagePreview', async (importOriginal) => {
  previewModule.loads()
  const actual = await importOriginal<typeof import('@expcat/tigercat-react/ImagePreview')>()
  const ImagePreview: typeof actual.ImagePreview = (props) => {
    if (previewModule.failOnRender) throw new Error('ImagePreview render failed')
    return React.createElement(actual.ImagePreview, props)
  }
  return {
    ...actual,
    get ImagePreview() {
      if (previewModule.failNextLoad) {
        previewModule.failNextLoad = false
        throw new Error('Failed to fetch dynamically imported module')
      }
      return ImagePreview
    }
  }
})

async function dispatchUploadEvent(action: () => Promise<boolean>): Promise<void> {
  await act(async () => {
    await action()
    await Promise.resolve()
  })
}

describe('Upload', () => {
  describe('Rendering', () => {
    it('includes only successful URLs in native form values', () => {
      const files: UploadFile[] = (
        ['ready', 'queued', 'uploading', 'error', 'success'] as const
      ).map((status) => ({
        uid: status,
        name: `${status}.txt`,
        status,
        url: `https://cdn.example/${status}.txt`
      }))
      const { container, rerender } = render(<Upload name="files" fileList={files} />)

      const values = () =>
        Array.from(container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')).map(
          (input) => [input.name, input.value]
        )
      expect(values()).toEqual([['files', 'https://cdn.example/success.txt']])

      rerender(<Upload name="files" fileList={files.slice(0, -1)} />)
      expect(values()).toEqual([['files', '']])
    })

    it('reads FormItem fileList when the public list is omitted', () => {
      const { getByText } = render(
        <Form
          value={{
            files: [{ uid: '1', name: 'seeded.txt', status: 'success' }]
          }}>
          <FormItem name="files" label="Files">
            <Upload />
          </FormItem>
        </Form>
      )
      expect(getByText('seeded.txt')).toBeInTheDocument()
    })

    it('should render with default props', () => {
      const { container } = render(<Upload />)

      const input = container.querySelector('input[type="file"]')
      expect(input).toBeInTheDocument()

      const button = container.querySelector('button')
      expect(button).toBeInTheDocument()
      expect(button).toHaveTextContent('Select File')
    })

    it('should render with custom children', () => {
      const { getByText } = render(<Upload>Custom Upload Button</Upload>)

      expect(getByText('Custom Upload Button')).toBeInTheDocument()
    })

    it('should render drag area when drag prop is true', () => {
      const { container } = render(<Upload drag />)

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toBeInTheDocument()
      expect(dragArea).toHaveTextContent('Click to upload')
      expect(dragArea).toHaveTextContent('or drag and drop')
    })

    it('should honor children in drag area (Pages /upload 02)', () => {
      const { container } = render(
        <Upload drag multiple accept=".pdf,.doc,.docx">
          点击或拖拽文档到此处
        </Upload>
      )

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toBeInTheDocument()
      expect(dragArea).toHaveAttribute('role', 'button')
      expect(dragArea).toHaveTextContent('点击或拖拽文档到此处')
      expect(dragArea).not.toHaveTextContent('Click to upload')
      expect(dragArea).not.toHaveTextContent('or drag and drop')
      expect(container).not.toHaveTextContent('Accepted:')
    })

    it('should show accept info in drag area', () => {
      const { container } = render(<Upload drag accept="image/*" />)

      expect(container).toHaveTextContent('Accepted: image/*')
    })

    it('should show max size info in drag area', () => {
      const { container } = render(<Upload drag maxSize={5 * 1024 * 1024} />)

      expect(container).toHaveTextContent('Max size: 5.00 MB')
    })

    it('should apply custom className', () => {
      const { container } = render(<Upload className="custom-class" />)

      expect(container.querySelector('.custom-class')).toBeInTheDocument()
    })

    it('should use locale upload texts when provided', () => {
      const { container } = render(
        <Upload
          drag
          accept="image/*"
          locale={{
            upload: {
              clickToUploadText: '点击上传',
              dragAndDropText: '或拖拽到此处',
              acceptInfoText: '支持：{accept}'
            }
          }}
        />
      )

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toBeInTheDocument()
      expect(container).toHaveTextContent('点击上传')
      expect(container).toHaveTextContent('或拖拽到此处')
      expect(container).toHaveTextContent('支持：image/*')
    })

    it('should prefer labels overrides over locale', () => {
      const { container } = render(
        <Upload
          drag
          accept="image/*"
          locale={{
            upload: {
              acceptInfoText: '支持：{accept}'
            }
          }}
          labels={{
            acceptInfoText: '仅允许：{accept}'
          }}
        />
      )

      expect(container).toHaveTextContent('仅允许：image/*')
      expect(container).not.toHaveTextContent('支持：image/*')
    })

    it('should use ConfigProvider locale when locale prop is not provided', () => {
      const { container } = render(
        <ConfigProvider
          locale={{
            upload: {
              clickToUploadText: '点击上传',
              dragAndDropText: '或拖拽到此处'
            }
          }}>
          <Upload drag />
        </ConfigProvider>
      )

      expect(container).toHaveTextContent('点击上传')
      expect(container).toHaveTextContent('或拖拽到此处')
    })

    it('should use built-in zhCN Upload labels from ConfigProvider', () => {
      const { container } = render(
        <ConfigProvider locale={zhCN}>
          <Upload drag accept="image/*" />
        </ConfigProvider>
      )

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
    const { container, getByRole, getByText, rerender } = render(
      <Upload drag autoUpload={false} fileList={files} locale={zhCN} />
    )
    expect(getByText('排队中')).toBeInTheDocument()
    expect(getByRole('button', { name: '重试 failed.txt' })).toBeInTheDocument()

    const input = container.querySelector('input[type="file"]') as HTMLInputElement
    await dispatchUploadEvent(() =>
      fireEvent.change(input, {
        target: { files: [new File(['a'], 'first.txt'), new File(['b'], 'second.txt')] }
      })
    )
    expect(getByText('仅保留了第一个文件。')).toBeInTheDocument()

    rerender(<Upload drag autoUpload={false} fileList={files} locale={enUS} />)
    expect(getByText('Queued')).toBeInTheDocument()
    expect(getByRole('button', { name: 'Retry failed.txt' })).toBeInTheDocument()
    expect(getByText('Only the first file was kept.')).toBeInTheDocument()

    rerender(
      <Upload
        drag
        autoUpload={false}
        fileList={files}
        locale={enUS}
        labels={{
          queuedStatusText: '待处理',
          retryFileAriaLabel: '再次上传 {fileName}',
          singleFileText: '只保留首项'
        }}
      />
    )
    expect(getByText('待处理')).toBeInTheDocument()
    expect(getByRole('button', { name: '再次上传 failed.txt' })).toBeInTheDocument()
    expect(getByText('只保留首项')).toBeInTheDocument()
  })

  describe('Props', () => {
    it('should set accept attribute on input', () => {
      const { container } = render(<Upload accept="image/*" />)

      const input = container.querySelector('input[type="file"]')
      expect(input).toHaveAttribute('accept', 'image/*')
    })

    it('should set multiple attribute when multiple is true', () => {
      const { container } = render(<Upload multiple />)

      const input = container.querySelector('input[type="file"]')
      expect(input).toHaveAttribute('multiple')
    })

    it('should disable input when disabled is true', () => {
      const { container } = render(<Upload disabled />)

      const input = container.querySelector('input[type="file"]')
      expect(input).toBeDisabled()
    })

    it('should hide file list when showFileList is false', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} showFileList={false} />)

      const list = container.querySelector('[role="list"]')
      expect(list).not.toBeInTheDocument()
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
      const { container, getByRole } = render(
        <Upload customRequest={customRequest} onError={onError} onSuccess={onSuccess} />
      )
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'retry.txt', { type: 'text/plain' })

      await dispatchUploadEvent(() => fireEvent.change(input, { target: { files: [file] } }))

      await waitFor(() => expect(onError).toHaveBeenCalledOnce())
      expect(onError).toHaveBeenCalledWith(
        error,
        expect.objectContaining({ status: 'error', error: error.message, file })
      )
      expect(customRequest).toHaveBeenCalledOnce()

      await dispatchUploadEvent(() =>
        fireEvent.click(getByRole('button', { name: 'Retry retry.txt' }))
      )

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
      const ref = React.createRef<UploadRef>()
      const { container, getByText } = render(
        <Upload
          ref={ref}
          autoUpload={false}
          queue
          chunkSize={1}
          customRequest={customRequest}
          onError={onError}
        />
      )
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await dispatchUploadEvent(() =>
        fireEvent.change(input, {
          target: { files: [new File([new Uint8Array(10_001)], 'over.bin')] }
        })
      )
      await dispatchUploadEvent(() => ref.current?.submit())

      await waitFor(() => expect(onError).toHaveBeenCalledOnce())
      expect(onError).toHaveBeenCalledWith(
        new Error('Upload exceeds the chunk limit of 10000'),
        expect.objectContaining({ name: 'over.bin', status: 'error' })
      )
      const errorRow = getByText('over.bin').closest('li')
      const errorText = getByText('Upload exceeds the chunk limit of 10000')
      expect(errorRow).toHaveAttribute('aria-describedby', errorText.id)
      expect(errorText.id).not.toBe('')

      await dispatchUploadEvent(() =>
        fireEvent.change(input, { target: { files: [new File(['k'], 'ok.txt')] } })
      )
      await dispatchUploadEvent(() => ref.current?.submit())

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
      const onQueueChange = vi.fn((items) => {
        for (const item of items) {
          item.chunks.reverse()
          if (item.chunks[0]) item.chunks[0].start = -1
        }
      })
      const onChunkProgress = vi.fn()
      const ref = React.createRef<UploadRef>()
      const { container } = render(
        <Upload
          ref={ref}
          autoUpload={false}
          queue
          chunkSize={2}
          customRequest={customRequest}
          onQueueChange={onQueueChange}
          onChunkProgress={onChunkProgress}
        />
      )
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await dispatchUploadEvent(() => fireEvent.change(input, { target: { files: [file] } }))
      expect(customRequest).not.toHaveBeenCalled()

      await dispatchUploadEvent(() => ref.current?.submit())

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

    it('should call onChange when file is selected', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('does not call onChange after pending validation finishes following unmount', async () => {
      let allowUpload!: (allowed: boolean) => void
      const validation = new Promise<boolean>((resolve) => {
        allowUpload = resolve
      })
      const beforeUpload = vi.fn(() => validation)
      const onChange = vi.fn()
      const { container, unmount } = render(
        <Upload autoUpload={false} beforeUpload={beforeUpload} onChange={onChange} />
      )
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      fireEvent.change(input, { target: { files: [new File(['a'], 'pending.txt')] } })
      await waitFor(() => expect(beforeUpload).toHaveBeenCalledOnce())

      unmount()
      await act(async () => {
        allowUpload(true)
        await validation
      })

      expect(onChange).not.toHaveBeenCalled()
    })

    it('should call onRemove when file is removed', async () => {
      const onRemove = vi.fn()
      const onChange = vi.fn()
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(
        <Upload fileList={fileList} onRemove={onRemove} onChange={onChange} />
      )

      const removeButton = container.querySelector('[aria-label*="Remove"]') as HTMLButtonElement
      await userEvent.click(removeButton)

      expect(onRemove).toHaveBeenCalled()
      expect(onChange).toHaveBeenCalled()
    })

    it('should not remove when onRemove returns false', async () => {
      const onRemove = vi.fn(() => false)
      const onChange = vi.fn()
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(
        <Upload fileList={fileList} onRemove={onRemove} onChange={onChange} />
      )

      const removeButton = container.querySelector('[aria-label*="Remove"]') as HTMLButtonElement
      await userEvent.click(removeButton)

      expect(onRemove).toHaveBeenCalled()
      expect(onChange).not.toHaveBeenCalled()
    })

    it('keeps files added while async removal is pending', async () => {
      let allowRemove: ((allowed: boolean) => void) | undefined
      const confirmation = new Promise<boolean>((resolve) => {
        allowRemove = resolve
      })
      const onRemove = vi.fn(() => confirmation)
      const onChange = vi.fn()
      const { container, getByRole, getByText, queryByText } = render(
        <Upload multiple autoUpload={false} onRemove={onRemove} onChange={onChange} />
      )
      const input = container.querySelector('input[type="file"]') as HTMLInputElement

      await dispatchUploadEvent(() =>
        fireEvent.change(input, { target: { files: [new File(['a'], 'a.txt')] } })
      )
      await userEvent.click(getByRole('button', { name: 'Remove a.txt' }))
      expect(onRemove).toHaveBeenCalledTimes(1)

      await dispatchUploadEvent(() =>
        fireEvent.change(input, { target: { files: [new File(['b'], 'b.txt')] } })
      )
      expect(getByText('a.txt')).toBeInTheDocument()
      expect(getByText('b.txt')).toBeInTheDocument()

      await act(async () => {
        allowRemove?.(true)
        await confirmation
      })

      expect(onChange).toHaveBeenLastCalledWith(expect.objectContaining({ name: 'a.txt' }), [
        expect.objectContaining({ name: 'b.txt' })
      ])
      expect(queryByText('a.txt')).not.toBeInTheDocument()
      expect(getByText('b.txt')).toBeInTheDocument()
    })

    it('should accumulate multiple selected files into fileList', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload multiple fileList={[]} onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file1 = new File(['a'], 'a.txt', { type: 'text/plain' })
      const file2 = new File(['b'], 'b.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file1, file2],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })

      const lastCall = onChange.mock.calls[onChange.mock.calls.length - 1]
      const lastFileList = lastCall?.[1] as UploadFile[]
      expect(lastFileList).toHaveLength(2)
      expect(lastFileList.map((f) => f.name)).toEqual(['a.txt', 'b.txt'])
    })

    it('should call onExceed when file limit is exceeded', async () => {
      const onExceed = vi.fn()
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test1.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} limit={1} onExceed={onExceed} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test2.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onExceed).toHaveBeenCalled()
      })
    })

    it('should call onPreview when preview button is clicked in picture-card mode', async () => {
      const onPreview = vi.fn()
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success',
          url: 'https://example.com/test.jpg'
        }
      ]
      const { container } = render(
        <Upload fileList={fileList} listType="picture-card" onPreview={onPreview} />
      )

      const previewButton = container.querySelector('[aria-label*="Preview"]') as HTMLButtonElement
      await userEvent.click(previewButton)

      expect(onPreview).toHaveBeenCalled()
    })
  })

  describe('File Validation', () => {
    it('should validate file type', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload accept="image/*" onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })

    it('should validate file size', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload maxSize={50} onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      // Create content that's definitely larger than 50 bytes
      const largeContent = 'x'.repeat(100)
      const file = new File([largeContent], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onChange).not.toHaveBeenCalled()
      })

      expect(container.querySelector('[role="list"]')).not.toBeInTheDocument()
    })

    it('should prevent upload when beforeUpload returns false', async () => {
      const beforeUpload = vi.fn(() => false)
      const onChange = vi.fn()
      const { container } = render(<Upload beforeUpload={beforeUpload} onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(beforeUpload).toHaveBeenCalled()
        expect(onChange).not.toHaveBeenCalled()
      })
    })

    it('should prevent upload when beforeUpload throws', async () => {
      const beforeUpload = vi.fn(() => {
        throw new Error('boom')
      })
      const onChange = vi.fn()
      const { container } = render(<Upload beforeUpload={beforeUpload} onChange={onChange} />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(beforeUpload).toHaveBeenCalled()
        expect(onChange).not.toHaveBeenCalled()
      })
    })
  })

  describe('List Types', () => {
    it('shows a local thumbnail and preview action on the first selection', async () => {
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:local')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)

      try {
        const { container, getByRole, unmount } = render(
          <Upload autoUpload={false} listType="picture-card" />
        )
        const input = container.querySelector('input[type="file"]') as HTMLInputElement
        await dispatchUploadEvent(() =>
          fireEvent.change(input, {
            target: { files: [new File(['image'], 'local.png', { type: 'image/png' })] }
          })
        )

        await waitFor(() => expect(container.querySelectorAll('img')).toHaveLength(1))
        expect(getByRole('img', { name: 'local.png' })).toHaveAttribute('src', 'blob:local')
        expect(getByRole('button', { name: 'Preview local.png' })).toBeInTheDocument()
        expect(createObjectURL).toHaveBeenCalledOnce()
        unmount()
        expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:local')
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('should render text list by default', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const list = container.querySelector('[role="list"]')
      expect(list).toBeInTheDocument()
    })

    it('should render picture card list when listType is picture-card', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success',
          url: 'https://example.com/test.jpg'
        }
      ]
      const { container } = render(<Upload fileList={fileList} listType="picture-card" />)

      const img = container.querySelector('img')
      expect(img).toBeInTheDocument()
      expect(img).toHaveAttribute('src', 'https://example.com/test.jpg')
      expect(container.querySelector('[aria-label="Preview test.jpg"]')).toBeInTheDocument()
    })

    it('reuses and revokes local picture-card object URLs', () => {
      const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview')
      const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
      const file = new File(['image'], 'preview.png', { type: 'image/png' })
      const uploadFile: UploadFile = {
        uid: 'local-file',
        name: file.name,
        status: 'success',
        file
      }

      try {
        const { rerender, unmount } = render(
          <Upload fileList={[uploadFile]} listType="picture-card" />
        )
        rerender(<Upload fileList={[{ ...uploadFile, progress: 50 }]} listType="picture-card" />)

        expect(createObjectURL).toHaveBeenCalledTimes(1)

        rerender(<Upload fileList={[]} listType="picture-card" />)
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:preview')

        rerender(<Upload fileList={[uploadFile]} listType="picture-card" />)
        unmount()
        expect(createObjectURL).toHaveBeenCalledTimes(2)
        expect(revokeObjectURL).toHaveBeenCalledTimes(2)
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('updates local thumbnails when controlled fileList replaces File with the same uid', () => {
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
        const { container, rerender, unmount } = render(
          <Upload fileList={[firstItem]} listType="picture-card" />
        )
        expect(container.querySelector('img')).toHaveAttribute('src', 'blob:first')

        rerender(<Upload fileList={[{ ...firstItem, progress: 40 }]} listType="picture-card" />)
        expect(container.querySelector('img')).toHaveAttribute('src', 'blob:first')
        expect(createObjectURL).toHaveBeenCalledTimes(1)
        expect(revokeObjectURL).not.toHaveBeenCalled()

        rerender(
          <Upload
            fileList={[{ uid: 'same', name: 'second.png', status: 'ready', file: secondFile }]}
            listType="picture-card"
          />
        )
        expect(container.querySelector('img')).toHaveAttribute('src', 'blob:second')
        expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:first')

        rerender(
          <Upload
            fileList={[
              {
                uid: 'same',
                name: 'remote.png',
                status: 'success',
                url: 'https://cdn.example/remote.png',
                file: secondFile
              }
            ]}
            listType="picture-card"
          />
        )
        expect(container.querySelector('img')).toHaveAttribute(
          'src',
          'https://cdn.example/remote.png'
        )
        unmount()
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
        const { unmount } = render(
          <Upload
            fileList={[
              {
                uid: 'external-file',
                name: 'preview.png',
                status: 'success',
                url: 'https://example.com/preview.png',
                file: new File(['image'], 'preview.png', { type: 'image/png' })
              }
            ]}
            listType="picture-card"
          />
        )
        unmount()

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
      const { container } = render(<Upload disabled />)

      const button = container.querySelector('button')
      expect(button).toBeDisabled()
    })

    it('should show disabled state on drag area', () => {
      const { container } = render(<Upload drag disabled />)

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toHaveAttribute('aria-disabled', 'true')
      expect(dragArea).toHaveAttribute('tabindex', '-1')
    })

    it('should display success status icon', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const successIcon = container.querySelector('[aria-label="Success"]')
      expect(successIcon).toBeInTheDocument()
    })

    it('should display error status icon', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'error'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const errorIcon = container.querySelector('[aria-label="Error"]')
      expect(errorIcon).toBeInTheDocument()
    })

    it('should display uploading status icon', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'uploading'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const uploadingIcon = container.querySelector('[aria-label="Uploading"]')
      expect(uploadingIcon).toBeInTheDocument()
    })

    it('shows uploading progress on picture-card', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'uploading',
          progress: 40,
          url: 'https://example.com/test.jpg'
        }
      ]
      const { container } = render(<Upload fileList={fileList} listType="picture-card" />)

      const bar = container.querySelector('[role="progressbar"]')
      expect(bar).toHaveAttribute('aria-valuenow', '40')
      expect(container.querySelector('[aria-label="Uploading"]')).toBeInTheDocument()
    })
  })

  describe('Drag and Drop', () => {
    it('should handle drag over event', async () => {
      const { container } = render(<Upload drag />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement

      await fireEvent.dragOver(dragArea)

      // Should add dragging state classes
      expect(dragArea.className).toContain('cursor-copy')
    })

    it('should clear dragging state on drag leave', async () => {
      const { container } = render(<Upload drag />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement

      await fireEvent.dragOver(dragArea)
      expect(dragArea.className).toContain('cursor-copy')

      await fireEvent.dragLeave(dragArea)
      expect(dragArea.className).not.toContain('cursor-copy')
    })

    it('should handle drop event', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload drag onChange={onChange} />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      const dataTransfer = {
        files: [file]
      }

      await dispatchUploadEvent(() => fireEvent.drop(dragArea, { dataTransfer }))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should open file dialog and accept drop when drag area has children', async () => {
      const onChange = vi.fn()
      const { container } = render(
        <Upload drag onChange={onChange}>
          点击或拖拽文档到此处
        </Upload>
      )

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      await fireEvent.click(dragArea)
      expect(clickSpy).toHaveBeenCalled()

      await dispatchUploadEvent(() => fireEvent.drop(dragArea, { dataTransfer: { files: [file] } }))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
      })
    })

    it('should not handle drag events when disabled', async () => {
      const { container } = render(<Upload drag disabled />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const initialClassName = dragArea.className

      await fireEvent.dragOver(dragArea)

      // Should not change state
      expect(dragArea.className).toBe(initialClassName)
    })

    it('should not process dropped files when disabled', async () => {
      const onChange = vi.fn()
      const { container } = render(<Upload drag disabled onChange={onChange} />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      await dispatchUploadEvent(() => fireEvent.drop(dragArea, { dataTransfer: { files: [file] } }))

      expect(onChange).not.toHaveBeenCalled()
    })
  })

  describe('Keyboard Interaction', () => {
    it('should open file dialog on Enter/Space in drag mode', async () => {
      const { container } = render(<Upload drag />)

      const dragArea = container.querySelector('[role="button"]') as HTMLElement
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const clickSpy = vi.spyOn(input, 'click')

      await fireEvent.keyDown(dragArea, { key: 'Enter' })
      await fireEvent.keyDown(dragArea, { key: ' ' })

      expect(clickSpy).toHaveBeenCalled()
    })

    it('should not open file dialog on keydown when disabled', async () => {
      const { container } = render(<Upload drag disabled />)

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
      const { container } = render(<Upload />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        const fileList = container.querySelector('[role="list"]')
        expect(fileList).toBeInTheDocument()
      })
    })

    it('should work in controlled mode', async () => {
      const TestComponent = () => {
        const [fileList, setFileList] = React.useState<UploadFile[]>([])

        const handleChange = (_file: UploadFile, newList: UploadFile[]) => {
          setFileList(newList)
        }

        return <Upload fileList={fileList} onChange={handleChange} />
      }

      const { container } = render(<TestComponent />)

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        const fileList = container.querySelector('[role="list"]')
        expect(fileList).toBeInTheDocument()
      })
    })

    it('writes controlled fileList back on customRequest progress/success (Pages /upload 04)', async () => {
      const onChange = vi.fn()
      let finishRequest: (() => void) | undefined

      const TestComponent = () => {
        const [fileList, setFileList] = React.useState<UploadFile[]>([])

        return (
          <Upload
            fileList={fileList}
            onChange={(file, nextFiles) => {
              onChange(file, nextFiles)
              setFileList(nextFiles)
            }}
            customRequest={({ onProgress, onSuccess }) => {
              finishRequest = () => {
                onProgress?.(100)
                onSuccess?.({ name: 'test.txt' })
              }
            }}
          />
        )
      }

      const { container } = render(<TestComponent />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(onChange).toHaveBeenCalled()
        expect(finishRequest).toBeDefined()
      })

      const addList = onChange.mock.calls[0][1] as UploadFile[]
      const addCallCount = onChange.mock.calls.length

      await act(async () => {
        finishRequest?.()
        await Promise.resolve()
      })

      await waitFor(() => {
        expect(container.querySelector('[aria-label="Success"]')).toBeInTheDocument()
      })

      expect(onChange.mock.calls.length).toBeGreaterThan(addCallCount)
      const laterCalls = onChange.mock.calls.slice(addCallCount)
      const successCall = laterCalls.find(([, nextList]) =>
        (nextList as UploadFile[]).some((item) => item.status === 'success')
      )
      expect(successCall).toBeDefined()
      const laterList = successCall?.[1] as UploadFile[]
      expect(laterList).not.toBe(addList)
      expect(laterList.some((item) => item.status === 'success')).toBe(true)
    })

    it('keeps files ready without action or customRequest', async () => {
      const TestComponent = () => {
        const [fileList, setFileList] = React.useState<UploadFile[]>([])

        return (
          <Upload fileList={fileList} onChange={(_file, nextFiles) => setFileList(nextFiles)} />
        )
      }

      const { container } = render(<TestComponent />)
      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(container.querySelector('[role="list"]')).toBeInTheDocument()
      })
      expect(container.querySelector('[aria-label="Success"]')).not.toBeInTheDocument()
    })

    it('submits seeded files from a parent layout effect', async () => {
      const customRequest = vi.fn()
      const file = new File(['content'], 'seeded.txt', { type: 'text/plain' })
      const Harness = () => {
        const uploadRef = React.useRef<UploadRef>(null)
        React.useLayoutEffect(() => {
          void uploadRef.current?.submit()
        }, [])
        return (
          <Upload
            ref={uploadRef}
            autoUpload={false}
            defaultFileList={[{ uid: 'seeded', name: file.name, status: 'ready', file }]}
            customRequest={customRequest}
          />
        )
      }
      const { unmount } = render(<Harness />)
      await waitFor(() => expect(customRequest).toHaveBeenCalledOnce())
      unmount()
    })

    it('reaches success in uncontrolled StrictMode with a synchronous abort handle', async () => {
      let finishRequest: (() => void) | undefined
      const abort = vi.fn()

      const { container } = render(
        <React.StrictMode>
          <Upload
            customRequest={({ onProgress, onSuccess }) => {
              finishRequest = () => {
                onProgress?.(100)
                onSuccess?.({ name: 'test.txt' })
              }
              return { abort }
            }}
          />
        </React.StrictMode>
      )

      const input = container.querySelector('input[type="file"]') as HTMLInputElement
      const file = new File(['content'], 'test.txt', { type: 'text/plain' })

      Object.defineProperty(input, 'files', {
        value: [file],
        writable: false
      })

      await dispatchUploadEvent(() => fireEvent.change(input))

      await waitFor(() => {
        expect(finishRequest).toBeDefined()
        expect(container.querySelector('[role="list"]')).toBeInTheDocument()
      })

      await act(async () => {
        finishRequest?.()
        await Promise.resolve()
      })

      await waitFor(() => {
        expect(container.querySelector('[aria-label="Success"]')).toBeInTheDocument()
      })
      expect(abort).not.toHaveBeenCalled()
    })
  })

  describe('Accessibility', () => {
    it.each([false, true])('uses allowed ARIA in a required FormItem (drag=%s)', async (drag) => {
      const { container, getByRole } = render(
        <Form>
          <FormItem name="files" label="Files" required>
            <Upload drag={drag} />
          </FormItem>
        </Form>
      )
      expect(getByRole('button', { name: 'Files' })).toBeInTheDocument()
      const results = await axe(container, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('should have proper ARIA attributes on upload button', () => {
      const { container } = render(<Upload />)

      const button = container.querySelector('button')
      expect(button).toHaveAttribute('aria-label', 'Upload file')
    })

    it('should have proper ARIA attributes on drag area', () => {
      const { container } = render(<Upload drag />)

      const dragArea = container.querySelector('[role="button"]')
      expect(dragArea).toHaveAttribute('role', 'button')
      expect(dragArea).toHaveAttribute('aria-label', 'Upload file by clicking or dragging')
      expect(dragArea).toHaveAttribute('tabindex', '0')
    })

    it('should have proper ARIA attributes on file list', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const list = container.querySelector('[role="list"]')
      expect(list).toHaveAttribute('aria-label', 'Uploaded files')
    })

    it('should have descriptive aria-label on remove button', () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      const removeButton = container.querySelector('[aria-label*="Remove"]')
      expect(removeButton).toHaveAttribute('aria-label', 'Remove test.jpg')
    })

    it('should pass accessibility checks', async () => {
      const fileList: UploadFile[] = [
        {
          uid: 'file-1',
          name: 'test.jpg',
          status: 'success'
        }
      ]
      const { container } = render(<Upload fileList={fileList} />)

      await expectNoA11yViolations(container)
    })
  })

  describe('Built-in preview', () => {
    const fileList: UploadFile[] = [
      { uid: 'file-1', name: 'test.jpg', status: 'success', url: 'https://example.com/test.jpg' }
    ]

    // 最小的应用错误边界，用来确认 ImagePreview 渲染时的错误冒到了应用这边。
    class AppErrorBoundary extends React.Component<
      { children: React.ReactNode },
      { failed: boolean }
    > {
      state = { failed: false }

      static getDerivedStateFromError() {
        return { failed: true }
      }

      render() {
        return this.state.failed ? <p>App error boundary</p> : this.props.children
      }
    }

    // 预览组件加载成功后缓存在模块级，每个用例都重新导入 Upload，从还没加载过的状态开始。
    beforeEach(() => {
      vi.resetModules()
    })

    it('loads the preview implementation on the first preview and restores focus on close', async () => {
      const user = userEvent.setup()
      const { Upload: FreshUpload } = await import('@expcat/tigercat-react/Upload')
      render(<FreshUpload fileList={fileList} listType="picture-card" />)

      expect(previewModule.loads).not.toHaveBeenCalled()
      const previewButton = screen.getByRole('button', { name: 'Preview test.jpg' })

      await user.click(previewButton)

      const dialog = await screen.findByRole('dialog')
      expect(previewModule.loads).toHaveBeenCalledTimes(1)
      expect(within(dialog).getByRole('img')).toHaveAttribute('src', 'https://example.com/test.jpg')
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))

      await user.click(screen.getByRole('button', { name: previewLabels.closePreviewAriaLabel }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      expect(previewButton).toHaveFocus()

      await user.click(previewButton)
      await screen.findByRole('dialog')
      expect(previewModule.loads).toHaveBeenCalledTimes(1)
    })

    it('keeps an open preview on the previous image until close and cleans retired URLs on unmount', async () => {
      const user = userEvent.setup()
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
        const { Upload: FreshUpload } = await import('@expcat/tigercat-react/Upload')
        const { container, rerender, unmount } = render(
          <FreshUpload fileList={[firstItem]} listType="picture-card" />
        )
        await user.click(screen.getByRole('button', { name: 'Preview first.png' }))
        const dialog = await screen.findByRole('dialog')
        await waitFor(() =>
          expect(within(dialog).getByRole('img')).toHaveAttribute('src', 'blob:first')
        )

        const secondItem: UploadFile = {
          ...firstItem,
          name: 'second.png',
          file: new File(['second'], 'second.png', { type: 'image/png' })
        }
        rerender(<FreshUpload fileList={[secondItem]} listType="picture-card" />)

        expect(container.querySelector('img')).toHaveAttribute('src', 'blob:second')
        expect(within(screen.getByRole('dialog')).getByRole('img')).toHaveAttribute(
          'src',
          'blob:first'
        )
        expect(revokeObjectURL).not.toHaveBeenCalledWith('blob:first')

        await user.click(screen.getByRole('button', { name: previewLabels.closePreviewAriaLabel }))
        await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
        await waitFor(() => expect(revokeObjectURL).toHaveBeenCalledWith('blob:first'))
        expect(revokeObjectURL).toHaveBeenCalledTimes(1)

        await user.click(screen.getByRole('button', { name: 'Preview second.png' }))
        await screen.findByRole('dialog')
        rerender(
          <FreshUpload
            fileList={[
              {
                ...secondItem,
                name: 'third.png',
                file: new File(['third'], 'third.png', { type: 'image/png' })
              }
            ]}
            listType="picture-card"
          />
        )
        unmount()
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:second')
        expect(revokeObjectURL).toHaveBeenCalledWith('blob:third')
        expect(revokeObjectURL).toHaveBeenCalledTimes(3)
      } finally {
        createObjectURL.mockRestore()
        revokeObjectURL.mockRestore()
      }
    })

    it('keeps Upload mounted after a failed preview load and lets render errors reach the app boundary', async () => {
      const onCaughtError = vi.fn()
      const user = userEvent.setup()
      const { Upload: FreshUpload } = await import('@expcat/tigercat-react/Upload')
      render(
        <AppErrorBoundary>
          <FreshUpload fileList={fileList} listType="picture-card" />
        </AppErrorBoundary>,
        { onCaughtError }
      )

      const previewButton = screen.getByRole('button', { name: 'Preview test.jpg' })
      previewModule.failNextLoad = true
      await user.click(previewButton)

      await waitFor(() => expect(onCaughtError).toHaveBeenCalledTimes(1))
      expect(onCaughtError.mock.calls[0][0]).toHaveProperty(
        'message',
        'Failed to fetch dynamically imported module'
      )
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Preview test.jpg' })).toBeInTheDocument()

      await user.click(previewButton)
      await screen.findByRole('dialog')
      expect(onCaughtError).toHaveBeenCalledTimes(1)

      // ImagePreview 渲染时抛出的错误不由库内边界接住，冒到应用的边界。
      await user.click(screen.getByRole('button', { name: previewLabels.closePreviewAriaLabel }))
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
      previewModule.failOnRender = true
      await user.click(previewButton)

      await screen.findByText('App error boundary')
      expect(screen.queryByRole('button', { name: 'Preview test.jpg' })).not.toBeInTheDocument()
      expect(onCaughtError).toHaveBeenCalledTimes(2)
      expect(onCaughtError.mock.calls[1][0]).toHaveProperty('message', 'ImagePreview render failed')
    })
  })
})
