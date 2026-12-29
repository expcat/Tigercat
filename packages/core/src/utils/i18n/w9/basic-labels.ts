import type { TigerLocale } from '../../../types/locale'
import {
  getAvatarGroupLabels,
  getCodeLabels,
  getImageCompareLabels,
  getImageEditorLabels,
  getImageLabels,
  getImageViewerLabels,
  getQRCodeLabels
} from '../../locale-utils'

export type BasicLabelGroup =
  'imagePreview' | 'avatarGroup' | 'qrcode' | 'code' | 'imageCropper' | 'imageCompare' | 'gallery'

type LabelReader = (locale?: Partial<TigerLocale>) => Record<string, string>

/** Labels that do not vary by language. Returned before any section is read. */
const FIXED_LABELS: Partial<Record<BasicLabelGroup, Record<string, string>>> = {
  imageCropper: { square: '1:1', fourThree: '4:3', sixteenNine: '16:9' },
  gallery: { count: '{current} / {total}' }
}

/**
 * One reader per group. A reader resolves only the section its group uses,
 * so reading one label never merges the other sections.
 */
const GROUP_LABELS: Record<BasicLabelGroup, LabelReader> = {
  imagePreview: (locale) => {
    const viewer = getImageViewerLabels(locale)
    return {
      flipHorizontal: viewer.flipHorizontalAriaLabel,
      download: viewer.downloadAriaLabel,
      resetScale: viewer.originalSizeAriaLabel
    }
  },
  avatarGroup: (locale) => ({ overflowList: getAvatarGroupLabels(locale).overflowListAriaLabel }),
  qrcode: (locale) => ({ scanned: getQRCodeLabels(locale).scannedText }),
  code: (locale) => {
    const code = getCodeLabels(locale)
    return { wrap: code.wrapLabel, nowrap: code.nowrapLabel, language: code.languageLabel }
  },
  imageCropper: (locale) => {
    const editor = getImageEditorLabels(locale)
    return {
      aspect: editor.cropAspectAriaLabel,
      free: editor.cropFreeText,
      rotate: editor.cropRotateText,
      flip: editor.cropFlipText,
      circle: editor.cropCircleText
    }
  },
  imageCompare: (locale) => {
    const compare = getImageCompareLabels(locale)
    return { before: compare.beforeAlt, after: compare.afterAlt }
  },
  gallery: (locale) => {
    const image = getImageLabels(locale)
    return { list: image.galleryListAriaLabel, open: image.galleryOpenAriaLabel }
  }
}

/** Reads standard locale sections. Pass the merged locale object, not a language id. */
export function basicLabel(
  locale: Partial<TigerLocale> | undefined,
  group: BasicLabelGroup,
  key: string
): string {
  const fixed = FIXED_LABELS[group]?.[key]
  if (fixed !== undefined) return fixed
  return GROUP_LABELS[group](locale)[key] ?? key
}
