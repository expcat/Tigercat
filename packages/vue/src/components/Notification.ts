import {
  clearNotifications,
  enqueueNotification,
  getActiveFeedbackScope,
  type NotificationOptions,
  type NotificationPosition
} from '@expcat/tigercat-core'

export type { VueNotificationContainerProps } from './NotificationContainer'

function open(
  type: 'info' | 'success' | 'warning' | 'error',
  options: NotificationOptions
): () => void {
  return enqueueNotification(getActiveFeedbackScope(), options, type)
}

export const notification = {
  info(options: NotificationOptions): () => void {
    return open('info', options)
  },
  success(options: NotificationOptions): () => void {
    return open('success', options)
  },
  warning(options: NotificationOptions): () => void {
    return open('warning', options)
  },
  error(options: NotificationOptions): () => void {
    return open('error', options)
  },
  clear(position?: NotificationPosition) {
    clearNotifications(getActiveFeedbackScope(), position)
  }
}

export default notification
