import { describe, expect, it } from 'vitest'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { koKR } from '@expcat/tigercat-core/locales/ko-KR'
import { thTH } from '@expcat/tigercat-core/locales/th-TH'
import { viVN } from '@expcat/tigercat-core/locales/vi-VN'
import { idID } from '@expcat/tigercat-core/locales/id-ID'
import { esES } from '@expcat/tigercat-core/locales/es-ES'
import { frFR } from '@expcat/tigercat-core/locales/fr-FR'
import { deDE } from '@expcat/tigercat-core/locales/de-DE'
import { ptBR } from '@expcat/tigercat-core/locales/pt-BR'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import {
  defineLocale,
  defineText,
  formatColorPickerSelectPreset,
  getCodeLabels,
  getDatePickerLabels,
  getDatePickerLocaleCode,
  getSelectLabels,
  getAvatarGroupLabels,
  getColorPickerLabels,
  getCronEditorLabels,
  getDataExportLabels,
  getEmptyDescription,
  getWorkflowDesignerLabels,
  getWorkflowTimelineLabels,
  getTimePickerLabels,
  getUploadLabels,
  interpolateUploadLabel,
  getLocaleDirection,
  isRtlLocale,
  mergeTigerLocale,
  resolveTigerLocale,
  TIGER_LOCALE_KEYS
} from '@expcat/tigercat-core'
import { workflowDesignerIssueMessage } from '@expcat/tigercat-core/workflow-designer'
import { getTimePickerOptionAriaLabel } from '../../packages/core/src/utils/timepicker-utils'

const locales = { enUS, zhCN, zhTW, jaJP, koKR, thTH, viVN, idID, esES, frFR, deDE, ptBR, arSA }

const SAME_AS_ENGLISH_ALLOWLIST = new Set([
  'ja-JP:common.okText',
  'ja-JP:modal.okText',
  'ja-JP:timePicker.ok',
  'fr-FR:common.okText',
  'fr-FR:modal.okText',
  'fr-FR:timePicker.ok',
  'de-DE:common.okText',
  'de-DE:modal.okText',
  'de-DE:timePicker.ok',
  'pt-BR:common.okText',
  'pt-BR:modal.okText',
  'pt-BR:timePicker.ok',
  'id-ID:common.okText',
  'id-ID:modal.okText',
  'id-ID:timePicker.ok',
  'fr-FR:image.previewFallbackAlt',
  'ko-KR:descriptions.colon',
  'th-TH:descriptions.colon',
  'vi-VN:descriptions.colon',
  'id-ID:descriptions.colon',
  'es-ES:descriptions.colon',
  'fr-FR:descriptions.colon',
  'de-DE:descriptions.colon',
  'pt-BR:descriptions.colon',
  'ar-SA:descriptions.colon',
  'fr-FR:colorPicker.saturation',
  'fr-FR:transfer.pageText',
  'fr-FR:colorPicker.accentGroup',
  ...[
    'zh-CN',
    'zh-TW',
    'ja-JP',
    'ko-KR',
    'th-TH',
    'vi-VN',
    'id-ID',
    'es-ES',
    'fr-FR',
    'de-DE',
    'pt-BR',
    'ar-SA'
  ].flatMap((locale) => [
    `${locale}:colorPicker.formatHex`,
    `${locale}:colorPicker.formatRgb`,
    `${locale}:colorPicker.formatHsl`,
    `${locale}:table.groupHeaderText`,
    `${locale}:workflowTimeline.confirmApproveDescription`,
    `${locale}:workflowDesigner.branchExpressionPlaceholder`
  ])
])

const DATEPICKER_OK_ALLOWLIST = new Set(['ja-JP', 'fr-FR', 'de-DE', 'pt-BR', 'id-ID', 'vi-VN'])

const REQUIRED_LOCALE_PATHS = [
  'pagination.totalText',
  'table.searchButtonText',
  'select.doneText',
  'select.placeholder',
  'select.emptyText',
  'select.searchPlaceholder',
  'select.clearAriaLabel',
  'select.createOptionLabel',
  'select.moreCountText',
  'select.loadingText',
  'cascader.levelLabel',
  'cascader.backText',
  'cascader.expandAriaLabel',
  'cascader.collapseAriaLabel',
  'treeSelect.levelLabel',
  'treeSelect.backText',
  'treeSelect.expandAriaLabel',
  'treeSelect.collapseAriaLabel',
  'colorPicker.trigger',
  'colorPicker.panelTitle',
  'colorPicker.clear',
  'common.noMoreText',
  'qrcode.ariaLabel',
  'qrcode.expiredText',
  'qrcode.refreshText',
  'qrcode.loadingText',
  'timeline.pendingText'
] as const

const DATEPICKER_LABEL_KEYS = [
  'calendar',
  'clearDate',
  'day',
  'end',
  'invalidDateText',
  'missingEndText',
  'missingStartText',
  'month',
  'nextMonth',
  'ok',
  'placeholder',
  'previousMonth',
  'rangePlaceholder',
  'start',
  'today',
  'toggleCalendar',
  'unavailableDateText',
  'year'
]

function getPath(value: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((acc, key) => {
    if (!acc || typeof acc !== 'object') return undefined
    return (acc as Record<string, unknown>)[key]
  }, value)
}

function leafEntries(value: unknown, prefix = ''): Array<{ path: string; value: string }> {
  if (typeof value === 'string') {
    return [{ path: prefix, value }]
  }
  if (!value || typeof value !== 'object') return []
  return Object.entries(value as Record<string, unknown>).flatMap(([key, next]) =>
    leafEntries(next, prefix ? `${prefix}.${key}` : key)
  )
}

describe('i18n locale presets', () => {
  it('resolves auxiliary copy and duplicate-key validation through locale sections', () => {
    for (const locale of [zhCN, zhTW, frFR]) {
      expect(getSelectLabels(locale).selectAllText).toBe(locale.select?.selectAllText)
      expect(getSelectLabels(locale).selectAllText).not.toBe(getSelectLabels().selectAllText)
      expect(getAvatarGroupLabels(locale).overflowListAriaLabel).not.toBe(
        getAvatarGroupLabels().overflowListAriaLabel
      )
      const duplicateKey = workflowDesignerIssueMessage(
        { code: 'duplicate_key', path: [], blocking: true },
        getWorkflowDesignerLabels(locale)
      )
      expect(duplicateKey).toBe(locale.workflowDesigner?.validationDuplicateKey)
      expect(duplicateKey).toBeTruthy()
      expect(duplicateKey).not.toBe('Each node key must be unique')
    }
    const merged = mergeTigerLocale(frFR, { select: { selectAllText: 'All visible' } })
    expect(getSelectLabels(merged).selectAllText).toBe('All visible')
    expect(getSelectLabels(merged, { selectAllText: 'Instance' }).selectAllText).toBe('Instance')
    expect(getSelectLabels({ locale: 'zh-CN' }).selectAllText).toBe(getSelectLabels().selectAllText)
  })

  it('every built-in pack has the same non-date leaves as en-US and no Select level keys', () => {
    for (const path of REQUIRED_LOCALE_PATHS) {
      expect(getPath(enUS, path), `en-US ${path}`).toBeDefined()
    }

    const skip = (path: string) =>
      path === 'locale' || path === 'direction' || path.startsWith('datePicker.')
    const enLeaves = leafEntries(enUS).filter((leaf) => !skip(leaf.path))
    const enByPath = new Map(enLeaves.map((leaf) => [leaf.path, leaf.value]))

    const problems: string[] = []
    for (const [name, locale] of Object.entries(locales)) {
      const select = locale.select
      expect(select, `${name} select`).toBeDefined()
      if (select) {
        expect(select, `${name} select`).not.toHaveProperty('levelLabel')
        expect(select, `${name} select`).not.toHaveProperty('backText')
        expect(select, `${name} select`).not.toHaveProperty('expandAriaLabel')
        expect(select, `${name} select`).not.toHaveProperty('collapseAriaLabel')
      }
      if (name === 'enUS') continue
      const leaves = leafEntries(locale).filter((leaf) => !skip(leaf.path))
      const byPath = new Map(leaves.map((leaf) => [leaf.path, leaf.value]))

      for (const path of enByPath.keys()) {
        if (!byPath.has(path)) problems.push(`${name} missing ${path}`)
        const actual = byPath.get(path)
        const english = enByPath.get(path)
        const allowKey = `${locale.locale}:${path}`
        if (actual === english && !SAME_AS_ENGLISH_ALLOWLIST.has(allowKey)) {
          problems.push(`${name} ${path} = ${english}`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('zhTW missing keys stay Traditional, not English or Simplified', () => {
    expect(zhTW.empty?.noData).toBe('暫無資料')
    expect(zhTW.empty?.noData).not.toBe(enUS.empty?.noData)
    expect(zhTW.empty?.noData).not.toBe(zhCN.empty?.noData)
    expect(zhTW.dataExport?.triggerText).toBe('匯出')
    expect(getEmptyDescription('default', zhTW)).toBe('暫無資料')
  })

  it('getTimePickerLabels reads the locale object timePicker section', () => {
    expect(getTimePickerLabels(esES).selectTime).toBe('Seleccionar hora')
    expect(getTimePickerLabels(zhTW).selectTime).toBe('請選擇時間')
    expect(getTimePickerLabels('es-ES').selectTime).toBe('Select time')
    expect(
      getTimePickerLabels({ timePicker: { selectTime: 'Seleccionar hora', ok: 'موافق' } }).ok
    ).toBe('موافق')
    expect(getTimePickerOptionAriaLabel(2, 'hour', 'en-US')).toBe('02 Hour')
  })

  it('getUploadLabels fills missing labels from English before locale and overrides', () => {
    const defaults = getUploadLabels()
    expect(defaults).toEqual(enUS.upload)
    expect(interpolateUploadLabel(defaults.previewFileAriaLabel, { fileName: 'demo.png' })).toBe(
      'Preview demo.png'
    )
    expect(getUploadLabels({ upload: { selectFileText: 'Choose' } })).toEqual({
      ...defaults,
      selectFileText: 'Choose'
    })
    expect(
      getUploadLabels(
        { upload: { selectFileText: 'Choose', queuedStatusText: 'Waiting' } },
        {
          selectFileText: undefined,
          queuedStatusText: 'Pending',
          retryFileAriaLabel: 'Again {fileName}'
        }
      )
    ).toEqual({
      ...defaults,
      selectFileText: 'Choose',
      queuedStatusText: 'Pending',
      retryFileAriaLabel: 'Again {fileName}'
    })
  })

  it('enUS common.okText is "OK"', () => {
    expect(enUS.common.okText).toBe('OK')
  })

  it('zhCN common.okText is "确定"', () => {
    expect(zhCN.common.okText).toBe('确定')
  })

  it('jaJP common.okText is "OK"', () => {
    expect(jaJP.common.okText).toBe('OK')
  })

  it('koKR common.cancelText is "취소"', () => {
    expect(koKR.common.cancelText).toBe('취소')
  })

  it('new western and Arabic locales expose translated labels', () => {
    expect(esES.common.okText).toBe('Aceptar')
    expect(frFR.pagination.nextPageAriaLabel).toBe('Page suivante')
    expect(deDE.formWizard.finishText).toBe('Fertigstellen')
    expect(ptBR.taskBoard.boardAriaLabel).toBe('Quadro de tarefas')
    expect(arSA.common.cancelText).toBe('إلغاء')
  })

  it('marks Arabic as RTL and keeps other built-ins LTR', () => {
    expect(arSA.direction).toBe('rtl')
    expect(isRtlLocale(arSA)).toBe(true)
    expect(isRtlLocale('he-IL')).toBe(true)
    expect(getLocaleDirection(esES)).toBe('ltr')
  })

  it('enUS rich text / markdown toolbar bold is Bold and zhCN is 加粗', () => {
    expect(enUS.richTextEditor?.bold).toBe('Bold')
    expect(enUS.richTextEditor?.italic).toBe('Italic')
    expect(enUS.markdownEditor?.bold).toBe('Bold')
    expect(zhCN.richTextEditor?.bold).toBe('加粗')
    expect(zhCN.richTextEditor?.italic).toBe('斜体')
    expect(zhCN.markdownEditor?.bold).toBe('加粗')
  })

  it('enUS select placeholder is Select an option and zhCN is 请选择', () => {
    expect(enUS.select?.placeholder).toBe('Select an option')
    expect(enUS.select?.emptyText).toBe('No options found')
    expect(zhCN.select?.placeholder).toBe('请选择')
    expect(zhCN.select?.emptyText).toBe('暂无选项')
  })

  it('enUS colorPicker trigger is Pick color and zhCN is 选择颜色', () => {
    expect(enUS.colorPicker?.trigger).toBe('Pick color')
    expect(enUS.colorPicker?.panelTitle).toBe('Color')
    expect(enUS.colorPicker?.clear).toBe('Clear')
    expect(zhCN.colorPicker?.trigger).toBe('选择颜色')
    expect(zhCN.colorPicker?.panelTitle).toBe('颜色')
    expect(zhCN.colorPicker?.clear).toBe('清空')
  })

  it('all locales carry their own 18-key DatePicker preset with non-empty labels', () => {
    const enLabels = enUS.datePicker?.labels as Record<string, string>
    const enLeaves = Object.keys(enLabels).sort()
    expect(enLeaves).toEqual(DATEPICKER_LABEL_KEYS)
    const problems: string[] = []
    for (const [name, locale] of Object.entries(locales)) {
      const preset = locale.datePicker
      if (!preset || !locale.locale || preset.locale !== locale.locale) {
        problems.push(`${name} DatePicker id is ${preset?.locale}, not ${locale.locale}`)
        continue
      }
      const labels = preset.labels as Record<string, string>
      const keys = Object.keys(labels).sort()
      if (keys.join() !== enLeaves.join()) {
        problems.push(`${name} keys ${keys.join(',')} != ${enLeaves.join(',')}`)
      }
      for (const key of enLeaves) {
        const value = labels[key]
        if (!value) problems.push(`${name}.${key} missing`)
        if (preset.locale !== 'en-US' && value === enLabels[key]) {
          if (key === 'ok' && DATEPICKER_OK_ALLOWLIST.has(locale.locale)) continue
          problems.push(`${name}.${key} equals en-US`)
        }
      }
    }
    expect(problems).toEqual([])
  })

  it('getDatePickerLabels resolves bare presets, top-level id priority and partial overrides', () => {
    expect(getDatePickerLabels(zhCN.datePicker)).toEqual(zhCN.datePicker?.labels)
    expect(getDatePickerLabels(zhCN.datePicker).today).toBe('今天')
    expect(getDatePickerLocaleCode({ locale: 'zh-TW', datePicker: zhCN.datePicker })).toBe('zh-TW')
    const labels = getDatePickerLabels(zhCN, { today: '今天覆盖', clearDate: '清除覆盖' })
    expect(labels.today).toBe('今天覆盖')
    expect(labels.clearDate).toBe('清除覆盖')
    expect(labels.placeholder).toBe('请选择日期')
  })

  it('enUS chatWindow.sendText is "Send" and zhCN is "发送"', () => {
    expect(enUS.chatWindow.sendText).toBe('Send')
    expect(zhCN.chatWindow.sendText).toBe('发送')
  })

  it('enUS code labels are English and zhCN are Simplified Chinese', () => {
    expect(enUS.code.copyLabel).toBe('Copy')
    expect(enUS.code.copiedLabel).toBe('Copied')
    expect(enUS.code.copyFailedLabel).toBe('Copy failed')
    expect(zhCN.code.copyLabel).toBe('复制')
    expect(zhCN.code.copiedLabel).toBe('已复制')
    expect(zhCN.code.copyFailedLabel).toBe('复制失败')
  })

  it('getCodeLabels(undefined) is English Copy / Copied / Copy failed', () => {
    expect(getCodeLabels(undefined)).toEqual(enUS.code)
    expect(getCodeLabels()).toMatchObject({
      copyLabel: 'Copy',
      copiedLabel: 'Copied',
      copyFailedLabel: 'Copy failed',
      scrollLabel: 'Code'
    })
  })

  it('getCodeLabels reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
    expect(getCodeLabels({ locale: 'zh-CN' }).copyLabel).toBe('Copy')
    expect(getCodeLabels(zhCN)).toMatchObject({
      copyLabel: '复制',
      copiedLabel: '已复制',
      copyFailedLabel: '复制失败',
      scrollLabel: '代码'
    })
  })

  it('getColorPickerLabels(undefined) is English Pick color / Color / Clear', () => {
    expect(getColorPickerLabels(undefined)).toEqual(enUS.colorPicker)
    expect(getColorPickerLabels().trigger).toBe('Pick color')
    expect(getColorPickerLabels().swatches).toBe('Color swatches')
  })

  it('getColorPickerLabels reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
    expect(getColorPickerLabels({ locale: 'zh-CN' }).trigger).toBe('Pick color')
    expect(getColorPickerLabels(zhCN).trigger).toBe('选择颜色')
    expect(getColorPickerLabels(zhTW).trigger).toBe('選擇顏色')
    expect(getColorPickerLabels(jaJP).trigger).toBe('色を選択')
  })

  it('getCronEditorLabels uses official locale objects', () => {
    expect(getCronEditorLabels(zhTW).ariaLabel).toBe('Cron 運算式編輯器')
    expect(getCronEditorLabels(jaJP).ariaLabel).toBe('Cron エディタ')
    expect(getCronEditorLabels({ locale: 'zh-TW' }).ariaLabel).toBe('Cron editor')
  })

  it('formatColorPickerSelectPreset substitutes {color}', () => {
    expect(formatColorPickerSelectPreset('Select {color}', '#ff0000')).toBe('Select #ff0000')
    expect(formatColorPickerSelectPreset('选择 {color}', '#00ff00')).toBe('选择 #00ff00')
  })

  it('TIGER_LOCALE_KEYS lists every TigerLocale section including dataExport and avatarGroup', () => {
    expect(TIGER_LOCALE_KEYS).toContain('dataExport')
    expect(TIGER_LOCALE_KEYS).toContain('avatarGroup')
    expect(TIGER_LOCALE_KEYS).toContain('common')
    expect(TIGER_LOCALE_KEYS).toContain('timePicker')
    expect(TIGER_LOCALE_KEYS).toContain('marquee')
    expect(TIGER_LOCALE_KEYS).toContain('image')
    expect(TIGER_LOCALE_KEYS).toContain('imageCompare')
    expect(TIGER_LOCALE_KEYS).toContain('input')
    expect(TIGER_LOCALE_KEYS).toContain('inputNumber')
    expect(TIGER_LOCALE_KEYS).toContain('tree')
    expect(TIGER_LOCALE_KEYS).toContain('backTop')
    expect(TIGER_LOCALE_KEYS).toContain('anchor')
    expect(TIGER_LOCALE_KEYS).toContain('fullscreen')
    expect(TIGER_LOCALE_KEYS).toContain('alert')
    expect(TIGER_LOCALE_KEYS).toContain('workflowTimeline')
    expect(TIGER_LOCALE_KEYS).toContain('workflowDesigner')
  })

  it('workflow timeline and designer packs include 2.5.0 runtime keys', () => {
    expect(enUS.workflowTimeline?.actionAddsign).toBe('Add approver')
    expect(enUS.workflowTimeline?.addsignBefore).toBe('Before')
    expect(enUS.workflowTimeline?.returnResumeResequence).toBe('Re-approve in sequence')
    expect(enUS.workflowTimeline?.fieldHidden).toBe('Hidden')
    expect(enUS.workflowDesigner?.tabApprovers).toBe('Approvers')
    expect(zhCN.workflowTimeline?.actionAddsign).toBe('加签')
    expect(zhCN.workflowTimeline?.addsignBefore).toBe('前加签')
    expect(zhCN.workflowTimeline?.addsignAfter).toBe('后加签')
    expect(zhCN.workflowTimeline?.actionReturn).toBe('退回')
    expect(zhCN.workflowTimeline?.returnResumeDirect).toBe('从当前节点审批')
    expect(zhCN.workflowTimeline?.autoDecideAutoPass).toBe('自动通过')
    expect(zhCN.workflowDesigner?.tabButtons).toBe('操作按钮')
    expect(zhCN.workflowDesigner?.tabFieldPermissions).toBe('表单权限')
    expect(getWorkflowTimelineLabels(zhCN).commentRequiredBlock).toBe('请填写审批意见')
    expect(getWorkflowDesignerLabels(enUS).tabAdvanced).toBe('Advanced')
  })

  it('workflow timeline and designer packs include 2.4.2 scanability keys', () => {
    expect(enUS.workflowTimeline?.confirmApprove).toBe('Approve this request?')
    expect(enUS.workflowTimeline?.confirmApprove).not.toMatch(/step/i)
    expect(enUS.workflowTimeline?.ccNotified).toBe('CC sent')
    expect(enUS.workflowTimeline?.actorsProgress).toBe('{approved}/{total} signed')
    expect(zhCN.workflowTimeline?.confirmApprove).toBe('确认同意？')
    expect(zhCN.workflowTimeline?.confirmReject).toBe('确认拒绝该申请？')
    expect(zhCN.workflowTimeline?.ccNotified).toBe('已抄送')
    expect(zhCN.workflowTimeline?.offPath).toBe('未走分支')
    expect(zhCN.workflowTimeline?.returnTarget).toBe('退回目标')
    expect(zhCN.workflowTimeline?.signOrsignAny).toBe('任一人')
    expect(enUS.workflowTimeline?.returnTarget).toBe('Returned here')
    expect(enUS.workflowTimeline?.signOrsignAny).toBe('Any one')
    expect(zhCN.workflowDesigner?.insertSibling).toBe('在后方插入')
    expect(zhCN.workflowDesigner?.actorsLabel).toBe('审批人')
    expect(enUS.workflowDesigner?.emptyHint).toBe('Add a start node, then insert approvers')
    expect(getWorkflowTimelineLabels(enUS).commentPlaceholder).toBe('Comment (optional)')
    expect(getWorkflowTimelineLabels(zhCN).commentRequired).toBe('请输入审批意见')
    expect(getWorkflowDesignerLabels(zhCN).editPanelAriaLabel).toBe('节点设置')
  })

  it('mergeTigerLocale(zhCN, {}) keeps dataExport', () => {
    const merged = mergeTigerLocale(zhCN, {})
    expect(merged?.dataExport).toEqual(zhCN.dataExport)
    expect(merged?.avatarGroup).toEqual(zhCN.avatarGroup)
  })

  it('mergeTigerLocale does not copy parent direction onto a different language', () => {
    const merged = mergeTigerLocale(
      { locale: 'ar-SA', direction: 'rtl', empty: { noResults: 'لا نتائج' } },
      { locale: 'en-US', empty: { noResults: 'No results' } }
    )
    expect(merged?.locale).toBe('en-US')
    expect(merged?.direction).toBeUndefined()
    expect(merged?.empty?.noResults).toBe('No results')
  })

  it('mergeTigerLocale keeps parent direction for same-language overlays', () => {
    const merged = mergeTigerLocale(
      { locale: 'ar-SA', direction: 'rtl', empty: { noData: 'فارغ' } },
      { empty: { noResults: 'لا نتائج' } }
    )
    expect(merged?.direction).toBe('rtl')
    expect(merged?.empty?.noData).toBe('فارغ')
    expect(merged?.empty?.noResults).toBe('لا نتائج')
  })

  it('mergeTigerLocale keeps defineText dataExport through getter', () => {
    const text = defineText({ dataExport: { triggerText: 'Download' } })
    const merged = mergeTigerLocale(zhCN, text)
    expect(getDataExportLabels(merged).triggerText).toBe('Download')
    expect(getDataExportLabels(merged).xlsxText).toBe(zhCN.dataExport?.xlsxText)
  })

  it('mergeTigerLocale skips undefined leaves so they do not wipe the base', () => {
    const merged = mergeTigerLocale(
      { common: { okText: 'OK', cancelText: 'Cancel' } },
      { common: { okText: undefined, cancelText: 'Dismiss' } }
    )
    expect(merged?.common?.okText).toBe('OK')
    expect(merged?.common?.cancelText).toBe('Dismiss')
  })

  it('resolves a lazy module that only exports dataExport on default', async () => {
    const locale = await resolveTigerLocale(() =>
      Promise.resolve({ default: { dataExport: { triggerText: 'Download' } } })
    )
    expect(locale?.dataExport?.triggerText).toBe('Download')
  })

  it('resolves a lazy module that resolves to a complete locale object', async () => {
    const fromPromise = await resolveTigerLocale(Promise.resolve(zhCN))
    expect(fromPromise?.common?.okText).toBe('确定')
    expect(fromPromise?.datePicker?.locale).toBe(zhCN.datePicker?.locale)

    const fromLoader = await resolveTigerLocale(() => Promise.resolve(zhCN))
    expect(fromLoader?.common?.okText).toBe('确定')
  })

  it('mergeTigerLocale keeps colorPicker blocks', () => {
    const merged = mergeTigerLocale(
      { colorPicker: { trigger: 'Base trigger', clear: 'Base clear' } },
      { colorPicker: { trigger: 'Override trigger' } }
    )
    expect(merged?.colorPicker?.trigger).toBe('Override trigger')
    expect(merged?.colorPicker?.clear).toBe('Base clear')
  })

  it('mergeTigerLocale keeps chatWindow / commentThread / activityFeed / notificationCenter blocks', () => {
    const merged = mergeTigerLocale(
      {
        chatWindow: { sendText: 'Base send', emptyText: 'Base empty' },
        commentThread: { likeText: 'Base like' },
        activityFeed: { emptyText: 'Base activity' },
        notificationCenter: { title: 'Base title', markAllReadText: 'Base mark' }
      },
      {
        chatWindow: { sendText: 'Override send' },
        commentThread: { likeText: 'Override like' },
        activityFeed: { emptyText: 'Override activity' },
        notificationCenter: { markAllReadText: 'Override mark' }
      }
    )

    expect(merged?.chatWindow?.sendText).toBe('Override send')
    expect(merged?.chatWindow?.emptyText).toBe('Base empty')
    expect(merged?.commentThread?.likeText).toBe('Override like')
    expect(merged?.activityFeed?.emptyText).toBe('Override activity')
    expect(merged?.notificationCenter?.title).toBe('Base title')
    expect(merged?.notificationCenter?.markAllReadText).toBe('Override mark')
  })

  it('mergeTigerLocale preserves and overrides qrcode and timeline text', () => {
    const merged = mergeTigerLocale(
      {
        qrcode: {
          ariaLabel: 'Base QR',
          expiredText: 'Base expired',
          refreshText: 'Base refresh',
          loadingText: 'Base loading'
        },
        timeline: {
          pendingText: 'Base pending'
        }
      },
      {
        qrcode: {
          refreshText: 'Override refresh'
        },
        timeline: {
          pendingText: 'Override pending'
        }
      }
    )

    expect(merged?.qrcode?.ariaLabel).toBe('Base QR')
    expect(merged?.qrcode?.expiredText).toBe('Base expired')
    expect(merged?.qrcode?.refreshText).toBe('Override refresh')
    expect(merged?.qrcode?.loadingText).toBe('Base loading')
    expect(merged?.timeline?.pendingText).toBe('Override pending')
  })

  it('enUS and zhCN expose built-in Upload and TimePicker labels', () => {
    expect(enUS.upload?.selectFileText).toBe('Select File')
    expect(enUS.timePicker?.selectTime).toBe('Select time')
    expect(zhCN.upload?.selectFileText).toBe('选择文件')
    expect(zhCN.timePicker?.selectTime).toBe('请选择时间')
  })

  it('enUS and zhCN expose built-in AvatarGroup labels', () => {
    expect(enUS.avatarGroup?.ariaLabel).toBe('Avatar group')
    expect(enUS.avatarGroup?.overflowAriaLabel).toBe('{count} more')
    expect(zhCN.avatarGroup?.ariaLabel).toBe('头像组')
    expect(zhCN.avatarGroup?.overflowAriaLabel).toBe('还有 {count} 位')
  })

  it('defineText returns only the custom text overlay', () => {
    const source = {
      modal: { okText: 'Confirm', cancelText: 'Dismiss' },
      pagination: { totalText: '{total} results' }
    }
    const text = defineText(source)

    expect(text).toEqual(source)
    expect(text).not.toHaveProperty('locale')
    expect(text).not.toHaveProperty('direction')
    expect(text).not.toHaveProperty('datePicker')
  })

  it('defineLocale accepts an explicit DatePicker preset without registry lookup', () => {
    const locale = defineLocale(
      {
        locale: 'fr-FR',
        datePicker: frFR.datePicker,
        common: { okText: 'Valider' }
      },
      enUS
    )

    expect(locale.locale).toBe('fr-FR')
    expect(locale.common?.okText).toBe('Valider')
    expect(locale.common?.cancelText).toBe('Cancel')
    expect(locale.datePicker?.labels?.today).toBe("Aujourd'hui")
  })
})
