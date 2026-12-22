import { useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'
import {
  createImperativeHost,
  createLoadingBarController,
  getLoadingBarNoticeText,
  isBrowser,
  readDocumentOwnerLocale,
  type LoadingBarApi,
  type LoadingBarOptions,
  type LoadingBarRuntimeState
} from '@expcat/tigercat-core'
import { LoadingBarContainer } from './LoadingBarContainer'

export { LoadingBarContainer } from './LoadingBarContainer'
export type { LoadingBarContainerProps } from './LoadingBarContainer'

let controller: ReturnType<typeof createLoadingBarController> | null = null

function getController(): ReturnType<typeof createLoadingBarController> {
  if (!controller) {
    controller = createLoadingBarController()
    controller.subscribe(() => {
      const next = controller?.getState()
      if (!next || next.visible || next.notice) return
      host.teardown()
    })
  }
  return controller
}

const host = createImperativeHost<Root>({
  mount(element) {
    const root = createRoot(element)
    flushSync(() => {
      root.render(<LoadingBarHost />)
    })
    return root
  },
  unmount(root) {
    root.unmount()
  }
})

function subscribeLoadingBar(onStoreChange: () => void): () => void {
  return getController().subscribe(onStoreChange)
}

function getLoadingBarSnapshot(): LoadingBarRuntimeState {
  return getController().getState()
}

function LoadingBarHost() {
  const state = useSyncExternalStore(
    subscribeLoadingBar,
    getLoadingBarSnapshot,
    getLoadingBarSnapshot
  )

  const notice = getLoadingBarNoticeText(state.notice, readDocumentOwnerLocale() ?? undefined)
  if (!state.visible) {
    return notice ? (
      <span className="sr-only" role="status">
        {notice}
      </span>
    ) : null
  }

  return (
    <LoadingBarContainer
      percentage={state.percentage}
      status={state.status}
      color={state.color}
      height={state.height}
      className={state.className}
      style={state.style}
      ariaLabel={state.ariaLabel}
      minimumDisplayMs={state.minimumDisplayMs}
      notice={notice}
      noticeToken={state.noticeToken}
    />
  )
}

function syncHost(container?: string | HTMLElement, preserveExisting = false): void {
  if (!isBrowser()) return
  const state = getController().getState()
  if (!state.visible && !state.notice) return
  if (preserveExisting && host.isMounted()) return
  host.ensure(container)
}

export const LoadingBar: LoadingBarApi = {
  start(options?: LoadingBarOptions): void {
    if (!isBrowser()) return
    getController().start(options)
    syncHost(options?.container ?? getController().getState().container)
  },
  set(percentage: number): void {
    if (!isBrowser()) return
    getController().set(percentage)
    syncHost(getController().getState().container)
  },
  inc(delta?: number): void {
    if (!isBrowser()) return
    getController().inc(delta)
    syncHost(getController().getState().container)
  },
  finish(): void {
    if (!isBrowser()) return
    getController().finish()
    syncHost(getController().getState().container, true)
  },
  error(): void {
    if (!isBrowser()) return
    getController().error()
    syncHost(getController().getState().container, true)
  },
  clear(): void {
    if (!isBrowser()) return
    getController().clear()
    host.teardown()
  }
}

export default LoadingBar
