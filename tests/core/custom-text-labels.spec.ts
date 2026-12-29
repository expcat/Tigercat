import { describe, it, expect } from 'vitest'
import {
  defineText,
  getPaginationLabels,
  getTableLabels,
  getFormWizardLabels,
  getSchemaFormLabels,
  getTaskBoardLabels,
  getSelectLabels,
  getColorPickerLabels,
  getChatWindowLabels,
  getCodeLabels,
  getCommentThreadLabels,
  getActivityFeedLabels,
  getNotificationCenterLabels,
  getChatMessageStatusInfo,
  buildChatMessageStatusInfo,
  getTourLabels,
  getModalLabels,
  getDrawerLabels,
  getSignatureLabels,
  getEmptyLabels,
  getTextLabels,
  getWatermarkLabels,
  getSegmentedLabels,
  getQRCodeLabels,
  getCalendarLabels,
  getDataExportLabels,
  getCascaderLabels,
  getTreeSelectLabels,
  getTabsLabels,
  getBreadcrumbLabels,
  getPageHeaderLabels,
  getBackTopLabels,
  getAnchorLabels,
  getFloatButtonLabels,
  getFullscreenLabels,
  getSpotlightLabels,
  getScrollSpyLabels,
  getStepsLabels,
  getWorkflowTimelineLabels,
  getWorkflowDetailShellLabels,
  getWorkflowDesignerLabels,
  getRateLabels,
  getAvatarGroupLabels,
  getCarouselLabels,
  getProgressLabels,
  getTreeLabels,
  getSplitterLabels,
  getResizableLabels,
  getMarqueeLabels,
  getImageLabels,
  getImageCompareLabels,
  getDescriptionsLabels,
  getMasonryLabels,
  getListLabels,
  getScrollAreaLabels,
  getPrintLayoutLabels,
  getTransferLabels,
  getChartLabels,
  getCodeEditorLabels,
  getMarkdownEditorLabels,
  getRichTextEditorLabels,
  getCronEditorLabels,
  getFileManagerLabels,
  getImageViewerLabels,
  getImageEditorLabels,
  getStatusLabels,
  getAlertLabels,
  getFormValidationLabels,
  getInputOTPLabels,
  getTagsInputLabels,
  getInputLabels,
  getInputNumberLabels,
  getSliderLabels,
  getCommonLabels,
  getAssigneePickerLabels,
  getNumberKeyboardLabels,
  getTimePickerLabels,
  getUploadLabels,
  getDatePickerLabels
} from '@expcat/tigercat-core'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'

describe('custom-text overrides on label resolvers', () => {
  describe('getPaginationLabels', () => {
    it('falls back to English defaults with no locale or overrides', () => {
      expect(getPaginationLabels()).toEqual(enUS.pagination)
    })

    it('uses flat overrides without needing a locale (single-language use)', () => {
      const labels = getPaginationLabels(undefined, { totalText: '{total} results' })
      expect(labels.totalText).toBe('{total} results')
      expect(labels.itemsPerPageText).toBe(enUS.pagination?.itemsPerPageText)
    })

    it('ranks overrides above the locale object', () => {
      const labels = getPaginationLabels(
        { pagination: { totalText: 'from-locale', jumpToText: 'locale-jump' } },
        { totalText: 'from-overrides' }
      )
      expect(labels.totalText).toBe('from-overrides')
      expect(labels.jumpToText).toBe('locale-jump')
    })

    it('does not guess Simplified Chinese from a locale id', () => {
      expect(getPaginationLabels({ locale: 'zh-CN' }).totalText).toBe(enUS.pagination?.totalText)
      expect(getPaginationLabels(zhCN).totalText).toBe(zhCN.pagination?.totalText)
    })
  })

  describe('getFormWizardLabels', () => {
    it('ranks overrides above locale and default', () => {
      const labels = getFormWizardLabels(
        { formWizard: { prevText: 'locale-prev', nextText: 'locale-next' } },
        { prevText: 'override-prev' }
      )
      expect(labels.prevText).toBe('override-prev')
      expect(labels.nextText).toBe('locale-next')
      expect(labels.finishText).toBe(enUS.formWizard?.finishText)
    })
  })

  describe('getSchemaFormLabels', () => {
    it('ranks overrides above locale and default', () => {
      const labels = getSchemaFormLabels(
        { schemaForm: { submitText: 'locale-submit', resetText: 'locale-reset' } },
        { submitText: 'override-submit' }
      )
      expect(labels.submitText).toBe('override-submit')
      expect(labels.resetText).toBe('locale-reset')
      expect(labels.ariaLabel).toBe(enUS.schemaForm?.ariaLabel)
    })
  })

  describe('getTableLabels', () => {
    it('falls back to English table defaults with no locale or overrides', () => {
      expect(getTableLabels()).toEqual(enUS.table)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getTableLabels({ locale: 'zh-CN' }).searchButtonText).toBe(
        enUS.table?.searchButtonText
      )
      expect(getTableLabels(zhCN).searchButtonText).toBe('搜索')
      expect(getTableLabels(zhCN).expandText).toBe('展开')
    })

    it('ranks overrides above locale and default', () => {
      const labels = getTableLabels(
        { table: { searchButtonText: 'locale-search', selectedText: 'locale-selected' } },
        { searchButtonText: 'override-search' }
      )
      expect(labels.searchButtonText).toBe('override-search')
      expect(labels.selectedText).toBe('locale-selected')
      expect(labels.emptyText).toBe(enUS.table?.emptyText)
    })

    it('skips undefined override leaves so they do not wipe locale values', () => {
      const labels = getTableLabels(
        { table: { searchButtonText: 'locale-search' } },
        { searchButtonText: undefined, emptyText: 'override-empty' }
      )
      expect(labels.searchButtonText).toBe('locale-search')
      expect(labels.emptyText).toBe('override-empty')
    })
  })

  describe('getTaskBoardLabels', () => {
    it('ranks overrides above locale and default', () => {
      const labels = getTaskBoardLabels(
        { taskBoard: { addCardText: 'locale-add' } },
        { emptyColumnText: 'Nothing here' }
      )
      expect(labels.emptyColumnText).toBe('Nothing here')
      expect(labels.addCardText).toBe('locale-add')
      expect(labels.boardAriaLabel).toBe(enUS.taskBoard?.boardAriaLabel)
    })
  })

  describe('getChatWindowLabels', () => {
    it('falls back to English defaults with no locale', () => {
      expect(getChatWindowLabels()).toEqual(enUS.chatWindow)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getChatWindowLabels({ locale: 'zh-CN' }).sendText).toBe(enUS.chatWindow?.sendText)
      expect(getChatWindowLabels(zhCN).emptyText).toBe('暂无消息')
      expect(getChatWindowLabels(zhCN)).toEqual(zhCN.chatWindow)
    })

    it('ranks overrides above locale and default', () => {
      const labels = getChatWindowLabels(
        { chatWindow: { sendText: 'locale-send', emptyText: 'locale-empty' } },
        { sendText: 'override-send' }
      )
      expect(labels.sendText).toBe('override-send')
      expect(labels.emptyText).toBe('locale-empty')
      expect(labels.placeholder).toBe(enUS.chatWindow?.placeholder)
    })
  })

  describe('getCodeLabels', () => {
    it('falls back to English Copy / Copied / Copy failed with no locale', () => {
      expect(getCodeLabels()).toEqual(enUS.code)
      expect(getCodeLabels(undefined)).toEqual(enUS.code)
      expect(getCodeLabels(undefined)).toMatchObject({
        copyLabel: 'Copy',
        copiedLabel: 'Copied',
        copyFailedLabel: 'Copy failed',
        scrollLabel: 'Code'
      })
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      const idOnly = getCodeLabels({ locale: 'zh-CN' })
      expect(idOnly.copyLabel).toBe('Copy')
      expect(idOnly.scrollLabel).toBe('Code')
      expect(getCodeLabels(zhCN)).toEqual(zhCN.code)
      expect(getCodeLabels(zhCN).scrollLabel).toBe('代码')
    })

    it('ranks overrides above locale and default', () => {
      const labels = getCodeLabels(
        { code: { copyLabel: 'locale-copy', copiedLabel: 'locale-copied' } },
        { copyLabel: 'Clone' }
      )
      expect(labels.copyLabel).toBe('Clone')
      expect(labels.copiedLabel).toBe('locale-copied')
      expect(labels.copyFailedLabel).toBe(enUS.code?.copyFailedLabel)
    })
  })

  describe('getCommentThreadLabels', () => {
    it('falls back to English defaults with no locale', () => {
      expect(getCommentThreadLabels()).toEqual(enUS.commentThread)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getCommentThreadLabels({ locale: 'zh-CN' }).likeText).toBe(
        enUS.commentThread?.likeText
      )
      expect(getCommentThreadLabels(zhCN).expandRepliesText).toBe('▸ 展开 {count} 条回复')
      expect(getCommentThreadLabels(zhCN)).toEqual(zhCN.commentThread)
    })

    it('ranks overrides above locale and default', () => {
      const labels = getCommentThreadLabels(
        { commentThread: { likeText: 'locale-like', replyText: 'locale-reply' } },
        { likeText: 'override-like' }
      )
      expect(labels.likeText).toBe('override-like')
      expect(labels.replyText).toBe('locale-reply')
      expect(labels.emptyText).toBe(enUS.commentThread?.emptyText)
    })
  })

  describe('getActivityFeedLabels', () => {
    it('falls back to English defaults with no locale', () => {
      expect(getActivityFeedLabels()).toEqual(enUS.activityFeed)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getActivityFeedLabels({ locale: 'zh-CN' }).emptyText).toBe(
        enUS.activityFeed?.emptyText
      )
      expect(getActivityFeedLabels(zhCN)).toEqual(zhCN.activityFeed)
    })

    it('ranks overrides above locale and default', () => {
      const labels = getActivityFeedLabels(
        { activityFeed: { emptyText: 'locale-empty', loadingText: 'locale-loading' } },
        { emptyText: 'override-empty' }
      )
      expect(labels.emptyText).toBe('override-empty')
      expect(labels.loadingText).toBe('locale-loading')
    })
  })

  describe('getNotificationCenterLabels', () => {
    it('falls back to English defaults with no locale', () => {
      expect(getNotificationCenterLabels()).toEqual(enUS.notificationCenter)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getNotificationCenterLabels({ locale: 'zh-CN' }).title).toBe(
        enUS.notificationCenter?.title
      )
      expect(getNotificationCenterLabels(zhCN).markAllReadText).toBe('全部标记已读')
      expect(getNotificationCenterLabels(zhCN)).toEqual(zhCN.notificationCenter)
    })

    it('ranks overrides above locale and default', () => {
      const labels = getNotificationCenterLabels(
        { notificationCenter: { title: 'locale-title', markAllReadText: 'locale-mark' } },
        { title: 'override-title' }
      )
      expect(labels.title).toBe('override-title')
      expect(labels.markAllReadText).toBe('locale-mark')
      expect(labels.emptyText).toBe(enUS.notificationCenter?.emptyText)
    })
  })

  describe('getChatMessageStatusInfo', () => {
    it('uses English Delivered by default', () => {
      expect(getChatMessageStatusInfo('sent').text).toBe('Delivered')
      expect(getChatMessageStatusInfo('sending').text).toBe('Sending')
      expect(getChatMessageStatusInfo('failed').text).toBe('Failed to send')
    })

    it('uses Chinese status text when given a zh labels map', () => {
      const zhMap = buildChatMessageStatusInfo(getChatWindowLabels(zhCN))
      expect(getChatMessageStatusInfo('sent', zhMap).text).toBe('已送达')
      expect(getChatMessageStatusInfo('sending', zhMap).text).toBe('发送中')
      expect(getChatMessageStatusInfo('failed', zhMap).text).toBe('发送失败')
      expect(zhMap.sent.className).toBe(getChatMessageStatusInfo('sent').className)
    })
  })

  describe('getSelectLabels', () => {
    it('falls back to English defaults with no locale or overrides', () => {
      expect(getSelectLabels()).toEqual(enUS.select)
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getSelectLabels({ locale: 'zh-CN' }).doneText).toBe(enUS.select?.doneText)
      const labels = getSelectLabels(zhCN)
      expect(labels.doneText).toBe('完成')
      expect(labels.placeholder).toBe('请选择')
      expect(labels.emptyText).toBe('暂无选项')
    })

    it('ranks overrides above locale', () => {
      const labels = getSelectLabels(
        { select: { doneText: 'LocaleDone' }, common: { okText: 'CommonOK' } },
        { doneText: 'OverrideDone' }
      )
      expect(labels.doneText).toBe('OverrideDone')
    })
  })

  describe('getColorPickerLabels', () => {
    it('falls back to English Pick color / Color / Clear with no locale', () => {
      expect(getColorPickerLabels()).toEqual(enUS.colorPicker)
      expect(getColorPickerLabels(undefined)).toEqual(enUS.colorPicker)
      expect(getColorPickerLabels(undefined).trigger).toBe('Pick color')
      expect(getColorPickerLabels().swatches).toBe('Color swatches')
    })

    it('reads Chinese from the zh-CN pack, not from locale: zh-CN', () => {
      expect(getColorPickerLabels({ locale: 'zh-CN' }).trigger).toBe('Pick color')
      expect(getColorPickerLabels(zhCN).trigger).toBe('选择颜色')
      expect(getColorPickerLabels(zhCN)).toEqual(zhCN.colorPicker)
      const tw = getColorPickerLabels(zhTW).trigger
      const ja = getColorPickerLabels(jaJP).trigger
      expect(tw).toBe('選擇顏色')
      expect(ja).toBe('色を選択')
      expect(tw).not.toBe(ja)
    })

    it('ranks overrides above locale and default', () => {
      const labels = getColorPickerLabels(
        { colorPicker: { trigger: 'locale-trigger', panelTitle: 'locale-title' } },
        { trigger: 'override-trigger' }
      )
      expect(labels.trigger).toBe('override-trigger')
      expect(labels.panelTitle).toBe('locale-title')
      expect(labels.clear).toBe(enUS.colorPicker?.clear)
      expect(labels.swatches).toBe('Color swatches')
    })
  })

  describe('getTourLabels', () => {
    it('does not read FormWizard when tour keys are missing', () => {
      const labels = getTourLabels({
        formWizard: { prevText: 'WizardPrev', nextText: 'WizardNext', finishText: 'WizardDone' }
      })
      expect(labels.prevText).toBe(enUS.tour?.prevText)
      expect(labels.nextText).toBe(enUS.tour?.nextText)
      expect(labels.finishText).toBe(enUS.tour?.finishText)
    })

    it('can fall back to common.closeText for closeAriaLabel', () => {
      const labels = getTourLabels({ common: { closeText: 'Dismiss' } })
      expect(labels.closeAriaLabel).toBe('Dismiss')
    })

    it('falls back to official en-US including dialog name', () => {
      expect(getTourLabels().dialogAriaLabel).toBe(enUS.tour?.dialogAriaLabel)
      expect(getTourLabels().nextText).toBe(enUS.tour?.nextText)
    })
  })

  describe('getModalLabels', () => {
    it('falls back to official en-US, not mixed Chinese', () => {
      expect(getModalLabels()).toEqual({
        closeAriaLabel: 'Close',
        okText: 'OK',
        cancelText: 'Cancel',
        dialogAriaLabel: 'Dialog'
      })
    })

    it('reads the official zhCN object and ranks labels above locale', () => {
      expect(getModalLabels(zhCN).okText).toBe('确定')
      expect(getModalLabels(zhCN).closeAriaLabel).toBe('关闭')
      expect(
        getModalLabels(zhCN, { closeAriaLabel: 'Dismiss', okText: 'Confirm' }).closeAriaLabel
      ).toBe('Dismiss')
    })
  })

  describe('getDrawerLabels', () => {
    it('falls back to official en-US Close, not Close drawer', () => {
      expect(getDrawerLabels()).toEqual({
        closeAriaLabel: 'Close',
        dialogAriaLabel: 'Drawer',
        resizeAriaLabel: 'Resize drawer'
      })
    })

    it('reads the official zhCN object', () => {
      expect(getDrawerLabels(zhCN).closeAriaLabel).toBe('关闭')
      expect(getDrawerLabels(zhCN).dialogAriaLabel).toBe('抽屉')
    })
  })

  describe('getSignatureLabels', () => {
    it('falls back ariaLabel and undoText past blank overrides to locale then en-US', () => {
      for (const blank of [' ', '\t\n', '\u00a0']) {
        const en = getSignatureLabels(undefined, { ariaLabel: blank, undoText: blank })
        expect(en.ariaLabel).toBe(enUS.signature?.ariaLabel)
        expect(en.undoText).toBe(enUS.signature?.undoText)

        const zh = getSignatureLabels(zhCN, { ariaLabel: blank, undoText: blank })
        expect(zh.ariaLabel).toBe(zhCN.signature?.ariaLabel)
        expect(zh.undoText).toBe(zhCN.signature?.undoText)
      }

      const partialLocale = { signature: { ariaLabel: 'Locale Pad', undoText: 'Locale Undo' } }
      const fromLocale = getSignatureLabels(partialLocale, { ariaLabel: '\t', undoText: '\n' })
      expect(fromLocale.ariaLabel).toBe('Locale Pad')
      expect(fromLocale.undoText).toBe('Locale Undo')

      const blankLocale = {
        signature: { ariaLabel: '  ', undoText: '\t' }
      }
      const fromEn = getSignatureLabels(blankLocale, { ariaLabel: ' ', undoText: ' ' })
      expect(fromEn.ariaLabel).toBe(enUS.signature?.ariaLabel)
      expect(fromEn.undoText).toBe(enUS.signature?.undoText)
    })

    it('keeps non-blank overrides verbatim and preserves clearText/common fallback boundaries', () => {
      const labels = getSignatureLabels(zhCN, { ariaLabel: ' Pad ', undoText: ' 撤回 ' })
      expect(labels.ariaLabel).toBe(' Pad ')
      expect(labels.undoText).toBe(' 撤回 ')

      expect(getSignatureLabels({ common: { clearText: 'CommonClear' } }).clearText).toBe('Clear')
      expect(getSignatureLabels(undefined, { clearText: 'Erase' }).clearText).toBe('Erase')
    })
  })
})

describe('defineText()', () => {
  it('returns only the flat text overlay', () => {
    const source = {
      modal: { okText: 'Confirm' },
      table: { searchButtonText: 'Find' },
      pagination: { totalText: '{total} items found' }
    }
    const text = defineText(source)
    expect(text).toEqual(source)
    expect(text.modal?.okText).toBe('Confirm')
    expect(text.pagination?.totalText).toBe('{total} items found')
    expect(text.table?.searchButtonText).toBe('Find')
    expect(text.modal?.cancelText).toBeUndefined()
    expect(text.formWizard).toBeUndefined()
    expect(text).not.toHaveProperty('locale')
    expect(text).not.toHaveProperty('direction')
    expect(text).not.toHaveProperty('datePicker')
  })

  it('returns an empty overlay when called without arguments', () => {
    expect(defineText()).toEqual({})
  })
})

type PlainResolver = (
  locale?: Record<string, unknown>,
  overrides?: Record<string, string>
) => Record<string, string>

const plainSectionResolvers = [
  [getEmptyLabels, 'empty'],
  [getTextLabels, 'text'],
  [getWatermarkLabels, 'watermark'],
  [getSegmentedLabels, 'segmented'],
  [getQRCodeLabels, 'qrcode'],
  [getCalendarLabels, 'calendar'],
  [getFormWizardLabels, 'formWizard'],
  [getSchemaFormLabels, 'schemaForm'],
  [getPaginationLabels, 'pagination'],
  [getTableLabels, 'table'],
  [getDataExportLabels, 'dataExport'],
  [getTaskBoardLabels, 'taskBoard'],
  [getChatWindowLabels, 'chatWindow'],
  [getCodeLabels, 'code'],
  [getCommentThreadLabels, 'commentThread'],
  [getActivityFeedLabels, 'activityFeed'],
  [getNotificationCenterLabels, 'notificationCenter'],
  [getSelectLabels, 'select'],
  [getCascaderLabels, 'cascader'],
  [getTreeSelectLabels, 'treeSelect'],
  [getColorPickerLabels, 'colorPicker'],
  [getTabsLabels, 'tabs'],
  [getBreadcrumbLabels, 'breadcrumb'],
  [getPageHeaderLabels, 'pageHeader'],
  [getBackTopLabels, 'backTop'],
  [getAnchorLabels, 'anchor'],
  [getFloatButtonLabels, 'floatButton'],
  [getFullscreenLabels, 'fullscreen'],
  [getSpotlightLabels, 'spotlight'],
  [getScrollSpyLabels, 'scrollSpy'],
  [getStepsLabels, 'steps'],
  [getWorkflowTimelineLabels, 'workflowTimeline'],
  [getWorkflowDetailShellLabels, 'workflowDetailShell'],
  [getWorkflowDesignerLabels, 'workflowDesigner'],
  [getRateLabels, 'rate'],
  [getAvatarGroupLabels, 'avatarGroup'],
  [getCarouselLabels, 'carousel'],
  [getProgressLabels, 'progress'],
  [getTreeLabels, 'tree'],
  [getSplitterLabels, 'splitter'],
  [getResizableLabels, 'resizable'],
  [getMarqueeLabels, 'marquee'],
  [getImageLabels, 'image'],
  [getImageCompareLabels, 'imageCompare'],
  [getDescriptionsLabels, 'descriptions'],
  [getMasonryLabels, 'masonry'],
  [getListLabels, 'list'],
  [getScrollAreaLabels, 'scrollArea'],
  [getPrintLayoutLabels, 'printLayout'],
  [getTransferLabels, 'transfer'],
  [getChartLabels, 'chart'],
  [getCodeEditorLabels, 'codeEditor'],
  [getMarkdownEditorLabels, 'markdownEditor'],
  [getRichTextEditorLabels, 'richTextEditor'],
  [getCronEditorLabels, 'cronEditor'],
  [getFileManagerLabels, 'fileManager'],
  [getImageViewerLabels, 'imageViewer'],
  [getImageEditorLabels, 'imageEditor'],
  [getStatusLabels, 'status'],
  [getAlertLabels, 'alert'],
  [getFormValidationLabels, 'formValidation'],
  [getInputOTPLabels, 'inputOtp'],
  [getTagsInputLabels, 'tagsInput'],
  [getInputLabels, 'input'],
  [getInputNumberLabels, 'inputNumber'],
  [getSliderLabels, 'slider'],
  [getCommonLabels, 'common'],
  [getAssigneePickerLabels, 'assigneePicker']
] as Array<[PlainResolver, string]>

const NON_BLANK_WS = [' ', '\t\n', '\u00a0']
const pickDefaults = (section: string) =>
  (enUS as unknown as Record<string, Record<string, unknown>>)[section] ?? {}

describe('O349 whitespace-only label fallback (plain section resolvers)', () => {
  it('falls back to non-blank locale then en-US for space, tab/newline, NBSP across all plain fields', () => {
    let checkedFields = 0
    for (const [resolve, section] of plainSectionResolvers) {
      const defaults = pickDefaults(section)
      for (const [key, fallback] of Object.entries(defaults)) {
        if (typeof fallback !== 'string' || fallback.trim().length === 0) continue
        checkedFields += 1
        for (const blank of NON_BLANK_WS) {
          expect(resolve(undefined, { [key]: blank })[key], `${section}.${key} override`).toBe(
            fallback
          )

          const locLabels = (zhCN as unknown as Record<string, Record<string, string>>)[section]
          const locText = locLabels?.[key]
          const expectedLocale =
            typeof locText === 'string' && locText.trim().length > 0 ? locText : fallback
          expect(resolve(zhCN, { [key]: blank })[key], `${section}.${key} with zhCN`).toBe(
            expectedLocale
          )
          expect(resolve({ [section]: { [key]: '  locale text  ' } }, { [key]: blank })[key]).toBe(
            '  locale text  '
          )
        }
      }
    }
    expect(checkedFields).toBeGreaterThan(650)
  })

  it('keeps empty-string results identical to base and preserves non-blank text verbatim', () => {
    for (const [resolve, section] of plainSectionResolvers) {
      const defaults = pickDefaults(section)
      for (const [key, fallback] of Object.entries(defaults)) {
        if (typeof fallback !== 'string' || fallback.trim().length === 0) continue
        expect(resolve(undefined, { [key]: '' })[key]).toBe(fallback)
        expect(resolve(undefined, { [key]: '  custom text  ' })[key]).toBe('  custom text  ')
      }
    }
  })
})

describe('O349 whitespace-only label fallback (special resolvers and boundaries)', () => {
  it('falls back Signature invalidValueText, hasStrokesText, redoText past blank to locale then en-US', () => {
    for (const blank of NON_BLANK_WS) {
      const en = getSignatureLabels(undefined, {
        invalidValueText: blank,
        hasStrokesText: blank,
        redoText: blank
      })
      expect(en.invalidValueText).toBe(enUS.signature?.invalidValueText)
      expect(en.hasStrokesText).toBe(enUS.signature?.hasStrokesText)
      expect(en.redoText).toBe(enUS.signature?.redoText)

      const zh = getSignatureLabels(zhCN, {
        invalidValueText: blank,
        hasStrokesText: blank,
        redoText: blank
      })
      expect(zh.invalidValueText).toBe(zhCN.signature?.invalidValueText)
      expect(zh.hasStrokesText).toBe(zhCN.signature?.hasStrokesText)
      expect(zh.redoText).toBe(zhCN.signature?.redoText)
    }

    const loc = {
      signature: { invalidValueText: '  locale error  ', hasStrokesText: '  strokes  ' }
    }
    expect(
      getSignatureLabels(loc, { invalidValueText: '\u00a0', hasStrokesText: '\t' }).invalidValueText
    ).toBe('  locale error  ')
    expect(
      getSignatureLabels(loc, { invalidValueText: ' ', hasStrokesText: '\t' }).hasStrokesText
    ).toBe('  strokes  ')
    expect(getSignatureLabels(undefined, { invalidValueText: '' }).invalidValueText).toBe(
      enUS.signature?.invalidValueText
    )
  })

  it('protects Input clearAriaLabel named in the task block', () => {
    for (const blank of NON_BLANK_WS) {
      expect(getInputLabels(undefined, { clearAriaLabel: blank }).clearAriaLabel).toBe(
        'Clear input'
      )
      expect(getInputLabels(zhCN, { clearAriaLabel: blank }).clearAriaLabel).toBe(
        getInputLabels(zhCN).clearAriaLabel
      )
    }
    expect(getInputLabels(undefined, { clearAriaLabel: '' }).clearAriaLabel).toBe('Clear input')
    expect(getInputLabels(undefined, { clearAriaLabel: ' Wipe ' }).clearAriaLabel).toBe(' Wipe ')
  })

  it('protects Drawer resizeAriaLabel while keeping Modal/Drawer pickLocaleText results unchanged', () => {
    for (const blank of NON_BLANK_WS) {
      expect(getDrawerLabels(undefined, { resizeAriaLabel: blank }).resizeAriaLabel).toBe(
        'Resize drawer'
      )
      expect(getDrawerLabels(zhCN, { resizeAriaLabel: blank }).resizeAriaLabel).toBe(
        getDrawerLabels(zhCN).resizeAriaLabel
      )
      const modal = getModalLabels(zhCN, {
        closeAriaLabel: blank,
        okText: blank,
        cancelText: blank,
        dialogAriaLabel: blank
      })
      expect(modal).toEqual(getModalLabels(zhCN))
      const modalEn = getModalLabels(undefined, { closeAriaLabel: blank })
      expect(modalEn.closeAriaLabel).toBe('Close')
      expect(getDrawerLabels(undefined, { closeAriaLabel: blank }).closeAriaLabel).toBe('Close')
    }
    expect(
      getModalLabels({ common: { closeText: 'Shut' } }, { closeAriaLabel: ' ' }).closeAriaLabel
    ).toBe('Shut')
    expect(getModalLabels(undefined, { okText: '' }).okText).toBe('OK')
    expect(getDrawerLabels(undefined, { resizeAriaLabel: '' }).resizeAriaLabel).toBe(
      'Resize drawer'
    )
    expect(getDrawerLabels(undefined, { resizeAriaLabel: ' Drag ' }).resizeAriaLabel).toBe(' Drag ')
  })

  it('protects Tour closeAriaLabel/diagnostic fields on whitespace while keeping explicit empty string behavior', () => {
    expect(getTourLabels(undefined, { closeAriaLabel: '' }).closeAriaLabel).toBe('')
    expect(getTourLabels({ tour: { closeAriaLabel: '' } }).closeAriaLabel).toBe('')
    for (const blank of NON_BLANK_WS) {
      expect(getTourLabels(undefined, { closeAriaLabel: blank }).closeAriaLabel).toBe('Close tour')
      expect(
        getTourLabels({ common: { closeText: 'CommonClose' } }, { closeAriaLabel: blank })
          .closeAriaLabel
      ).toBe('CommonClose')
      expect(
        getTourLabels(undefined, { dialogAriaLabel: blank, loadErrorText: blank }).dialogAriaLabel
      ).toBe(enUS.tour?.dialogAriaLabel)
      expect(getTourLabels(undefined, { loadErrorText: blank }).loadErrorText).toBe(
        enUS.tour?.loadErrorText
      )
    }
    expect(getTourLabels(undefined, { closeAriaLabel: ' Close ' }).closeAriaLabel).toBe(' Close ')
  })

  it('protects NumberKeyboard aria and error labels while keeping confirmText/deleteText chains', () => {
    const nkEn = enUS.numberKeyboard!
    for (const blank of NON_BLANK_WS) {
      const labels = getNumberKeyboardLabels(undefined, {
        invalidValueText: blank,
        ariaLabel: blank,
        decimalAriaLabel: blank,
        idCardXAriaLabel: blank
      })
      expect(labels.invalidValueText).toBe(nkEn.invalidValueText)
      expect(labels.ariaLabel).toBe(nkEn.ariaLabel)
      expect(labels.decimalAriaLabel).toBe(nkEn.decimalAriaLabel)
      expect(labels.idCardXAriaLabel).toBe(nkEn.idCardXAriaLabel)

      const zh = getNumberKeyboardLabels(zhCN, {
        invalidValueText: blank,
        ariaLabel: blank,
        decimalAriaLabel: blank,
        idCardXAriaLabel: blank
      })
      expect(zh.invalidValueText).toBe(zhCN.numberKeyboard?.invalidValueText)
      expect(zh.ariaLabel).toBe(zhCN.numberKeyboard?.ariaLabel)
      expect(zh.decimalAriaLabel).toBe(zhCN.numberKeyboard?.decimalAriaLabel)
      expect(zh.idCardXAriaLabel).toBe(zhCN.numberKeyboard?.idCardXAriaLabel)

      expect(getNumberKeyboardLabels(undefined, { confirmText: blank }).confirmText).toBe('OK')
    }
    expect(getNumberKeyboardLabels(undefined, { invalidValueText: '' }).invalidValueText).toBe(
      nkEn.invalidValueText
    )
    expect(
      getNumberKeyboardLabels(
        { numberKeyboard: { decimalAriaLabel: ' 点 ' } },
        { decimalAriaLabel: ' ' }
      ).decimalAriaLabel
    ).toBe(' 点 ')
    expect(getNumberKeyboardLabels({ common: { okText: ' Confirm ' } }).confirmText).toBe(
      ' Confirm '
    )
    expect(
      getNumberKeyboardLabels(undefined, { confirmText: 'OK!', deleteText: 'Back' }).confirmText
    ).toBe('OK!')
    expect(getNumberKeyboardLabels(undefined, { deleteText: 'Back' }).deleteText).toBe('Back')
  })

  it('leaves deepMergeLocale, timePicker, upload and datePicker merge semantics untouched', () => {
    expect(getTimePickerLabels(undefined, { hour: ' ' }).hour).toBe(' ')
    expect(getTimePickerLabels(undefined, { hour: '' }).hour).toBe('Hour')
    expect(getUploadLabels(undefined, { buttonAriaLabel: '\t\n' }).buttonAriaLabel).toBe('\t\n')
    expect(getUploadLabels(undefined, { buttonAriaLabel: '' }).buttonAriaLabel).toBe('Upload file')
    expect(getDatePickerLabels(undefined, { today: '\u00a0' }).today).toBe('\u00a0')
    expect(getDatePickerLabels(undefined, { today: '' }).today).toBe('Today')
  })

  it('keeps en-US empty-default opt-out and Signature clearText chain unchanged (invariants)', () => {
    expect(
      getWorkflowTimelineLabels(undefined, { confirmApproveDescription: ' ' })
        .confirmApproveDescription
    ).toBe(' ')
    expect(
      getWorkflowTimelineLabels(undefined, { confirmApproveDescription: '' })
        .confirmApproveDescription
    ).toBe('')
    expect(getSignatureLabels(undefined, { clearText: ' ' }).clearText).toBe(' ')
    expect(getSignatureLabels({ common: { clearText: 'CommonClear' } }).clearText).toBe('Clear')
    expect(getSignatureLabels(undefined, { clearText: '' }).clearText).toBe('Clear')
    expect(getSignatureLabels(undefined, { clearText: 'Erase' }).clearText).toBe('Erase')
  })
})
