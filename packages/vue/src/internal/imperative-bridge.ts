/**
 * Package-private bridge between the rewritten root barrel and Root proxies.
 *
 * The root barrel forwards lazily while subpaths are the Root proxies themselves.
 * Sharing registration here lets root commands reach an already-evaluated proxy
 * synchronously, and otherwise replay in call order when the proxy registers.
 */

export interface ImperativeBridge<TApi> {
  register(api: TApi): void
  run(command: (api: TApi) => void, load: () => Promise<unknown>): void
}

function createImperativeBridge<TApi>(): ImperativeBridge<TApi> {
  let proxy: TApi | null = null
  let pending: Array<(api: TApi) => void> = []
  let loading: Promise<unknown> | null = null
  let attempt: Promise<unknown> | undefined

  return {
    register(api: TApi): void {
      if (proxy) return
      proxy = api
      for (const command of pending) {
        command(api)
      }
    },
    run(command: (api: TApi) => void, load: () => Promise<unknown>): void {
      if (proxy) {
        command(proxy)
        return
      }
      pending.push(command)
      if (!loading)
        // Rethrowing after resetting keeps one unhandled rejection per failed load,
        // while the identity check prevents an older attempt from clearing a newer load.
        loading = attempt = load().catch((error: unknown) => {
          if (loading === attempt) {
            pending = []
            loading = null
          }
          throw error
        })
    }
  }
}

export const messageBridge: ImperativeBridge<typeof import('../components/MessageRoot').Message> =
  createImperativeBridge()

export const notificationBridge: ImperativeBridge<
  typeof import('../components/NotificationRoot').notification
> = createImperativeBridge()

export const loadingBarBridge: ImperativeBridge<
  typeof import('../components/LoadingBarRoot').LoadingBar
> = createImperativeBridge()
