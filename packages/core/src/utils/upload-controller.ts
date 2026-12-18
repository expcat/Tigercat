/**
 * Shared upload session: accept, queue, request, abort, and remove.
 * Vue/React only bind DOM and the controlled `fileList`.
 */

import type {
  UploadChunk,
  UploadFile,
  UploadQueueItem,
  UploadRejectedFile,
  UploadRequestOptions
} from '../types/upload'
import {
  createUploadChunks,
  createUploadQueueItem,
  getUploadResumeKey,
  runUploadQueue
} from './upload-queue-utils'
import {
  fileToUploadFile,
  prepareUploadFiles,
  readUploadResponseUrl,
  startXhrUpload,
  type BeforeUploadHandler
} from './upload-utils'

export interface UploadControllerConfig {
  accept?: string
  limit?: number
  maxSize?: number
  autoUpload: boolean
  queue: boolean
  maxConcurrent: number
  chunkSize?: number
  resumable: boolean
  action?: string
  /** Form field name. Not the multipart filename. */
  name?: string
  /** Multipart filename for the default action request. */
  fileFieldName?: string
  multiple?: boolean
  method?: string
  headers?: Record<string, string>
  data?: Record<string, string | Blob>
  withCredentials?: boolean
  customRequest?: (options: UploadRequestOptions) => void | { abort?: () => void }
  beforeUpload?: BeforeUploadHandler
}

export interface UploadControllerCallbacks {
  onChange?: (file: UploadFile, fileList: UploadFile[]) => void
  onRemove?: (file: UploadFile, fileList: UploadFile[]) => void | boolean | Promise<void | boolean>
  onProgress?: (progress: number, file: UploadFile) => void
  onSuccess?: (response: unknown, file: UploadFile) => void
  onError?: (error: Error, file: UploadFile) => void
  onExceed?: (files: File[], fileList: UploadFile[]) => void
  onReject?: (files: UploadRejectedFile[]) => void
  onQueueChange?: (queue: UploadQueueItem[]) => void
  onChunkProgress?: (chunk: UploadChunk, progress: number, file: UploadFile) => void
}

export interface UploadControllerHost {
  getFileList(): UploadFile[]
  setFileList(list: UploadFile[], changed?: UploadFile): void
}

export interface UploadController {
  processFiles(incoming: File[]): Promise<void>
  submit(): Promise<void>
  abort(uid?: string): void
  retry(file: UploadFile): Promise<void>
  remove(file: UploadFile): Promise<boolean>
  dispose(): void
}

export function createUploadController(options: {
  host: UploadControllerHost
  getConfig: () => UploadControllerConfig
  callbacks: UploadControllerCallbacks
}): UploadController {
  const removedUids = new Set<string>()
  const abortByUid = new Map<string, () => void>()
  const inflightUids = new Set<string>()
  // A file's chunks run in order, so only the completed prefix can be resumed.
  const checkpoints = new Map<
    string,
    { file: File; chunkSize: number; nextIndex: number; response?: unknown }
  >()
  let processChain: Promise<void> = Promise.resolve()
  let disposed = false
  const queueAbort = new AbortController()

  function enqueue(task: () => Promise<void>): Promise<void> {
    const run = processChain.then(
      () => (disposed ? undefined : task()),
      () => (disposed ? undefined : task())
    )
    processChain = run.then(
      () => undefined,
      () => undefined
    )
    return run
  }

  function liveList(): UploadFile[] {
    const list = options.host.getFileList()
    return Array.isArray(list) ? list : []
  }

  function emitList(list: UploadFile[], changed?: UploadFile): void {
    const liveIds = new Set(liveList().map((item) => item.uid))
    const kept = list.filter((item) => liveIds.has(item.uid) || item.uid === changed?.uid)
    options.host.setFileList(kept, changed)
    if (changed) options.callbacks.onChange?.(changed, kept)
  }

  function patchUid(
    uid: string,
    patch: Partial<UploadFile>,
    source?: File
  ): UploadFile | undefined {
    if (disposed || removedUids.has(uid)) return undefined
    const list = liveList()
    let changed: UploadFile | undefined
    const next = list.map((item) => {
      if (item.uid !== uid || (source && item.file && item.file !== source)) return item
      changed = { ...item, ...patch }
      return changed
    })
    if (!changed) return undefined
    emitList(next, changed)
    return changed
  }

  function requestOne(
    file: File,
    uid: string,
    extra: {
      originalFile?: File
      chunk?: UploadChunk
      totalChunks?: number
      resumeKey?: string
    },
    config = options.getConfig()
  ): Promise<unknown> {
    const source = extra.resumeKey ? extra.originalFile : undefined

    return new Promise((resolve, reject) => {
      let settled = false
      const finish = (fn: () => void): void => {
        if (settled) return
        settled = true
        abortByUid.delete(uid)
        fn()
      }

      const applyProgress = (progress: number): void => {
        if (settled) return
        const nextProgress = extra.chunk
          ? Math.round(((extra.chunk.index + progress / 100) / (extra.totalChunks ?? 1)) * 100)
          : progress
        const current = patchUid(uid, { progress: nextProgress, status: 'uploading' }, source)
        if (!current) return
        if (extra.chunk) options.callbacks.onChunkProgress?.(extra.chunk, progress, current)
        options.callbacks.onProgress?.(nextProgress, current)
      }

      const request: UploadRequestOptions = {
        file,
        originalFile: extra.originalFile,
        chunk: extra.chunk,
        chunkIndex: extra.chunk?.index,
        totalChunks: extra.totalChunks,
        resumeKey: extra.resumeKey,
        onProgress: applyProgress,
        onSuccess: (response) => {
          finish(() => resolve(response))
        },
        onError: (error) => {
          finish(() => {
            const current = patchUid(uid, { status: 'error', error: error.message }, source)
            if (current) options.callbacks.onError?.(error, current)
            reject(error)
          })
        },
        onAbort: (abort) => {
          if (settled) return
          abortByUid.set(uid, () => {
            try {
              abort()
            } finally {
              request.onError?.(new Error('Upload aborted'))
            }
          })
        }
      }

      let abortHandle: { abort?: () => void } | void
      if (config.customRequest) {
        try {
          abortHandle = config.customRequest(request)
        } catch (error) {
          request.onError?.(error instanceof Error ? error : new Error(String(error)))
          return
        }
      } else if (config.action) {
        abortHandle = startXhrUpload({
          file,
          action: config.action,
          filename: config.fileFieldName || 'file',
          method: config.method,
          headers: config.headers,
          data: config.data,
          withCredentials: config.withCredentials,
          onProgress: request.onProgress,
          onSuccess: request.onSuccess,
          onError: request.onError
        })
      } else {
        finish(() => resolve(undefined))
        return
      }

      const abort = abortHandle?.abort
      if (typeof abort === 'function') {
        request.onAbort?.(abort)
      }
    })
  }

  async function uploadOne({ uid, file }: UploadFile): Promise<boolean> {
    if (!file || disposed || removedUids.has(uid) || inflightUids.has(uid)) return false

    const config = options.getConfig()
    if (!config.customRequest && !config.action) return true

    inflightUids.add(uid)
    try {
      const previous = checkpoints.get(uid)
      checkpoints.delete(uid)
      const resumeKey = config.resumable ? getUploadResumeKey(file) : undefined
      const requestedSize = config.customRequest && config.chunkSize
      // A resumable attempt must not switch transports between slices.
      const chunkConfig = resumeKey && requestedSize ? { ...config } : undefined
      patchUid(uid, { status: 'uploading', progress: 0, error: undefined })

      const chunks = requestedSize ? createUploadChunks(file, requestedSize) : []

      let response: unknown
      if (chunks.length <= 1) {
        response = await requestOne(file, uid, { resumeKey })
      } else {
        // For a multi-chunk file the first slice has the normalized chunk size.
        const chunkSize = chunks[0].size
        const plan =
          resumeKey && previous?.file === file && previous.chunkSize === chunkSize
            ? previous
            : { file, chunkSize, nextIndex: 0, response: undefined }
        if (resumeKey && !disposed) checkpoints.set(uid, plan)
        while (plan.nextIndex < chunks.length) {
          if (disposed || removedUids.has(uid)) return false
          const chunk = chunks[plan.nextIndex]
          const chunkFile = new File([chunk.blob], file.name, {
            type: file.type,
            lastModified: file.lastModified
          })
          const chunkResponse = await requestOne(
            chunkFile,
            uid,
            { originalFile: file, chunk, totalChunks: chunks.length, resumeKey },
            chunkConfig
          )
          if (readUploadResponseUrl(chunkResponse)) plan.response = chunkResponse
          plan.nextIndex++
        }
        checkpoints.delete(uid)
        response = plan.response ?? { chunks: chunks.length, resumeKey }
      }

      const url = readUploadResponseUrl(response)
      const current = patchUid(
        uid,
        { status: 'success', progress: 100, ...(url ? { url } : {}) },
        resumeKey && chunks.length > 1 ? file : undefined
      )
      if (current) options.callbacks.onSuccess?.(response, current)
      return true
    } finally {
      inflightUids.delete(uid)
    }
  }

  async function uploadAccepted(added: UploadFile[]): Promise<void> {
    const config = options.getConfig()
    if (!config.autoUpload) return
    if (!config.customRequest && !config.action) return

    if (config.queue) {
      const queueItems = added.flatMap((item) =>
        item.file ? [createUploadQueueItem(item.file, item.uid, config.chunkSize)] : []
      )
      options.callbacks.onQueueChange?.(queueItems)
      await runUploadQueue(
        queueItems,
        async (item) => {
          const uploadFile = liveList().find((candidate) => candidate.uid === item.id)
          if (!uploadFile || removedUids.has(item.id) || disposed) return false
          return uploadOne(uploadFile)
        },
        {
          concurrency: config.maxConcurrent,
          onChange: options.callbacks.onQueueChange,
          signal: queueAbort.signal
        }
      )
      return
    }

    for (const uploadFile of added) {
      if (removedUids.has(uploadFile.uid)) continue
      try {
        await uploadOne(uploadFile)
      } catch {
        // error already patched
      }
    }
  }

  async function processFilesInner(incoming: File[]): Promise<void> {
    if (disposed || incoming.length === 0) return
    const config = options.getConfig()
    const currentList = liveList()
    const prepared = await prepareUploadFiles({
      currentCount: currentList.length,
      incomingFiles: incoming,
      limit: config.limit,
      accept: config.accept,
      maxSize: config.maxSize,
      multiple: config.multiple,
      beforeUpload: config.beforeUpload
    })
    if (disposed) return

    if (prepared.rejectedExceedFiles.length > 0) {
      options.callbacks.onExceed?.(prepared.rejectedExceedFiles, currentList)
    }
    if (prepared.rejectedFiles.length > 0) {
      options.callbacks.onReject?.(prepared.rejectedFiles)
    }

    const added: UploadFile[] = []
    for (const file of prepared.acceptedFiles) {
      const uploadFile = fileToUploadFile(file)
      if (config.queue && config.autoUpload) uploadFile.status = 'queued'
      added.push(uploadFile)
      emitList([...liveList(), uploadFile], uploadFile)
    }

    await uploadAccepted(added)
  }

  function processFiles(incoming: File[]): Promise<void> {
    return enqueue(() => processFilesInner(incoming))
  }

  async function submit(): Promise<void> {
    return enqueue(() => submitInner())
  }

  async function submitInner(): Promise<void> {
    const config = options.getConfig()
    const ready = liveList().filter(
      (item) => (item.status === 'ready' || item.status === 'queued') && item.file
    )
    if (config.queue) {
      for (const item of ready) {
        if (item.status !== 'queued') patchUid(item.uid, { status: 'queued' })
      }
    }
    if (ready.length === 0) return
    if (!config.customRequest && !config.action) return

    if (config.queue) {
      const queueItems = ready.map((item) =>
        createUploadQueueItem(item.file as File, item.uid, config.chunkSize)
      )
      options.callbacks.onQueueChange?.(queueItems)
      await runUploadQueue(
        queueItems,
        async (item) => {
          const uploadFile = liveList().find((candidate) => candidate.uid === item.id)
          if (!uploadFile || removedUids.has(item.id) || disposed) return false
          return uploadOne(uploadFile)
        },
        {
          concurrency: config.maxConcurrent,
          onChange: options.callbacks.onQueueChange,
          signal: queueAbort.signal
        }
      )
      return
    }

    for (const item of ready) {
      try {
        await uploadOne(item)
      } catch {
        // error already patched
      }
    }
  }

  function abort(uid?: string): void {
    if (uid) {
      abortByUid.get(uid)?.()
      abortByUid.delete(uid)
      return
    }
    abortByUid.forEach((fn) => fn())
    abortByUid.clear()
  }

  async function retry(file: UploadFile): Promise<void> {
    return enqueue(async () => {
      if (disposed || file.status !== 'error' || !file.file) return
      try {
        await uploadOne(file)
      } catch {
        // error already patched
      }
    })
  }

  async function remove(file: UploadFile): Promise<boolean> {
    const next = liveList().filter((item) => item.uid !== file.uid)
    const allowed = await options.callbacks.onRemove?.(file, next)
    if (allowed === false) return false
    removedUids.add(file.uid)
    checkpoints.delete(file.uid)
    abort(file.uid)
    emitList(
      liveList().filter((item) => item.uid !== file.uid),
      file
    )
    return true
  }

  function dispose(): void {
    disposed = true
    checkpoints.clear()
    queueAbort.abort()
    abort()
  }

  return { processFiles, submit, abort, retry, remove, dispose }
}
