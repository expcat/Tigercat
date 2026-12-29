import { describe, it, expect, vi } from 'vitest'
import {
  getUploadDataTransferFiles,
  createUploadChunks,
  createUploadController,
  createUploadQueueItem,
  createUploadPreviewUrlCache,
  filterUploadPreviewUrl,
  formatFileSize,
  getDragAreaClasses,
  getPictureCardClasses,
  getUploadResumeKey,
  handleUploadDragLeave,
  handleUploadDragOver,
  handleUploadDrop,
  prepareUploadFiles,
  runUploadQueue,
  uploadSubmitValues,
  validateFileType,
  type UploadDragEventLike,
  type UploadFile,
  type UploadRequestOptions
} from '@expcat/tigercat-core'

function createDragEvent(files: File[] = []): UploadDragEventLike & { preventDefault: () => void } {
  return {
    preventDefault: vi.fn(),
    dataTransfer: { files }
  }
}

describe('upload-utils drag helpers', () => {
  it('extracts dataTransfer files', () => {
    const first = new File(['a'], 'a.txt', { type: 'text/plain' })
    const second = new File(['b'], 'b.txt', { type: 'text/plain' })

    expect(getUploadDataTransferFiles({ files: [first, second] })).toEqual([first, second])
    expect(getUploadDataTransferFiles(null)).toEqual([])
  })

  it('sets dragging state on drag over', () => {
    const event = createDragEvent()

    expect(handleUploadDragOver(event)).toEqual({ handled: true, isDragging: true, files: [] })
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
  })

  it('clears dragging state on drag leave', () => {
    const event = createDragEvent()

    expect(handleUploadDragLeave(event)).toEqual({ handled: true, isDragging: false, files: [] })
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
  })

  it('keeps dragging when leave stays inside the drop target', () => {
    const root = document.createElement('div')
    const inner = document.createElement('p')
    root.append(inner)
    const event = {
      ...createDragEvent(),
      relatedTarget: inner,
      currentTarget: root
    }

    expect(handleUploadDragLeave(event)).toEqual({ handled: true, isDragging: true, files: [] })
  })

  it('extracts dropped files and clears dragging state', () => {
    const file = new File(['content'], 'test.txt', { type: 'text/plain' })
    const event = createDragEvent([file])

    expect(handleUploadDrop(event)).toEqual({ handled: true, isDragging: false, files: [file] })
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
  })

  it('prevents default when disabled but does not accept files', () => {
    const file = new File(['content'], 'test.txt', { type: 'text/plain' })
    const event = createDragEvent([file])

    expect(handleUploadDrop(event, true)).toEqual({ handled: true, isDragging: false, files: [] })
    expect(event.preventDefault).toHaveBeenCalledTimes(1)
    const over = createDragEvent([file])
    expect(handleUploadDragOver(over, true)).toEqual({
      handled: true,
      isDragging: false,
      files: []
    })
    expect(over.preventDefault).toHaveBeenCalledTimes(1)
  })
})

describe('upload-utils chunk and queue helpers', () => {
  it('creates fixed-size upload chunks', () => {
    const file = new File(['abcdef'], 'data.txt', { type: 'text/plain', lastModified: 1 })
    const chunks = createUploadChunks(file, 2)

    expect(chunks).toHaveLength(3)
    expect(chunks.map((chunk) => [chunk.index, chunk.start, chunk.end, chunk.size])).toEqual([
      [0, 0, 2, 2],
      [1, 2, 4, 2],
      [2, 4, 6, 2]
    ])
  })

  it('creates stable resume keys from file identity', () => {
    const file = new File(['abc'], 'resume.txt', { lastModified: 123 })

    expect(getUploadResumeKey(file)).toBe('resume.txt:3:123')
  })

  it('creates queue items with chunks', () => {
    const file = new File(['abcdef'], 'queue.txt')
    const item = createUploadQueueItem(file, 'file-1', 3)

    expect(item).toMatchObject({ id: 'file-1', file, status: 'queued', progress: 0 })
    expect(item.chunks).toHaveLength(2)

    const oversized = new File([new Uint8Array(10_001)], 'over.bin')
    expect(() => createUploadChunks(oversized, 1)).toThrow(
      'Upload exceeds the chunk limit of 10000'
    )
    expect(() => createUploadQueueItem(oversized, 'over', 1)).toThrow(
      'Upload exceeds the chunk limit of 10000'
    )
  })

  it('runs queued uploads with status updates', async () => {
    const first = createUploadQueueItem(new File(['a'], 'a.txt'), 'a')
    const second = createUploadQueueItem(new File(['b'], 'b.txt'), 'b')
    const onChange = vi.fn()

    const result = await runUploadQueue(
      [first, second],
      async (item) => {
        item.progress = 50
      },
      { concurrency: 1, onChange }
    )

    expect(result.map((item) => item.status)).toEqual(['success', 'success'])
    expect(result.map((item) => item.progress)).toEqual([100, 100])
    expect(onChange).toHaveBeenCalled()
  })

  it('keeps legacy upload file-size formatting through shared core logic', () => {
    expect(formatFileSize(0)).toBe('0 B')
    expect(formatFileSize(1024)).toBe('1.00 KB')
    expect(formatFileSize(1024 * 1024 * 2.5)).toBe('2.50 MB')
    expect(formatFileSize(Number.NaN)).toBe('0 B')
  })
})

describe('upload-utils validation', () => {
  it('matches preview allowlists by complete origin', () => {
    const allowedOrigins = ['https://cdn.example']

    expect(filterUploadPreviewUrl('https://cdn.example/a.png', allowedOrigins)).toBe(
      'https://cdn.example/a.png'
    )
    expect(
      filterUploadPreviewUrl('https://cdn.example.evil.test/a.png', allowedOrigins)
    ).toBeUndefined()
  })

  it('matches extensions and MIME types case-insensitively', () => {
    const png = new File(['x'], 'photo.png', { type: 'image/png' })
    expect(validateFileType(png, '.PNG')).toBe(true)
    expect(validateFileType(png, 'IMAGE/PNG')).toBe(true)
  })

  it('falls back to extension when MIME type is empty', () => {
    const jpg = new File(['x'], 'photo.jpg', { type: '' })
    expect(validateFileType(jpg, 'image/*')).toBe(true)
    expect(validateFileType(jpg, '.jpg')).toBe(true)
    expect(validateFileType(jpg, '.png')).toBe(false)
  })

  it('accepts image extensions for image/* when the type is empty or octet-stream', () => {
    const empty = new File(['x'], 'photo.webp', { type: '' })
    const octet = new File(['x'], 'photo.png', { type: 'application/octet-stream' })
    const text = new File(['x'], 'notes.txt', { type: 'application/octet-stream' })
    expect(validateFileType(empty, 'image/*')).toBe(true)
    expect(validateFileType(octet, 'image/*')).toBe(true)
    expect(validateFileType(text, 'image/*')).toBe(false)
    expect(validateFileType(text, '*/*')).toBe(true)
    expect(validateFileType(text, '')).toBe(true)
  })

  it('keeps only the first file when multiple is false', async () => {
    const prepared = await prepareUploadFiles({
      currentCount: 0,
      incomingFiles: [
        new File(['a'], 'a.png', { type: 'image/png' }),
        new File(['b'], 'b.png', { type: 'image/png' })
      ],
      multiple: false
    })
    expect(prepared.acceptedFiles.map((file) => file.name)).toEqual(['a.png'])
    expect(prepared.rejectedFiles.map((item) => item.reason)).toEqual(['single'])
  })

  it('does not let rejected files occupy limit slots', async () => {
    const prepared = await prepareUploadFiles({
      currentCount: 0,
      incomingFiles: [
        new File(['bad'], 'bad.txt', { type: 'text/plain' }),
        new File(['ok'], 'good.jpg', { type: 'image/jpeg' })
      ],
      limit: 1,
      accept: 'image/*'
    })

    expect(prepared.acceptedFiles.map((file) => file.name)).toEqual(['good.jpg'])
    expect(prepared.rejectedExceedFiles).toEqual([])
    expect(prepared.rejectedFiles.map((item) => item.reason)).toEqual(['type'])
  })

  it('keeps single-selection rejections out of the limit calculation', async () => {
    const [first, second, third] = ['a', 'b', 'c'].map((name) => new File([name], `${name}.txt`))
    const prepared = await prepareUploadFiles({
      currentCount: 0,
      incomingFiles: [first!, second!, third!],
      multiple: false,
      limit: 2
    })

    expect(prepared.acceptedFiles).toEqual([first])
    expect(prepared.rejectedFiles).toEqual([
      { file: second, reason: 'single' },
      { file: third, reason: 'single' }
    ])
    expect(prepared.rejectedExceedFiles).toEqual([])
    expect(prepared.rejectedFiles.some(({ file }) => prepared.acceptedFiles.includes(file))).toBe(
      false
    )
  })

  it('submits only successful files with usable URLs', () => {
    const files: UploadFile[] = (['ready', 'queued', 'uploading', 'error', 'success'] as const).map(
      (status) => ({
        uid: status,
        name: `${status}.txt`,
        status,
        url: `https://cdn.example/${status}.txt`
      })
    )

    expect(uploadSubmitValues(files)).toEqual(['https://cdn.example/success.txt'])
    expect(uploadSubmitValues([{ uid: 'local', name: 'local.txt', status: 'success' }])).toEqual([])
  })
})

describe('createUploadController', () => {
  function createHost(initial: UploadFile[] = []) {
    let list = initial
    return {
      getFileList: () => list,
      setFileList: (next: UploadFile[]) => {
        list = next
      },
      snapshot: () => list
    }
  }

  it('keeps files ready when action and customRequest are omitted', async () => {
    const host = createHost()
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: false
      }),
      callbacks: {}
    })

    await controller.processFiles([new File(['a'], 'a.txt', { type: 'text/plain' })])
    expect(host.snapshot()).toHaveLength(1)
    expect(host.snapshot()[0]?.status).toBe('ready')
    controller.dispose()
  })

  it('does not upload when autoUpload is false until submit', async () => {
    const host = createHost()
    const requests: string[] = []
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: false,
        queue: false,
        maxConcurrent: 2,
        resumable: false,
        customRequest: ({ file, onSuccess }) => {
          requests.push(file.name)
          onSuccess?.({})
        }
      }),
      callbacks: {}
    })

    await controller.processFiles([new File(['a'], 'hold.txt', { type: 'text/plain' })])
    expect(requests).toEqual([])
    expect(host.snapshot()[0]?.status).toBe('ready')
    await controller.submit()
    expect(requests).toEqual(['hold.txt'])
    expect(host.snapshot()[0]?.status).toBe('success')
    controller.dispose()
  })

  it('settles chunk uploads with the successful response URL', async () => {
    const host = createHost()
    const response = { url: 'https://cdn.example/final.txt' }
    const customRequest = vi.fn(({ onSuccess }: UploadRequestOptions) => onSuccess?.(response))
    const onSuccess = vi.fn()
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: false,
        chunkSize: 2,
        customRequest
      }),
      callbacks: { onSuccess }
    })

    await controller.processFiles([new File(['abcdef'], 'final.txt')])

    expect(customRequest).toHaveBeenCalledTimes(3)
    expect(host.snapshot()[0]).toMatchObject({
      status: 'success',
      progress: 100,
      url: response.url
    })
    expect(uploadSubmitValues(host.snapshot())).toEqual([response.url])
    expect(onSuccess).toHaveBeenCalledExactlyOnceWith(response, host.snapshot()[0])
    controller.dispose()
  })

  it('resumes only the failed item and carries its last usable response across retries', async () => {
    const host = createHost()
    const file = new File(['abcdefgh'], 'same.bin', { lastModified: 17 })
    const response = { data: { fileUrl: 'https://cdn.example/first' } }
    const onSuccess = vi.fn()
    const requests: UploadRequestOptions[] = []
    let chunkSize = 2
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: true,
        chunkSize,
        customRequest: (request) => {
          requests.push(request)
          if (requests.length === 2) request.onError?.(new Error('retry'))
          else request.onSuccess?.(requests.length === 1 ? response : {})
        }
      }),
      callbacks: { onSuccess }
    })

    await controller.processFiles([file])
    expect(uploadSubmitValues(host.snapshot())).toEqual([])
    await controller.processFiles([file])
    chunkSize = 2.9
    await controller.retry(host.snapshot()[0]!)

    expect(requests.map((r) => r.chunkIndex)).toEqual([0, 1, 0, 1, 2, 3, 1, 2, 3])
    expect(requests.every((r) => r.resumeKey === 'same.bin:8:17')).toBe(true)
    expect(onSuccess).toHaveBeenLastCalledWith(response, host.snapshot()[0])
    expect(host.snapshot()[1]?.url).toBeUndefined()
    expect(uploadSubmitValues(host.snapshot())).toEqual([response.data.fileUrl])
    controller.dispose()
  })

  it('restarts from byte zero when the File or the chunk plan changes under one uid', async () => {
    const host = createHost()
    const original = new File(['abcdefgh'], 'same.bin', { lastModified: 17 })
    const replacement = new File(['12345678'], 'same.bin', { lastModified: 17 })
    const requests: UploadRequestOptions[] = []
    let chunkSize = 2
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: true,
        chunkSize,
        customRequest: (request) => {
          requests.push(request)
          if (request.totalChunks === 4 && request.chunkIndex === 1) {
            request.onError?.(new Error('retry'))
          } else {
            request.onSuccess?.(request.totalChunks === 4 ? { url: 'https://cdn.example/old' } : {})
          }
        }
      }),
      callbacks: {}
    })

    await controller.processFiles([original])
    host.setFileList([{ ...host.snapshot()[0]!, file: replacement }])
    await controller.retry(host.snapshot()[0]!)
    chunkSize = 4
    await controller.retry(host.snapshot()[0]!)

    const payloads = await Promise.all(
      requests.map(async (r) => [r.chunkIndex, await r.file.text()])
    )
    expect(payloads).toEqual([
      [0, 'ab'],
      [1, 'cd'],
      [0, '12'],
      [1, '34'],
      [0, '1234'],
      [1, '5678']
    ])
    expect(host.snapshot()[0]?.status).toBe('success')
    expect(uploadSubmitValues(host.snapshot())).toEqual([])
    controller.dispose()
  })

  it.each([false, true])(
    'slices queued chunks once for autoUpload=%s and isolates queue items from requests',
    async (autoUpload) => {
      const host = createHost()
      const file = new File(['abcdefghijkl'], 'sample.bin', { type: 'text/plain' })
      let sliceCount = 0
      const originalSlice = file.slice.bind(file)
      file.slice = (start, end) => {
        sliceCount += 1
        return originalSlice(start, end)
      }
      const requests: UploadRequestOptions[] = []
      const publicSnapshots: number[][] = []
      const onChunkProgress = vi.fn()
      const controller = createUploadController({
        host,
        getConfig: () => ({
          autoUpload,
          queue: true,
          maxConcurrent: 2,
          resumable: false,
          chunkSize: 2,
          customRequest: (req) => {
            requests.push(req)
            req.onProgress?.(50)
            req.onSuccess?.({})
          }
        }),
        callbacks: {
          onQueueChange: (items) => {
            if (publicSnapshots.length === 0) {
              publicSnapshots.push(items[0]?.chunks.map((c) => c.index) ?? [])
            }
            for (const item of items) {
              item.chunks.reverse()
              if (item.chunks[0]) item.chunks[0].start = -1
            }
          },
          onChunkProgress
        }
      })

      await controller.processFiles([file])
      if (!autoUpload) await controller.submit()

      expect(sliceCount).toBe(6)
      expect(requests.map((r) => r.chunkIndex)).toEqual([0, 1, 2, 3, 4, 5])
      expect(requests.map((r) => r.file.size)).toEqual([2, 2, 2, 2, 2, 2])
      expect(
        requests.map((r) => [r.chunk?.index, r.chunk?.start, r.chunk?.end, r.chunk?.size])
      ).toEqual([
        [0, 0, 2, 2],
        [1, 2, 4, 2],
        [2, 4, 6, 2],
        [3, 6, 8, 2],
        [4, 8, 10, 2],
        [5, 10, 12, 2]
      ])
      expect(requests.every((r) => !Object.isFrozen(r.chunk))).toBe(true)
      expect(publicSnapshots).toEqual([[0, 1, 2, 3, 4, 5]])
      expect(requests.map((r) => r.chunk?.start)).toEqual([0, 2, 4, 6, 8, 10])
      expect(onChunkProgress).toHaveBeenCalledTimes(6)
      expect(host.snapshot()[0]?.status).toBe('success')
      controller.dispose()
    }
  )

  it('replans queued chunks when effective chunkSize changes after planning', async () => {
    const host = createHost()
    const file = new File(['abcdefghijkl'], 'size.bin', { lastModified: 1 })
    let sliceCount = 0
    const originalSlice = file.slice.bind(file)
    file.slice = (start, end) => {
      sliceCount += 1
      return originalSlice(start, end)
    }

    let chunkSize = 2
    const bodies: string[] = []
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: true,
        maxConcurrent: 1,
        resumable: false,
        chunkSize,
        customRequest: async (req) => {
          bodies.push(await req.file.text())
          req.onSuccess?.({})
        }
      }),
      callbacks: {
        onQueueChange: () => {
          chunkSize = 4
        }
      }
    })

    await controller.processFiles([file])

    expect(sliceCount).toBe(9)
    expect(bodies).toEqual(['abcd', 'efgh', 'ijkl'])
    expect(host.snapshot()[0]?.status).toBe('success')
    controller.dispose()
  })

  it('replans queued chunks when controlled fileList swaps the File after planning', async () => {
    const plannedFile = new File(['mnopqrstuvwx'], 'planned.bin', { lastModified: 2 })
    const swappedFile = new File(['ABCDEFGHIJKL'], 'swapped.bin', { lastModified: 3 })
    let plannedSlices = 0
    let swappedSlices = 0
    const plannedSlice = plannedFile.slice.bind(plannedFile)
    plannedFile.slice = (start, end) => {
      plannedSlices += 1
      return plannedSlice(start, end)
    }
    const replacementSlice = swappedFile.slice.bind(swappedFile)
    swappedFile.slice = (start, end) => {
      swappedSlices += 1
      return replacementSlice(start, end)
    }

    const host = createHost([
      { uid: 'swap-1', name: plannedFile.name, status: 'ready', file: plannedFile }
    ])
    const bodies: string[] = []
    let swapped = false
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: false,
        queue: true,
        maxConcurrent: 1,
        resumable: false,
        chunkSize: 2,
        customRequest: async (req) => {
          bodies.push(await req.file.text())
          req.onSuccess?.({})
        }
      }),
      callbacks: {
        onQueueChange: () => {
          if (!swapped) {
            swapped = true
            host.setFileList([
              { uid: 'swap-1', name: swappedFile.name, status: 'queued', file: swappedFile }
            ])
          }
        }
      }
    })

    await controller.submit()

    expect(plannedSlices).toBe(6)
    expect(swappedSlices).toBe(6)
    expect(bodies).toEqual(['AB', 'CD', 'EF', 'GH', 'IJ', 'KL'])
    expect(host.snapshot()[0]?.status).toBe('success')
    controller.dispose()
  })

  it('ignores pending validation results after disposal', async () => {
    const host = createHost()
    const setFileList = vi.spyOn(host, 'setFileList')
    let allowUpload!: (allowed: boolean) => void
    const validation = new Promise<boolean>((resolve) => {
      allowUpload = resolve
    })
    const beforeUpload = vi.fn(() => validation)
    const onChange = vi.fn()
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: false,
        queue: false,
        maxConcurrent: 2,
        resumable: false,
        beforeUpload
      }),
      callbacks: { onChange }
    })

    const processing = controller.processFiles([new File(['a'], 'pending.txt')])
    await vi.waitFor(() => expect(beforeUpload).toHaveBeenCalledOnce())
    controller.dispose()
    allowUpload(true)
    await processing

    expect(host.snapshot()).toEqual([])
    expect(setFileList).not.toHaveBeenCalled()
    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not resurrect a file removed during upload', async () => {
    const host = createHost()
    let finish: (() => void) | undefined
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: false,
        customRequest: ({ onSuccess, onProgress }) => {
          onProgress?.(40)
          finish = () => onSuccess?.({})
        }
      }),
      callbacks: {}
    })

    const process = controller.processFiles([new File(['a'], 'gone.txt', { type: 'text/plain' })])
    await vi.waitFor(() => {
      expect(host.snapshot()[0]).toBeDefined()
    })
    const current = host.snapshot()[0]
    await controller.remove(current!)
    finish?.()
    await process
    expect(host.snapshot()).toEqual([])
    controller.dispose()
  })

  it('settles an aborted custom upload as retryable and ignores late progress', async () => {
    const host = createHost()
    const abort = vi.fn()
    let pending: UploadRequestOptions | undefined
    const controller = createUploadController({
      host,
      getConfig: () => ({
        autoUpload: true,
        queue: false,
        maxConcurrent: 2,
        resumable: false,
        customRequest: (request) => {
          if (pending) request.onSuccess?.({})
          else pending = request
          return { abort }
        }
      }),
      callbacks: {}
    })
    const uploading = controller.processFiles([new File(['a'], 'cancel.txt')])
    await vi.waitFor(() => expect(pending).toBeDefined())
    controller.abort()
    await uploading
    expect(abort).toHaveBeenCalledOnce()
    expect(host.snapshot()[0]?.status).toBe('error')
    pending?.onProgress?.(100)
    expect(host.snapshot()[0]?.status).toBe('error')
    await controller.retry(host.snapshot()[0]!)
    expect(host.snapshot()[0]?.status).toBe('success')
    controller.dispose()
    expect(abort).toHaveBeenCalledOnce()
  })

  it.each([false, true])(
    'settles over-limit auto uploads as error and continues when queue is %s',
    async (queue) => {
      const host = createHost()
      const requests: string[] = []
      const onError = vi.fn()
      const onSuccess = vi.fn()
      const controller = createUploadController({
        host,
        getConfig: () => ({
          autoUpload: true,
          queue,
          maxConcurrent: 2,
          resumable: false,
          chunkSize: 1,
          customRequest: ({ file, onSuccess: succeed }) => {
            requests.push(file.name)
            succeed?.({})
          }
        }),
        callbacks: { onError, onSuccess }
      })
      const over = new File([new Uint8Array(10_001)], 'over.bin')

      await expect(
        controller.processFiles([new File(['a'], 'first.txt'), over, new File(['b'], 'last.txt')])
      ).resolves.toBeUndefined()

      expect(requests).toEqual(['first.txt', 'last.txt'])
      expect(host.snapshot().map((item) => item.status)).toEqual(['success', 'error', 'success'])
      expect(host.snapshot()[1]?.error).toBe('Upload exceeds the chunk limit of 10000')
      expect(onError).toHaveBeenCalledExactlyOnceWith(
        new Error('Upload exceeds the chunk limit of 10000'),
        host.snapshot()[1]
      )
      expect(onSuccess).toHaveBeenCalledTimes(2)
      controller.dispose()
    }
  )

  it.each([false, true])(
    'settles over-limit manual submit as error and continues when queue is %s',
    async (queue) => {
      const host = createHost()
      const requests: string[] = []
      const onError = vi.fn()
      const controller = createUploadController({
        host,
        getConfig: () => ({
          autoUpload: false,
          queue,
          maxConcurrent: 2,
          resumable: false,
          chunkSize: 1,
          customRequest: ({ file, onSuccess: succeed }) => {
            requests.push(file.name)
            succeed?.({})
          }
        }),
        callbacks: { onError }
      })
      const over = new File([new Uint8Array(10_001)], 'over.bin')

      await controller.processFiles([over, new File(['k'], 'ok.txt')])
      expect(host.snapshot().map((item) => item.status)).toEqual(['ready', 'ready'])

      await expect(controller.submit()).resolves.toBeUndefined()

      expect(requests).toEqual(['ok.txt'])
      expect(host.snapshot().map((item) => item.status)).toEqual(['error', 'success'])
      expect(onError).toHaveBeenCalledExactlyOnceWith(
        new Error('Upload exceeds the chunk limit of 10000'),
        host.snapshot()[0]
      )
      controller.dispose()
    }
  )
})

describe('upload-utils chrome tokens', () => {
  it('uses theme tokens on idle drag area instead of hardcoded gray/white', () => {
    const classes = getDragAreaClasses(false, false)
    expect(classes).not.toContain('border-gray-300')
    expect(classes).not.toContain('bg-white')
    expect(classes).toContain('--tiger-border')
  })

  it('uses theme border token on picture-card ready and success chrome', () => {
    const ready = getPictureCardClasses('ready')
    const success = getPictureCardClasses('success')
    expect(ready).not.toContain('border-gray-300')
    expect(success).not.toContain('border-gray-300')
    expect(ready).toContain('--tiger-border')
    expect(success).toContain('--tiger-border')
  })
})

describe('upload-utils preview URL cache', () => {
  it('reuses URLs for the same File and revokes replaced blob URLs on sync, external url and dispose', () => {
    const createObjectURL = vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValueOnce('blob:first')
      .mockReturnValueOnce('blob:second')
    const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined)
    const firstFile = new File(['a'], 'a.png', { type: 'image/png' })
    const secondFile = new File(['b'], 'a.png', { type: 'image/png' })

    try {
      const cache = createUploadPreviewUrlCache()
      cache.sync([{ uid: 'u1', name: 'a.png', file: firstFile }])
      expect(cache.get({ uid: 'u1', name: 'a.png', file: firstFile })).toBe('blob:first')

      cache.sync([{ uid: 'u1', name: 'a.png', progress: 50, file: firstFile }])
      expect(createObjectURL).toHaveBeenCalledTimes(1)
      expect(revokeObjectURL).not.toHaveBeenCalled()

      cache.sync([{ uid: 'u1', name: 'a.png', file: secondFile }])
      expect(cache.get({ uid: 'u1', name: 'a.png', file: secondFile })).toBe('blob:second')
      expect(createObjectURL).toHaveBeenCalledTimes(2)
      expect(revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:first')

      const external = 'https://cdn.example/a.png'
      cache.sync([{ uid: 'u1', name: 'a.png', url: external, file: secondFile }])
      expect(cache.get({ uid: 'u1', name: 'a.png', url: external, file: secondFile })).toBe(
        external
      )
      expect(revokeObjectURL).toHaveBeenCalledTimes(2)
      expect(revokeObjectURL).toHaveBeenLastCalledWith('blob:second')

      cache.dispose()
      expect(revokeObjectURL).toHaveBeenCalledTimes(2)
      expect(revokeObjectURL).not.toHaveBeenCalledWith(external)
    } finally {
      createObjectURL.mockRestore()
      revokeObjectURL.mockRestore()
    }
  })
})
