import React, { useInsertionEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import {
  activateFeedbackScope,
  createFeedbackScope,
  destroyAllConfirmModals,
  dismissConfirmModal,
  isBrowser,
  settleConfirmModalOk,
  type DismissActionEvent,
  type FeedbackScope,
  type ImperativeModalRecord,
  type MessagePosition,
  type NotificationPosition
} from '@expcat/tigercat-core'
import { MessageContainer } from './MessageContainer'
import { Modal } from './Modal'
import { NotificationContainer } from './NotificationContainer'

const MESSAGE_POSITIONS: MessagePosition[] = [
  'top',
  'top-left',
  'top-right',
  'bottom',
  'bottom-left',
  'bottom-right'
]

const NOTIFICATION_POSITIONS: NotificationPosition[] = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right'
]

interface AcceptedOkState {
  microtaskStarted: boolean
  hostDestroyAfterOk: boolean
  outerRoot?: HTMLElement | null
}

const acceptedOkStates = new WeakMap<ImperativeModalRecord, AcceptedOkState>()

function isThenable(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as { then?: unknown }).then === 'function'
  )
}

function findOuterConfigRoot(host: HTMLElement | null): HTMLElement | null {
  let node = host?.parentElement ?? null
  // Skip the root of this host's own provider; find an enclosing provider.
  while (node && !node.hasAttribute('data-tiger-config-root')) node = node.parentElement
  node = node?.parentElement ?? null
  while (node) {
    if (node.hasAttribute('data-tiger-config-root')) return node
    node = node.parentElement
  }
  return null
}

export const FeedbackDepthContext = React.createContext(0)

/** Renders the active ConfigProvider's message and notification queues. */
export function FeedbackHost() {
  const depth = React.useContext(FeedbackDepthContext)
  const scopeRef = useRef<FeedbackScope | null>(null)
  if (scopeRef.current === null) scopeRef.current = createFeedbackScope(depth)
  const scope = scopeRef.current
  const deactivateRef = useRef<(() => void) | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)

  useInsertionEffect(() => {
    if (!isBrowser()) return
    return activateFeedbackScope(document, scope)
  }, [scope])

  useLayoutEffect(() => {
    if (!isBrowser()) return
    scope.depth = depth
    const deactivate = activateFeedbackScope(document, scope)
    deactivateRef.current = deactivate
    const hostNode = hostRef.current
    return () => {
      deactivateRef.current = null
      // A cleanup running before the first post-onOk microtask means the host
      // unmounted synchronously after onOk returned (e.g. flushSync), whereas
      // onOk-triggered updates clean up inside the queued render microtask.
      let outerRoot: HTMLElement | null = null
      for (const modal of scope.modals.getSnapshot()) {
        const accepted = acceptedOkStates.get(modal)
        if (accepted && !accepted.microtaskStarted && !modal.settled) {
          outerRoot ??= findOuterConfigRoot(hostNode)
          accepted.outerRoot = outerRoot
          accepted.hostDestroyAfterOk = true
        }
      }
      // Strict Mode replay and depth changes re-run layout setup before this
      // microtask; Offscreen hides and real unmounts leave it inactive.
      queueMicrotask(() => {
        if (!deactivateRef.current) {
          deactivate()
          // Settle synchronous OKs already accepted before this inner host
          // unmounted, matching Vue's close-before-unmount result.
          for (const modal of scope.modals.getSnapshot()) {
            const accepted = acceptedOkStates.get(modal)
            if (!modal.settled && accepted?.hostDestroyAfterOk && accepted.outerRoot?.isConnected) {
              settleConfirmModalOk(modal, modal.okResult)
              scope.modals.remove(modal.id)
            }
          }
          destroyAllConfirmModals(scope)
          scope.messages.clear()
          scope.notifications.clear()
          return
        }
        // Re-activated (Strict Mode replay or depth change): keep the modals
        // pending and drop the tentative destroy-settlement marks.
        for (const modal of scope.modals.getSnapshot()) {
          const accepted = acceptedOkStates.get(modal)
          if (accepted) accepted.hostDestroyAfterOk = false
        }
      })
    }
  }, [scope, depth])

  const messages = useSyncExternalStore(
    scope.messages.subscribe,
    scope.messages.getSnapshot,
    scope.messages.getServerSnapshot
  )
  const notifications = useSyncExternalStore(
    scope.notifications.subscribe,
    scope.notifications.getSnapshot,
    scope.notifications.getServerSnapshot
  )
  const modals = useSyncExternalStore(
    scope.modals.subscribe,
    scope.modals.getSnapshot,
    scope.modals.getServerSnapshot
  )

  return (
    <div ref={hostRef} className="contents" data-tiger-toast="" data-tiger-feedback-host="">
      {MESSAGE_POSITIONS.map((position) => {
        const positioned = messages.filter((message) => message.position === position)
        if (positioned.length === 0) return null
        return (
          <MessageContainer
            key={position}
            position={position}
            messages={[...positioned]}
            portal={false}
            onClose={(id) => scope.messages.remove(id)}
            onPause={(id) => scope.messages.pause(id)}
            onResume={(id) => scope.messages.resume(id)}
          />
        )
      })}
      {NOTIFICATION_POSITIONS.map((position) => {
        const positioned = notifications.filter((item) => item.position === position)
        if (positioned.length === 0) return null
        return (
          <NotificationContainer
            key={position}
            position={position}
            notifications={[...positioned]}
            portal={false}
            onClose={(id) => scope.notifications.remove(id)}
            onPause={(id) => scope.notifications.pause(id)}
            onResume={(id) => scope.notifications.resume(id)}
          />
        )
      })}
      {modals.map((modal) => (
        <ImperativeModal key={modal.id} modal={modal} scope={scope} />
      ))}
    </div>
  )
}

function ImperativeModal({ modal, scope }: { modal: ImperativeModalRecord; scope: FeedbackScope }) {
  return (
    <Modal
      open
      title={modal.title}
      showDefaultFooter
      showCancel={modal.showCancel}
      okText={modal.okText}
      cancelText={modal.cancelText}
      data-tiger-confirm-kind={modal.kind}
      onOk={(event): void | Promise<void> => {
        const dismissEvent = event as DismissActionEvent
        const accepted: AcceptedOkState = { microtaskStarted: false, hostDestroyAfterOk: false }
        acceptedOkStates.delete(modal)
        queueMicrotask(() => {
          accepted.microtaskStarted = true
        })
        modal.okResult = modal.onOk?.(dismissEvent)
        if (
          !dismissEvent.defaultPrevented &&
          modal.okResult !== false &&
          !isThenable(modal.okResult)
        ) {
          acceptedOkStates.set(modal, accepted)
        } else {
          acceptedOkStates.delete(modal)
        }
        return modal.okResult as void | Promise<void>
      }}
      onCancel={() => {
        modal.cancelled = true
      }}
      onClose={() => {
        if (modal.cancelled) dismissConfirmModal(modal)
        else settleConfirmModalOk(modal, modal.okResult)
        scope.modals.remove(modal.id)
      }}>
      {modal.content}
    </Modal>
  )
}
