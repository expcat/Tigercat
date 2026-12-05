import { computed, defineComponent, h, nextTick, ref, watch, type PropType } from 'vue'
import {
  formatW9Label,
  getNotificationCenterLabels,
  getW9DataLabels,
  mergeTigerLocale,
  type TigerLocale,
  notificationItemsPendingRead,
  resolveButtonClasses,
  resolveLocaleText,
  type NotificationBellProps,
  type NotificationItem
} from '@expcat/tigercat-core'
import { useTigerConfig } from './tiger-config'
import { Badge } from './Badge'
import { Button } from './Button'
import { Icon } from './Icon'
import { NotificationCenter } from './NotificationCenter'
import { Popover } from './Popover'

export type VueNotificationBellProps = InstanceType<typeof NotificationBell>['$props']

export const NotificationBell = defineComponent({
  name: 'TigerNotificationBell',
  props: {
    items: { type: Array as PropType<NotificationItem[]>, default: () => [] },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined },
    open: { type: Boolean, default: undefined },
    defaultOpen: { type: Boolean, default: false },
    loading: { type: Boolean, default: false },
    loadingText: { type: String, default: undefined },
    emptyText: { type: String, default: undefined },
    markAllReadText: { type: String, default: undefined },
    viewAllText: { type: String, default: undefined },
    onItemReadChange: {
      type: Function as PropType<NotificationBellProps['onItemReadChange']>,
      default: undefined
    },
    onMarkAllRead: {
      type: Function as PropType<NotificationBellProps['onMarkAllRead']>,
      default: undefined
    },
    onViewAll: {
      type: Function as PropType<NotificationBellProps['onViewAll']>,
      default: undefined
    }
  },
  emits: [
    'item-read-change',
    'item-click',
    'mark-all-read',
    'view-all',
    'update:open',
    'open-change'
  ],
  setup(props, { emit, slots }) {
    const localOpen = ref(props.defaultOpen)
    const open = computed(() => (props.open !== undefined ? props.open : localOpen.value))
    const rootRef = ref<HTMLElement | null>(null)
    const panelRef = ref<HTMLElement | null>(null)
    const config = useTigerConfig()
    const labels = () => getW9DataLabels(mergeTigerLocale(config.value.locale, props.locale))
    const announced = computed(() =>
      formatW9Label(labels().unreadCount, {
        count: notificationItemsPendingRead(props.items).length
      })
    )

    const setOpen = (next: boolean) => {
      const changed = open.value !== next
      if (props.open === undefined) localOpen.value = next
      if (!changed) return
      emit('update:open', next)
      emit('open-change', next)
    }

    watch(open, (value) => {
      void nextTick(() => {
        if (value) {
          const panel = panelRef.value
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
        rootRef.value?.querySelector<HTMLElement>('[aria-expanded]')?.focus()
      })
    })

    return () => {
      const unread = notificationItemsPendingRead(props.items).length
      const close = () => setOpen(false)
      const mergedLocale = mergeTigerLocale(config.value.locale, props.locale)
      const panelChildren = [
        h(NotificationCenter, {
          items: props.items,
          locale: mergedLocale,
          loading: props.loading,
          loadingText: props.loadingText,
          emptyText: props.emptyText,
          markAllReadText: props.markAllReadText,
          onMarkAllRead: (groupKey: string | number | undefined, items: NotificationItem[]) => {
            emit('mark-all-read', groupKey, items)
          },
          onItemClick: (item: NotificationItem) => {
            close()
            emit('item-click', item)
          },
          onItemReadChange: (item: NotificationItem, nextRead: boolean) => {
            emit('item-read-change', item, nextRead)
          }
        })
      ]
      if (props.onViewAll || slots.footer) {
        panelChildren.push(
          h(
            'div',
            { class: 'mt-2 flex items-center gap-2', 'data-tiger-notification-bell-footer': '' },
            [
              props.onViewAll
                ? h(
                    Button,
                    {
                      variant: 'ghost',
                      size: 'sm',
                      onClick: () => {
                        close()
                        emit('view-all')
                      }
                    },
                    {
                      default: () =>
                        resolveLocaleText(
                          getNotificationCenterLabels(mergedLocale).viewAllText,
                          props.viewAllText
                        )
                    }
                  )
                : null,
              slots.footer?.({ close })
            ]
          )
        )
      }

      return h('div', { ref: rootRef }, [
        h('div', { class: 'sr-only', 'aria-live': 'polite' }, announced.value),
        h(
          Popover,
          {
            open: open.value,
            placement: 'bottom-end',
            width: '20rem',
            title: formatW9Label(labels().unreadCount, { count: unread }),
            ariaLabel: formatW9Label(labels().unreadCount, { count: unread }),
            'onUpdate:open': (value: boolean) => {
              setOpen(value)
            }
          },
          {
            trigger: () =>
              slots.trigger
                ? slots.trigger({ open: open.value, unread })
                : h(
                    'button',
                    {
                      type: 'button',
                      class: resolveButtonClasses({ variant: 'ghost', iconOnly: true }),
                      'data-tiger-notification-bell': '',
                      'aria-label': formatW9Label(labels().unreadCount, { count: unread })
                    },
                    [
                      h(
                        Badge,
                        { content: unread, standalone: false, size: 'sm' },
                        { default: () => h(Icon, { name: 'bell' }) }
                      )
                    ]
                  ),
            content: () =>
              h('div', { ref: panelRef, 'data-tiger-notification-bell-panel': '' }, panelChildren)
          }
        )
      ])
    }
  }
})
