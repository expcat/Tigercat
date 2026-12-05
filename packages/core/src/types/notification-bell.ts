import type { TigerLocale } from './locale'
import type { NotificationItem } from './notification-center'

type NotificationBellReadHandler = (item: NotificationItem, read: boolean) => void

export interface NotificationBellProps {
  /** Inbox rows. The bell does not read the toast queue. */
  items?: NotificationItem[]
  /** Locale object for unread copy. */
  locale?: Partial<TigerLocale>
  /** Controlled popover open state. */
  open?: boolean
  /** Initial uncontrolled open state. */
  defaultOpen?: boolean
  /** Loading state forwarded to NotificationCenter. */
  loading?: boolean
  /** Loading copy forwarded to NotificationCenter. */
  loadingText?: string
  /** Empty-state copy forwarded to NotificationCenter. */
  emptyText?: string
  /** Mark-all-read action copy forwarded to NotificationCenter. */
  markAllReadText?: string
  /** Text for the optional view-all button. Defaults to notificationCenter.viewAllText. */
  viewAllText?: string
  /** Custom trigger node or render function. Vue exposes the equivalent trigger slot. */
  trigger?: unknown | ((state: { open: boolean; unread: number }) => unknown)
  /** Custom footer node or render function. Vue exposes the equivalent footer slot. */
  footer?: unknown | ((state: { close: () => void }) => unknown)
  /** Open state change callback. Vue emits update:open and open-change. */
  onOpenChange?: (open: boolean) => void
  /** Close the panel, then notify the selected row. Vue emits item-click. */
  onItemClick?: (item: NotificationItem) => void
  /** Fired when a row is marked read or unread. */
  onItemReadChange?: NotificationBellReadHandler
  /** Forwarded from NotificationCenter. Vue also emits mark-all-read. */
  onMarkAllRead?: (groupKey: string | number | undefined, items: NotificationItem[]) => void
  /** Close the panel, then notify the view-all action. Vue also emits view-all. */
  onViewAll?: () => void
}
