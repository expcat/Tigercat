import { describe, it, expect } from 'vitest'
import { getDatePickerLabels, getDatePickerLocaleCode } from '@expcat/tigercat-core'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { frFR } from '@expcat/tigercat-core/locales/fr-FR'
import { deDE } from '@expcat/tigercat-core/locales/de-DE'
import { ptBR } from '@expcat/tigercat-core/locales/pt-BR'
import { idID } from '@expcat/tigercat-core/locales/id-ID'
import { viVN } from '@expcat/tigercat-core/locales/vi-VN'

describe('datepicker-i18n', () => {
  it('returns complete English labels without a locale', () => {
    expect(getDatePickerLabels()).toEqual(enUS.datePicker?.labels)
  })

  it('keeps locale labels when an override is undefined', () => {
    expect(getDatePickerLabels(zhCN, { today: undefined }).today).toBe('今天')
  })

  it('reads labels from the official locale object, not a language id string', () => {
    expect(getDatePickerLocaleCode(zhCN)).toBe('zh-CN')
    expect(getDatePickerLabels(zhCN).placeholder).toBe('请选择日期')
    expect(getDatePickerLabels(zhTW).placeholder).toBe('請選擇日期')
    expect(getDatePickerLabels(zhCN.datePicker).today).toBe('今天')
  })

  it('prefers TigerLocale.locale over the nested datePicker.locale id', () => {
    expect(getDatePickerLocaleCode(zhCN)).toBe('zh-CN')
    expect(getDatePickerLocaleCode({ locale: 'zh-TW', datePicker: { locale: 'en-US' } })).toBe(
      'zh-TW'
    )
  })

  it('allows OK as a proper name in listed locales', () => {
    expect(getDatePickerLabels(jaJP).ok).toBe('OK')
    expect(getDatePickerLabels(frFR).ok).toBe('OK')
    expect(getDatePickerLabels(deDE).ok).toBe('OK')
    expect(getDatePickerLabels(ptBR).ok).toBe('OK')
    expect(getDatePickerLabels(idID).ok).toBe('OK')
    expect(getDatePickerLabels(viVN).ok).toBe('OK')
  })
})
