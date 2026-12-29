import { computed, defineComponent, getCurrentInstance, h, PropType, useId } from 'vue'
import { icon20ViewBox } from '@expcat/tigercat-core/icons/picker'
import {
  coerceClassValue,
  classNames,
  getPageHeaderBackButtonClasses,
  getPageHeaderRootClasses,
  hasPageHeaderHeadingContent,
  hasPageHeaderNode,
  resolvePageHeaderHeadingTag,
  mergeTigerLocale,
  getPageHeaderLabels,
  mergeStyleValues,
  resolveLinkHref,
  pageHeaderActionsClasses,
  pageHeaderBackIconClasses,
  pageHeaderBackWrapClasses,
  pageHeaderContentClasses,
  pageHeaderHeadingRowClasses,
  pageHeaderMainClasses,
  pageHeaderStartClasses,
  pageHeaderSubtitleClasses,
  pageHeaderTitleClasses,
  pageHeaderTitleRowClasses,
  resolvePageHeaderBackAriaLabel,
  resolvePageHeaderBackVisibility,
  type TigerLocale,
  type TigerLocalePageHeader
} from '@expcat/tigercat-core'
import { chevronLeftSolidIcon20PathD } from '@expcat/tigercat-core/icons/picker'
import { styleProp } from '../utils/style-prop'
import { Button } from './Button'
import { Link } from './Link'
import { isMouseEventOfAnyRealm } from '../utils/event-realm'
import { useTigerConfig } from './tiger-config'

export interface VuePageHeaderProps {
  showBack?: boolean
  backHref?: string
  backAriaLabel?: string
  title?: string | number
  subTitle?: string | number
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6
  className?: string
  style?: Record<string, unknown>
}

export type PageHeaderProps = VuePageHeaderProps

function hasSlotContent(nodes: unknown): boolean {
  return Array.isArray(nodes) && nodes.length > 0
}

function createBackIcon() {
  return h(
    'svg',
    {
      class: pageHeaderBackIconClasses,
      xmlns: 'http://www.w3.org/2000/svg',
      viewBox: icon20ViewBox,
      fill: 'currentColor',
      'aria-hidden': 'true',
      focusable: 'false'
    },
    [
      h('path', {
        'fill-rule': 'evenodd',
        d: chevronLeftSolidIcon20PathD,
        'clip-rule': 'evenodd'
      })
    ]
  )
}

export const PageHeader = defineComponent({
  name: 'TigerPageHeader',
  inheritAttrs: false,
  props: {
    /**
     * Whether to show the back control.
     * When omitted, the control is shown if `@back`, `backHref`, or a `#back`
     * slot is provided. Set `false` to force-hide.
     */
    showBack: {
      type: Boolean as PropType<boolean | undefined>,
      default: undefined
    },
    /**
     * Navigation URL for the default back control. Renders a Link instead of
     * a Button when set and no `#back` slot is provided.
     */
    backHref: {
      type: String,
      default: undefined
    },
    /**
     * Accessible name for the default back control
     * @default 'Back'
     */
    backAriaLabel: {
      type: String,
      default: undefined
    },
    /**
     * Page title
     */
    title: {
      type: [String, Number],
      default: undefined
    },
    /**
     * Secondary text shown beside the title
     */
    subTitle: {
      type: [String, Number],
      default: undefined
    },
    headingLevel: {
      type: Number as PropType<1 | 2 | 3 | 4 | 5 | 6>,
      default: 1
    },
    locale: {
      type: Object as PropType<Partial<TigerLocale>>,
      default: undefined
    },
    labels: {
      type: Object as PropType<Partial<TigerLocalePageHeader>>,
      default: undefined
    },
    /**
     * Additional CSS classes
     */
    className: {
      type: String,
      default: undefined
    },
    /**
     * Inline styles
     */
    style: {
      type: Object as PropType<Record<string, unknown>>,
      default: undefined
    }
  },
  emits: {
    /**
     * Emitted when the default back control is activated
     */
    back: (event: MouseEvent) => isMouseEventOfAnyRealm(event)
  },
  setup(props, { slots, emit, attrs }) {
    const instance = getCurrentInstance()
    const config = useTigerConfig()
    const titleId = `tiger-page-header-title-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const headerLabels = computed(() => getPageHeaderLabels(mergedLocale.value, props.labels))

    const handleBack = (event: MouseEvent) => {
      emit('back', event)
    }

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const vnodeProps = instance?.vnode.props as Record<string, unknown> | undefined
      const breadcrumb = slots.breadcrumb?.()
      const tabs = slots.tabs?.()
      const footer = slots.footer?.()
      const titleSlot = slots.title?.()
      const subTitleSlot = slots.subTitle?.()
      const actions = slots.actions?.()
      const backOverride = slots.back?.()
      const body = slots.default?.()

      const hasBreadcrumb = hasSlotContent(breadcrumb)
      const hasTitleSlot = hasSlotContent(titleSlot)
      const hasSubTitleSlot = hasSlotContent(subTitleSlot)
      const hasActions = hasSlotContent(actions)
      const hasBackOverride = hasPageHeaderNode(backOverride) && hasSlotContent(backOverride)
      const hasBody = hasSlotContent(body)
      const titleContent = hasTitleSlot ? titleSlot : props.title
      const subTitleContent = hasSubTitleSlot ? subTitleSlot : props.subTitle
      const hasTitle = hasTitleSlot || (props.title != null && props.title !== '')
      const hasSubtitle = hasSubTitleSlot || (props.subTitle != null && props.subTitle !== '')

      const showBack = resolvePageHeaderBackVisibility({
        showBack: props.showBack,
        hasHandler: typeof vnodeProps?.onBack === 'function',
        hasBackHref: Boolean(props.backHref),
        hasBackOverride
      })

      const showHeading = hasPageHeaderHeadingContent({
        showBack,
        hasBreadcrumb,
        hasTitle,
        hasSubtitle,
        hasActions
      })

      const backAriaLabel = resolvePageHeaderBackAriaLabel(
        props.backAriaLabel,
        headerLabels.value.backAriaLabel
      )
      const TitleTag = resolvePageHeaderHeadingTag(props.headingLevel)
      const backControl = showBack
        ? h('div', { class: pageHeaderBackWrapClasses, 'data-page-header-back': '' }, [
            hasBackOverride
              ? backOverride
              : resolveLinkHref(props.backHref)
                ? h(
                    Link,
                    {
                      href: resolveLinkHref(props.backHref),
                      underline: false,
                      variant: 'default' as const,
                      class: getPageHeaderBackButtonClasses(),
                      'aria-label': backAriaLabel,
                      onClick: handleBack
                    },
                    { default: () => [createBackIcon()] }
                  )
                : h(
                    Button,
                    {
                      variant: 'ghost' as const,
                      size: 'sm' as const,
                      className: getPageHeaderBackButtonClasses(),
                      'aria-label': backAriaLabel,
                      onClick: handleBack
                    },
                    { default: () => [createBackIcon()] }
                  )
          ])
        : null

      const mainColumn =
        hasBreadcrumb || hasTitle || hasSubtitle
          ? h('div', { class: pageHeaderMainClasses }, [
              hasBreadcrumb ? breadcrumb : null,
              hasTitle || hasSubtitle
                ? h('div', { class: pageHeaderTitleRowClasses }, [
                    hasTitle
                      ? h(
                          TitleTag,
                          {
                            id: titleId,
                            class: pageHeaderTitleClasses,
                            'data-page-header-title': ''
                          },
                          titleContent
                        )
                      : null,
                    hasSubtitle
                      ? h(
                          'div',
                          { class: pageHeaderSubtitleClasses, 'data-page-header-subtitle': '' },
                          subTitleContent
                        )
                      : null
                  ])
                : null
            ])
          : null

      const heading = showHeading
        ? h('div', { class: pageHeaderHeadingRowClasses, 'data-page-header-heading': '' }, [
            h('div', { class: pageHeaderStartClasses }, [backControl, mainColumn]),
            hasActions
              ? h(
                  'div',
                  { class: pageHeaderActionsClasses, 'data-page-header-actions': '' },
                  actions
                )
              : null
          ])
        : null

      return h(
        'header',
        {
          ...attrs,
          class: classNames(
            getPageHeaderRootClasses(props.className),
            coerceClassValue(attrsRecord.class)
          ),
          ...styleProp(mergeStyleValues(attrsRecord.style, props.style)),
          'data-page-header': '',
          ...(hasTitle ? { 'aria-labelledby': titleId } : {})
        },
        [
          heading,
          hasPageHeaderNode(tabs) ? h('div', { 'data-page-header-tabs': '' }, tabs) : null,
          hasBody ? h('div', { class: pageHeaderContentClasses }, body) : null,
          hasPageHeaderNode(footer) ? h('div', { 'data-page-header-footer': '' }, footer) : null
        ]
      )
    }
  }
})

export default PageHeader
