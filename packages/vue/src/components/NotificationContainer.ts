import { computed, defineComponent, h, type PropType } from 'vue'
import {
  classNames,
  coerceClassValue,
  getNotificationCloseAriaLabel,
  getNotificationIconPath,
  getNotificationTypeClasses,
  getToastItemRole,
  notificationActionButtonClasses,
  notificationActionButtonTypeClasses,
  notificationActionsClasses,
  notificationBaseClasses,
  notificationCardClickableClasses,
  notificationCloseButtonClasses,
  notificationCloseIconClasses,
  notificationCloseIconPath,
  notificationContainerBaseClasses,
  notificationContentClasses,
  notificationDescriptionClasses,
  notificationIconClasses,
  notificationPositionClasses,
  notificationTitleClasses,
  shouldHandleToastSurfaceEvent,
  type NotificationInstance,
  type NotificationPosition
} from '@expcat/tigercat-core'
import { createStatusIcon } from '../utils/icon-helpers'
import { createOverlayOutletId, renderVueOverlayOutlet } from '../utils/overlay-outlet'
import { useResolvedTigerLocale } from './tiger-config'
import { isNodeOfAnyRealm } from '../utils/node-realm'

type HArrayChildren = Extract<NonNullable<Parameters<typeof h>[2]>, unknown[]>

export interface VueNotificationContainerProps {
  position?: NotificationPosition
  notifications?: NotificationInstance[]
  className?: string
  /**
   * Portal through the overlay-host chain. Imperative hosts pass `false`.
   * @default true
   */
  portal?: boolean
}

export type NotificationContainerProps = VueNotificationContainerProps

export const NotificationContainer = /* @__PURE__ */ defineComponent({
  name: 'TigerNotificationContainer',
  inheritAttrs: false,
  props: {
    position: {
      type: String as PropType<NotificationPosition>,
      default: 'top-right' as NotificationPosition
    },
    notifications: {
      type: Array as PropType<NotificationInstance[]>,
      default: () => []
    },
    className: {
      type: String,
      default: undefined
    },
    portal: {
      type: Boolean,
      default: true
    }
  },
  emits: ['close', 'pause', 'resume'],
  setup(props, { attrs, emit }) {
    const outletId = createOverlayOutletId('notification')
    const locale = useResolvedTigerLocale()
    const containerClasses = computed(() =>
      classNames(
        notificationContainerBaseClasses,
        notificationPositionClasses[props.position],
        props.className,
        coerceClassValue(attrs.class)
      )
    )

    const renderNotificationItem = (notification: NotificationInstance) => {
      const colorScheme = getNotificationTypeClasses(notification.type)
      const notificationClasses = classNames(
        notificationBaseClasses,
        colorScheme.bg,
        colorScheme.border,
        notification.onCardClick ? notificationCardClickableClasses : null,
        notification.className
      )
      const iconPath = notification.icon || getNotificationIconPath(notification.type)
      const iconClass = classNames(notificationIconClasses, colorScheme.icon)
      const a11yRole = getToastItemRole(notification.type)
      const closeLabel = getNotificationCloseAriaLabel(locale.value, notification.closeAriaLabel)
      const close = () => emit('close', notification.id)

      const contentChildren = [
        h(
          'div',
          { class: classNames(notificationTitleClasses, colorScheme.titleText) },
          notification.title
        )
      ]

      if (typeof notification.description === 'string' && notification.description) {
        contentChildren.push(
          h(
            'div',
            { class: classNames(notificationDescriptionClasses, colorScheme.descriptionText) },
            notification.description
          )
        )
      } else if (notification.descriptionNode != null) {
        contentChildren.push(
          h(
            'div',
            { class: classNames(notificationDescriptionClasses, colorScheme.descriptionText) },
            notification.descriptionNode as never
          )
        )
      }

      if (notification.onClick || notification.actions?.length || notification.actionNode != null) {
        const actionButtons = []
        if (notification.onClick) {
          actionButtons.push(
            h(
              'button',
              {
                type: 'button',
                class: classNames(
                  notificationActionButtonClasses,
                  notificationActionButtonTypeClasses.primary
                ),
                onClick: () => notification.onClick?.()
              },
              notification.actionLabel || locale.value?.common?.viewText || 'View'
            )
          )
        }
        notification.actions?.forEach((action) => {
          actionButtons.push(
            h(
              'button',
              {
                key: action.key ?? action.label,
                class: classNames(
                  notificationActionButtonClasses,
                  notificationActionButtonTypeClasses[action.type ?? 'default']
                ),
                type: 'button',
                disabled: action.disabled,
                onClick: (event: MouseEvent) => {
                  event.stopPropagation()
                  action.onClick?.({
                    id: notification.id,
                    close
                  })
                  if (action.closeOnClick) close()
                }
              },
              action.label
            )
          )
        })
        if (notification.actionNode != null) {
          actionButtons.push(notification.actionNode as never)
        }
        contentChildren.push(h('div', { class: notificationActionsClasses }, actionButtons))
      }

      const children: HArrayChildren = [
        createStatusIcon(iconPath, iconClass, { 'aria-hidden': 'true', focusable: 'false' }),
        h('div', { class: notificationContentClasses }, contentChildren)
      ]

      if (notification.closable) {
        children.push(
          h(
            'button',
            {
              class: notificationCloseButtonClasses,
              onClick: (event: MouseEvent) => {
                event.stopPropagation()
                close()
              },
              'aria-label': closeLabel,
              type: 'button'
            },
            createStatusIcon(notificationCloseIconPath, notificationCloseIconClasses, {
              'aria-hidden': 'true',
              focusable: 'false'
            })
          )
        )
      }

      return h(
        'div',
        {
          key: notification.id,
          class: notificationClasses,
          role: a11yRole,
          onClick: (event: MouseEvent) => {
            if (!notification.onCardClick || !shouldHandleToastSurfaceEvent(event)) return
            notification.onCardClick({ id: notification.id, close })
          },
          onPointerenter: () => emit('pause', notification.id),
          onPointerleave: () => emit('resume', notification.id),
          onFocusin: (event: FocusEvent) => {
            const next = event.relatedTarget
            if (
              isNodeOfAnyRealm(next) &&
              event.currentTarget instanceof Node &&
              event.currentTarget.contains(next)
            ) {
              return
            }
            emit('pause', notification.id)
          },
          onFocusout: (event: FocusEvent) => {
            const next = event.relatedTarget
            if (
              isNodeOfAnyRealm(next) &&
              event.currentTarget instanceof Node &&
              event.currentTarget.contains(next)
            ) {
              return
            }
            emit('resume', notification.id)
          },
          'data-tiger-notification': '',
          'data-tiger-notification-type': notification.type,
          'data-tiger-notification-id': String(notification.id)
        },
        children
      )
    }

    return () => {
      const node = h(
        'div',
        {
          ...attrs,
          class: containerClasses.value,
          'data-tiger-toast': '',
          'data-tiger-notification-container': '',
          'data-tiger-notification-position': props.position
        },
        props.notifications.map(renderNotificationItem)
      )
      return props.portal ? renderVueOverlayOutlet(outletId, node) : node
    }
  }
})

export default NotificationContainer
