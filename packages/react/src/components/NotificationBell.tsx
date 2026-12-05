import { useEffect, useRef } from 'react'
import {
  formatW9Label,
  getNotificationCenterLabels,
  getW9DataLabels,
  mergeTigerLocale,
  notificationItemsPendingRead,
  resolveButtonClasses,
  resolveLocaleText,
  type NotificationItem,
  type NotificationBellProps as CoreNotificationBellProps
} from '@expcat/tigercat-core'
import { useControlledState } from '../hooks/useControlledState'
import { useTigerConfig } from './tiger-config'
import { Badge } from './Badge'
import { Button } from './Button'
import { Icon } from './Icon'
import { NotificationCenter } from './NotificationCenter'
import { Popover } from './Popover'

export interface NotificationBellProps
  extends
    Omit<CoreNotificationBellProps, 'trigger' | 'footer'>,
    React.HTMLAttributes<HTMLDivElement> {
  trigger?: React.ReactNode | ((state: { open: boolean; unread: number }) => React.ReactNode)
  footer?: React.ReactNode | ((state: { close: () => void }) => React.ReactNode)
}

export function NotificationBell({
  items = [],
  locale,
  open: openProp,
  defaultOpen = false,
  loading = false,
  loadingText,
  emptyText,
  markAllReadText,
  viewAllText,
  trigger,
  footer,
  onOpenChange,
  onItemClick,
  onItemReadChange,
  onMarkAllRead,
  onViewAll,
  ...rest
}: NotificationBellProps) {
  const [open, setOpen] = useControlledState({
    value: openProp,
    defaultValue: defaultOpen,
    onChange: onOpenChange
  })
  const rootRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const wasOpen = useRef(open)
  const config = useTigerConfig()
  const mergedLocale = mergeTigerLocale(config.locale, locale)
  const labels = getW9DataLabels(mergedLocale)
  const unread = notificationItemsPendingRead(items).length
  const announced = formatW9Label(labels.unreadCount, { count: unread })

  useEffect(() => {
    const previousOpen = wasOpen.current
    wasOpen.current = open
    if (previousOpen === open) return
    if (open) {
      const panel = panelRef.current
      const candidates = panel
        ? [...panel.querySelectorAll<HTMLElement>('button, [href], input, [tabindex]')]
        : []
      const focusable = candidates.find((element) => {
        if (element.hasAttribute('disabled')) return false
        if (element.getAttribute('aria-disabled') === 'true') return false
        return element.tabIndex >= 0
      })
      focusable?.focus()
      return
    }
    const active = document.activeElement
    if (active && active !== document.body) return
    // Popover injects aria-expanded into both default and custom triggers.
    rootRef.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus()
  }, [open])

  const close = () => setOpen(false)
  const defaultTrigger = (
    <button
      type="button"
      className={resolveButtonClasses({ variant: 'ghost', iconOnly: true })}
      data-tiger-notification-bell=""
      aria-label={formatW9Label(labels.unreadCount, { count: unread })}>
      <Badge content={unread} standalone={false} size="sm">
        <Icon name="bell" />
      </Badge>
    </button>
  )
  const resolvedTrigger =
    trigger === undefined
      ? defaultTrigger
      : typeof trigger === 'function'
        ? trigger({ open, unread })
        : trigger
  const footerContent = typeof footer === 'function' ? footer({ close }) : footer

  return (
    <div {...rest} ref={rootRef}>
      <div className="sr-only" aria-live="polite">
        {announced}
      </div>
      <Popover
        open={open}
        placement="bottom-end"
        width="20rem"
        title={formatW9Label(labels.unreadCount, { count: unread })}
        ariaLabel={formatW9Label(labels.unreadCount, { count: unread })}
        onOpenChange={setOpen}
        content={
          <div ref={panelRef} data-tiger-notification-bell-panel="">
            <NotificationCenter
              locale={mergedLocale}
              items={items}
              loading={loading}
              loadingText={loadingText}
              emptyText={emptyText}
              markAllReadText={markAllReadText}
              onMarkAllRead={onMarkAllRead}
              onItemClick={(item: NotificationItem) => {
                close()
                onItemClick?.(item)
              }}
              onItemReadChange={onItemReadChange}
            />
            {onViewAll || footer != null ? (
              <div className="mt-2 flex items-center gap-2" data-tiger-notification-bell-footer="">
                {onViewAll ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      close()
                      onViewAll()
                    }}>
                    {resolveLocaleText(
                      getNotificationCenterLabels(mergedLocale).viewAllText,
                      viewAllText
                    )}
                  </Button>
                ) : null}
                {footerContent}
              </div>
            ) : null}
          </div>
        }>
        {resolvedTrigger}
      </Popover>
    </div>
  )
}
