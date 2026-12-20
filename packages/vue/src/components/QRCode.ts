import { defineComponent, h, computed, getCurrentInstance, PropType } from 'vue'
import {
  classNames,
  coerceClassValue,
  mergeStyleValues,
  mergeTigerLocale,
  getQRCodeLabels,
  resolveQRMatrix,
  qrDarkModulesPath,
  qrcodeContainerClasses,
  qrcodeOverlayClasses,
  qrcodeStatusTextClasses,
  qrcodeRefreshClasses,
  QRCODE_DEFAULT_COLOR,
  QRCODE_DEFAULT_BG,
  qrViewBoxSize,
  qrNeedsContrastWarning,
  devWarn,
  type QRCodeErrorLevel,
  type QRCodeStatus,
  type TigerLocale
} from '@expcat/tigercat-core'
import { styleProp } from '../utils/style-prop'
import { useTigerConfig } from './tiger-config'

export interface VueQRCodeProps {
  value: string
  size?: number
  color?: string
  bgColor?: string
  status?: QRCodeStatus
  errorLevel?: QRCodeErrorLevel
  icon?: string
  className?: string
  locale?: Partial<TigerLocale>
}

export const QRCode = defineComponent({
  name: 'TigerQRCode',
  inheritAttrs: false,
  props: {
    value: { type: String, required: true },
    size: { type: Number, default: 128 },
    color: { type: String, default: QRCODE_DEFAULT_COLOR },
    bgColor: { type: String, default: QRCODE_DEFAULT_BG },
    status: { type: String as PropType<QRCodeStatus>, default: 'active' as QRCodeStatus },
    errorLevel: { type: String as PropType<QRCodeErrorLevel>, default: 'M' },
    icon: { type: String, default: undefined },
    className: { type: String, default: undefined },
    locale: { type: Object as PropType<Partial<TigerLocale>>, default: undefined }
  },
  emits: ['refresh'],
  setup(props, { emit, attrs, slots }) {
    const config = useTigerConfig()
    const mergedLocale = computed(() => mergeTigerLocale(config.value.locale, props.locale))
    const labels = computed(() => getQRCodeLabels(mergedLocale.value))
    const encoded = computed(() => {
      const result = resolveQRMatrix(props.value, props.errorLevel)
      if (!result.ok) return null
      return { moduleCount: result.matrix.length, darkPath: qrDarkModulesPath(result.matrix) }
    })

    return () => {
      const attrsRecord = attrs as Record<string, unknown>
      const result = encoded.value
      const failed = !result
      const viewBox = qrViewBoxSize(result?.moduleCount || 1)
      const scannedText = labels.value.scannedText
      const statusText = failed
        ? labels.value.errorText
        : props.status === 'expired'
          ? labels.value.expiredText
          : props.status === 'loading'
            ? labels.value.loadingText
            : props.status === 'scanned'
              ? scannedText
              : ''
      const callerLabel = attrsRecord['aria-label']
      const ariaLabelledBy = attrsRecord['aria-labelledby']
      const ariaDescribedBy = attrsRecord['aria-describedby']
      const domAttrs = { ...attrsRecord }
      delete domAttrs['aria-label']
      delete domAttrs['aria-labelledby']
      delete domAttrs['aria-describedby']
      const callerName = typeof callerLabel === 'string' ? callerLabel.trim() : ''
      const baseName = callerName || labels.value.ariaLabel
      const imgLabel = statusText ? `${baseName}, ${statusText}` : baseName
      const scheme = config.value.colorScheme === 'dark' ? 'dark' : 'light'

      if (qrNeedsContrastWarning(props.color, props.bgColor, scheme)) {
        devWarn(
          'QRCode.contrast',
          'QRCode: `color` and `bgColor` are under 3:1 contrast; scanners may fail.'
        )
      }

      const svg = h(
        'svg',
        {
          width: props.size,
          height: props.size,
          viewBox: `0 0 ${viewBox} ${viewBox}`,
          xmlns: 'http://www.w3.org/2000/svg',
          'aria-hidden': 'true',
          class: 'block h-full w-full'
        },
        [
          h('rect', { width: viewBox, height: viewBox, fill: props.bgColor }),
          result?.darkPath ? h('path', { d: result.darkPath, fill: props.color }) : null,
          props.icon && !slots.icon
            ? h('path', {
                d: props.icon,
                fill: props.color,
                transform: `translate(${viewBox / 2 - 3} ${viewBox / 2 - 3}) scale(${6 / 24})`
              })
            : null
        ]
      )

      const imageProps: Record<string, unknown> = {
        class: 'absolute inset-0',
        role: 'img',
        'aria-label': imgLabel
      }
      if (typeof ariaLabelledBy === 'string') imageProps['aria-labelledby'] = ariaLabelledBy
      if (typeof ariaDescribedBy === 'string') imageProps['aria-describedby'] = ariaDescribedBy
      const image = h('div', imageProps, [svg])
      const children: Array<ReturnType<typeof h>> = [image]
      const hasRefresh = Boolean(getCurrentInstance()?.vnode.props?.onRefresh)

      if (failed) {
        children.push(
          h('div', { class: qrcodeOverlayClasses, role: 'status' }, [
            h('span', { class: qrcodeStatusTextClasses }, labels.value.errorText)
          ])
        )
      }

      if (!failed && props.status === 'expired') {
        const refreshKids = [
          h('span', { class: qrcodeStatusTextClasses }, labels.value.expiredText)
        ]
        if (hasRefresh) {
          refreshKids.push(
            h(
              'button',
              {
                type: 'button',
                class: qrcodeRefreshClasses,
                onClick: () => emit('refresh')
              },
              labels.value.refreshText
            )
          )
        }
        children.push(h('div', { class: qrcodeOverlayClasses, role: 'status' }, refreshKids))
      }

      if (slots.icon) {
        children.push(
          h(
            'div',
            {
              class: 'pointer-events-none absolute inset-0 flex items-center justify-center',
              'aria-hidden': 'true'
            },
            slots.icon()
          )
        )
      }

      if (!failed && props.status === 'scanned') {
        children.push(
          h('div', { class: qrcodeOverlayClasses, role: 'status' }, [
            h('span', { class: qrcodeStatusTextClasses }, scannedText)
          ])
        )
      }

      if (!failed && props.status === 'loading') {
        children.push(
          h('div', { class: qrcodeOverlayClasses, role: 'status' }, [
            h('span', { class: qrcodeStatusTextClasses }, labels.value.loadingText)
          ])
        )
      }

      return h(
        'div',
        {
          ...domAttrs,
          class: classNames(
            qrcodeContainerClasses,
            props.className,
            coerceClassValue(attrsRecord.class)
          ),
          ...styleProp(
            mergeStyleValues(attrsRecord.style, {
              width: `${props.size}px`,
              height: `${props.size}px`
            })
          )
        },
        children
      )
    }
  }
})

export default QRCode
