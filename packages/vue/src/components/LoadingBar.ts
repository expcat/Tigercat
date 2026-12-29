import {
  computed,
  createApp,
  defineComponent,
  h,
  onBeforeUnmount,
  provide,
  shallowRef,
  type App,
  type PropType
} from 'vue'
import {
  createImperativeHost,
  createLoadingBarController,
  getLoadingBarNoticeText,
  isBrowser,
  readDocumentOwnerLocale,
  type LoadingBarApi,
  type LoadingBarOptions,
  type LoadingBarRuntimeState,
  type TigerConfig,
  type TigerLocale
} from '@expcat/tigercat-core'
import { LoadingBarContainer } from './LoadingBarContainer'
import { TigerConfigKey } from './tiger-config'

export { LoadingBarContainer } from './LoadingBarContainer'
export type { VueLoadingBarContainerProps } from './LoadingBarContainer'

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

const host = createImperativeHost<App<Element>>({
  mount(element) {
    const app = createApp(LoadingBarHost, { hostElement: element })
    app.mount(element)
    return app
  },
  unmount(app) {
    app.unmount()
  }
})

function readHostLocale(hostElement: HTMLElement): Partial<TigerLocale> | undefined {
  const doc = hostElement.ownerDocument
  if (doc !== document) {
    const targetLocale = readDocumentOwnerLocale(doc.documentElement)
    if (targetLocale) return targetLocale
  }
  return readDocumentOwnerLocale()
}

const LoadingBarHost = /* @__PURE__ */ defineComponent({
  name: 'TigerLoadingBarHost',
  props: {
    hostElement: {
      type: Object as PropType<HTMLElement>,
      required: true
    }
  },
  setup(props) {
    const state = shallowRef<LoadingBarRuntimeState>(getController().getState())
    const locale = shallowRef(readHostLocale(props.hostElement))
    const stop = getController().subscribe(() => {
      state.value = getController().getState()
      locale.value = readHostLocale(props.hostElement)
    })
    onBeforeUnmount(stop)

    provide(
      TigerConfigKey,
      computed(() => ({ locale: locale.value }) as TigerConfig)
    )

    return () => {
      const current = state.value
      const notice = getLoadingBarNoticeText(current.notice, locale.value)
      if (!current.visible) {
        return notice ? h('span', { class: 'sr-only', role: 'status' }, notice) : null
      }
      return h(LoadingBarContainer, {
        percentage: current.percentage,
        status: current.status,
        color: current.color,
        height: current.height,
        className: current.className,
        style: current.style,
        ariaLabel: current.ariaLabel,
        minimumDisplayMs: current.minimumDisplayMs,
        notice,
        noticeToken: current.noticeToken
      })
    }
  }
})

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
