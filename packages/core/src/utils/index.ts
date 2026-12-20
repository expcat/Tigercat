/**
 * Core utils barrel.
 *
 * Each public name is exported from one module. `styles/` contributes class
 * strings; reducers and controllers are exported from their own modules.
 * Group folders are source layout, not package subpath exports.
 */

// Re-export all from organized sub-modules
export * from './helpers'
// Built-in registry helpers only. Extended `*Icon` constants stay on
// `@expcat/tigercat-core/icons/registry` so unused glyphs can tree-shake.
export {
  createIconRegistry,
  getIconDefinition,
  iconNames,
  iconRegistry,
  type IconDefinition,
  type IconName,
  type IconRegistry
} from './icons/registry'
export {
  ICON_STROKE_LINECAP,
  ICON_STROKE_LINEJOIN,
  ICON_STROKE_WIDTH,
  SVG_DEFAULT_VIEWBOX_20,
  SVG_DEFAULT_VIEWBOX_24,
  getSvgDefaultAttrs,
  mergeChildSvgAttrs,
  normalizeSvgAttrs,
  resolveIconPaintMode,
  resolveIconSvgAttrs,
  toVueSvgAttrs
} from './svg-attrs'
export * from './a11y'
export * from './i18n'
export * from './styles'
export * from './form-validation'
export {
  addDays,
  addMonths,
  addYears,
  dateInTimeZone,
  formatCalendarDayLabel,
  formatCalendarDayNumber,
  formatDate,
  formatMonthYear,
  getCalendarDays,
  getShortDayNames,
  getShortMonthNames,
  getWeekStartsOn,
  isCalendarUnitValue,
  isDateInRange,
  isSameDay,
  parseDate,
  rotateWeekdayNames,
  toCalendarDate,
  type CalendarSegments,
  type CalendarUnit,
  type DatePickerCalendarCellState,
  type DatePickerCalendarCellStateInput
} from './date-utils'
export * from './time-utils'
export * from './workflow-condition'
export * from './workflow-runtime'
export {
  treeKeyId,
  sameTreeKey,
  createTreeKeyIdSet,
  uniqueTreeKeys,
  type VisibleTreeItem,
  type TreeIndexEntry,
  type TreeIndex,
  buildTreeIndex,
  lookupTreeNode,
  isTreeNodeExpandable,
  type BranchLoadGate,
  gateBranchLoad,
  decideAfterBranchLoad,
  nextLoadToken,
  isCurrentLoadToken,
  type LoadGuardHandle,
  type LoadGuard,
  createLoadGuard,
  nextCheckedFromTreeRow,
  nodeHasChildren,
  getVisibleTreeItems,
  getFirstVisibleChildKey,
  type TreeKeyboardAction,
  getTreeKeyboardAction,
  TREE_INDENT_SLOT_PX,
  treeBaseClasses,
  treeNodeActiveClasses,
  treeNodeIndentClasses,
  treeNodeExpandIconRtlClasses,
  treeNodeIconClasses,
  treeNodeLabelClasses,
  treeNodeLabelMatchedClasses,
  treeLoadingClasses,
  treeEmptyStateClasses,
  treeSearchInputClasses,
  treeDropBeforeClasses,
  treeDropAfterClasses,
  treeDropInsideClasses,
  getTreeNodeClasses,
  getTreeNodeExpandIconClasses,
  type TreeIndentSlot,
  getTreeIndentSlots,
  getTreeIndentSlotClasses,
  getAllKeys,
  findNode,
  getParentKeys,
  isTreeAncestor,
  calculateCheckedState,
  handleNodeCheck,
  resolveOutwardCheckedKeys,
  filterTreeNodes,
  getAutoExpandKeys,
  getTreeVirtualAlignScrollTop,
  alignTreeVirtualScroll,
  treeItemKeyAttr,
  parseTreeKeyId,
  type TreeEdgeScroll,
  createTreeEdgeScroll
} from './tree-utils'
export {
  EMPTY_TREE_DATA,
  EMPTY_TREE_KEYS,
  resolveTreeSelection,
  resolveInitialExpandedKeys,
  reconcileUncontrolledExpandedKeys,
  nextTreeExpandedKeys,
  nextTreeRangeSelection,
  nextTreeSelectedKeys,
  nextTreeCheckedState,
  resolveCheckedInput,
  applyTreeFilter,
  mergeLoadedChildren,
  applyLoadedChildren,
  resolveTreeDropPosition,
  applyTreeDrop,
  type TreeViewInput,
  type TreeRowView,
  type TreeView,
  resolveTreeView,
  applyTreeKeyboard,
  resolveTreeKeyboardAction,
  warnControlledExpandedFilter
} from './tree-controller'
export * from './menu-schema-utils'
export * from './menu-controller'
export {
  type PaginationIdleValidationSchedulerOptions,
  type PaginationIdleValidationScheduler,
  type PaginationPageToken,
  toFiniteInteger,
  normalizePaginationTotal,
  normalizePaginationPageSize,
  getPaginationJumperPage,
  getValidatedPaginationJumperValue,
  createPaginationIdleValidationScheduler,
  getTotalPages,
  getPageRange,
  validateCurrentPage,
  getPageNumbers,
  PAGINATION_FULL_MODE_PAGE_THRESHOLD,
  type PaginationDisplayMode,
  resolvePaginationDisplayMode,
  resolvePaginationAlign,
  getPaginationContainerClasses,
  getPaginationButtonBaseClasses,
  getPaginationButtonActiveClasses,
  paginationEllipsisPages,
  clampPaginationJump,
  type PaginationItemKind,
  getPaginationEllipsisClasses,
  getQuickJumperInputClasses,
  getPageSizeSelectorClasses,
  getSizeTextClasses,
  getTotalTextClasses,
  getQuickJumperPrefixClasses,
  resolvePageSizeOptions,
  getBuiltInPaginationContainerClasses
} from './pagination-utils'
export * from './popup-menu-utils'
export {
  TYPEAHEAD_MATCH_ATTR,
  createTypeaheadHighlight,
  markTypeaheadMatch,
  type TypeaheadHighlight
} from './typeahead-highlight'
export {
  type SectionScrollModel,
  sectionScrollBehavior,
  createSectionScrollModel
} from './section-scroll-utils'
export * from './navigation-menu-controller'
export * from './container-utils'
export { GRID_BREAKPOINT_ORDER, LAYOUT_GRID_CSS, readThemeBreakpointPx } from './layout-grid-styles'

// Motion utilities (animation + transition, consolidated)
export * from './motion'

// Floating UI positioning utilities
export * from './floating'
export * from './anchored-overlay'
export * from './portaled-overlay-lifecycle'

// Development-only warnings
export * from './dev-warn'

// ChatWindow utilities
export * from './chat-window-utils'

// ActivityFeed utilities
export {
  EMPTY_ACTIVITY_ITEMS,
  EMPTY_ACTIVITY_GROUPS,
  activityItemClasses,
  activityItemLayoutClasses,
  activityItemBodyClasses,
  activityItemHeaderClasses,
  activityItemTitleGroupClasses,
  activityItemDescriptionClasses,
  activityItemActionsClasses,
  sortActivityGroups,
  buildActivityGroups,
  resolveActivityCopy,
  toActivityTimelineItems
} from './activity-feed-utils'
export type { ActivityTimelineItem } from './activity-feed-utils'

// NotificationCenter utilities
export {
  EMPTY_NOTIFICATION_ITEMS,
  EMPTY_NOTIFICATION_GROUPS,
  sortNotificationGroups,
  buildNotificationGroups,
  shouldUseNotificationTabs,
  notificationItemKey,
  moveNotificationReadFilter,
  notificationItemsPendingRead
} from './notification-center-utils'

// CommentThread utilities
export {
  EMPTY_COMMENT_NODES,
  buildCommentTree,
  resolveCommentNodes,
  clipCommentTreeDepth,
  getCommentRepliesView,
  nextCommentRevealedCount,
  canSubmitCommentReply,
  commentIdKey,
  commentNodeAcceptsReply,
  formatCommentTreeError,
  resolveCommentLikeState,
  nextCommentLikeState,
  writeCommentLikeOverlay
} from './comment-thread-utils'
export type {
  CommentLikeOverlay,
  CommentLikeState,
  CommentLoadMoreKind,
  CommentRepliesView,
  CommentTreeBuild,
  CommentTreeError,
  CommentTreeErrorCode
} from './comment-thread-utils'

// Composite time helpers
export * from './composite-time-utils'
export * from './composite-list-utils'

// Countdown utilities
export {
  COUNTDOWN_DEFAULT_FORMAT,
  COUNTDOWN_DEFAULT_INTERVAL_MS,
  countdownBaseClasses,
  countdownFormatUsesDayToken,
  countdownPrefixClasses,
  countdownSuffixClasses,
  countdownValueWrapperClasses,
  createCountdownPayload,
  formatCountdown,
  getCountdownDisplayRemaining,
  getCountdownRemaining,
  getCountdownTitleClasses,
  getCountdownValueClasses,
  parseCountdownTimestamp
} from './countdown-utils'

// TaskBoard utilities
export * from './task-board-utils'

// TaskBoard display view-model (filter / hidden / swimlane mapping)
export * from './task-board-view'

// TaskBoard drag controller (unified DnD + touch + keyboard)
export * from './task-board-drag'

// Cascader utilities
export * from './cascader-utils'

// AutoComplete utilities
export * from './auto-complete-utils'

// Signature utilities
export * from './signature-utils'

// NumberKeyboard utilities
export * from './number-keyboard-utils'

// InputOTP utilities
export * from './input-otp-utils'

// TagsInput utilities
export * from './tags-input-utils'

// MaskInput utilities
export * from './mask-input-utils'

// CronEditor utilities
export {
  applyCronFieldMode,
  buildCronFieldValueFromDraft,
  createEmptyCronFieldDraft,
  CRON_FIELD_COUNT,
  cronDraftErrorMessage,
  cronEditorBaseClasses,
  cronEditorErrorClasses,
  cronEditorFieldClasses,
  cronEditorFieldsClasses,
  cronEditorLabelClasses,
  cronFieldMetas,
  cronFieldModes,
  cronFormValue,
  describeCronExpression,
  describeNextCronRun,
  formatCronControlLabel,
  getCronEditorControlClasses,
  getCronExpressionIssue,
  getCronFieldIssue,
  getCronModeLabels,
  getDefaultCronPresets,
  isCronExpressionEmpty,
  isCronFieldCountValid,
  parseOptionalInt,
  seedCronFieldDrafts,
  updateCronExpressionField,
  validateCronDraft,
  validateCronExpressionWithLabels,
  type CronSchedule
} from './cron-editor-utils'

// Picker (Select / AutoComplete / Cascader / ...) shared helpers
export {
  findFirstEnabledIndex,
  findLastEnabledIndex,
  findNextEnabledIndex,
  findNextEnabledIndexCyclic,
  getDisclosureStateAttr,
  getInitialPickerActiveIndex,
  getPickerComboboxAria,
  getPickerListboxAria,
  getPickerNavigationIndex,
  getPickerOptionAria,
  getPickerOptionId,
  getPickerTreeAria,
  isImeCompositionEvent,
  type IsItemDisabled,
  type PickerComboboxAriaOptions,
  type PickerListboxAriaOptions,
  type PickerOptionAriaOptions,
  type PickerTriggerKeyAction
} from './picker-utils'

// Spotlight utilities
export * from './spotlight-utils'

// ScrollSpy utilities
export {
  type FlatScrollSpyItem,
  type ScrollSpyObserverOptions,
  scrollSpyRootClasses,
  scrollSpyStickyClasses,
  scrollSpyListVerticalClasses,
  scrollSpyListHorizontalClasses,
  scrollSpyNestedListClasses,
  scrollSpyItemBaseClasses,
  scrollSpyItemActiveClasses,
  scrollSpyItemDisabledClasses,
  getScrollSpyKeyString,
  sameScrollSpyKey,
  resolveScrollSpyOffset,
  flattenScrollSpyItems,
  getEnabledScrollSpyItems,
  getScrollSpyItemByKey,
  getInitialScrollSpyActiveKey,
  getScrollSpyListClasses,
  getScrollSpyRootClasses,
  getScrollSpyRootStyle,
  getScrollSpyItemClasses,
  createScrollSpyPayload,
  scrollToScrollSpyItem,
  resolveScrollSpyContainer,
  shouldActivateScrollSpyClick,
  activateScrollSpyClick,
  createScrollSpyObserver
} from './scroll-spy-utils'

// Transfer utilities
export * from './transfer-utils'

// TreeSelect utilities
export * from './tree-select-utils'

// Phase 1B/1C utilities (v0.6.0+)
export * from './rate-utils'
export * from './segmented-utils'
export * from './statistic-utils'
export {
  colorPickerBaseClasses,
  getColorPickerTriggerClasses,
  colorPickerTriggerSwatchClasses,
  colorPickerPanelClasses,
  colorPickerInputClasses,
  colorPickerSliderTrackClasses,
  colorPickerHueTrackStyle,
  colorPickerCheckerboardStyle,
  colorPickerSvPlaneClasses,
  colorPickerSvThumbClasses,
  colorPickerPreviewClasses,
  colorPickerValueClasses,
  colorPickerFieldClasses,
  COLOR_PICKER_PRESET_COLUMNS,
  colorPickerClearButtonClasses,
  colorPickerChromeLabelClasses,
  DEFAULT_COLOR_PICKER_HSVA,
  isColorPickerEmpty,
  submittedColorPickerValue,
  hexToRgb,
  rgbToHex,
  rgbToHex8,
  rgbToHsv,
  rgbToHsva,
  hsvToRgb,
  formatColorString,
  formatHsva,
  cssColorFromHsva,
  isValidHex,
  parseColorParts,
  parseColorToHsva,
  describeColorPickerValue,
  resolveColorPickerDrag,
  commitPresetColor,
  hsvaFromSvPointer,
  applyColorPickerHue,
  applyColorPickerAlpha,
  nudgeColorPickerSv,
  getColorPickerSvPlaneStyle,
  getColorPickerAlphaTrackStyle,
  getColorPickerFormatLabel,
  mergeHsvaHue
} from './color-picker-utils'
export type {
  HsvColor,
  HsvaColor,
  RgbColor,
  ParsedColorParts,
  ColorPickerValueDescription,
  ColorPickerDragPhase
} from './color-picker-utils'
export {
  COLOR_SWATCH_CHECK_PATH,
  defaultColorSwatchPalette,
  createDefaultColorSwatchGroups,
  colorSwatchBaseClasses,
  colorSwatchGroupClasses,
  colorSwatchGroupLabelClasses,
  colorSwatchGridClasses,
  getColorSwatchButtonClasses,
  getColorSwatchCheckTone,
  getColorSwatchCheckClasses,
  normalizeColorSwatchGroups,
  flattenColorSwatchGroups,
  normalizeColorSwatchColumns,
  isColorSwatchSelected,
  getColorSwatchPaint,
  getNextColorSwatchIndex
} from './color-swatch-utils'
export type { ColorSwatchCheckTone } from './color-swatch-utils'
export {
  virtualListContainerClasses,
  virtualListInnerClasses,
  resolveScrollportViewport,
  calculateVirtualRange,
  scrollTopForVirtualAlign,
  resolveVirtualListKeyboardIndex,
  readMarginBoxBlockSize,
  getFixedVirtualRange,
  fixedSizeStrategy,
  variableSizeStrategy,
  dynamicSizeStrategy,
  warnFixedRowOverflow
} from './virtual-list-utils'
export {
  appendCalendarEventCountLabel,
  buildCalendarDateCellExtra,
  calendarDateCellBodyClasses,
  calendarDateCellDotClasses,
  calendarDateCellExtraClasses,
  calendarDateCellTitleClasses,
  calendarHeaderClasses,
  calendarNavButtonClasses,
  calendarTitleClasses,
  calendarWeekdayClasses,
  formatCalendarEventCountLabel,
  getCalendarContainerClasses,
  getCalendarDateCellClasses,
  getCalendarDayClasses,
  getCalendarEventDotStyle,
  getCalendarMonthClasses,
  getCalendarWeekGridClasses,
  getCalendarWeekNumberClasses,
  getMonthDays,
  isCalendarMonthDisabled,
  type CalendarDayClassState
} from './calendar-utils'
export * from './calendar-controller'
export * from './caller-clock'
export {
  acceptDatePickerCandidate,
  coerceDatePickerRange,
  coerceDatePickerSingle,
  commitDatePickerDay,
  commitDatePickerToday,
  confirmDatePicker,
  datePickerInvalidReason,
  datePickerMissingEndReason,
  datePickerMissingStartReason,
  datePickerTodayInstant,
  datePickerUnavailableReason,
  emptyDatePickerValue,
  formatDatePickerDisplay,
  formDatePickerValue,
  isDatePickerValueEmpty,
  isSameDatePickerValue,
  isSamePickerDate,
  parseDatePickerShortcut,
  resolveDatePickerDisabled,
  resolveDatePickerError,
  resolveTypedDatePickerCommit,
  serializeDatePickerValue,
  type DatePickerAcceptResult,
  type DatePickerBounds,
  type DatePickerRangeTuple
} from './datepicker-controller'
export {
  acceptTimePickerValue,
  adjacentTimePickerColumn,
  alignTimeToStep,
  applyTimePickerColumn,
  applyTimePickerRangeColumn,
  buildTimePickerColumns,
  clampTimeRange,
  coerceTimePickerRange,
  coerceTimePickerSingle,
  commitTimePickerNow,
  commitTimePickerOk,
  emptyTimePickerValue,
  formatTimePickerDisplay,
  formTimePickerValue,
  isPeriodOptionDisabled,
  isSameTimePickerValue,
  isSecondOptionDisabled,
  isTimePickerDesktopLayout,
  isTimePickerValueEmpty,
  isTimeSlotDisabled,
  parseTimePickerValueString,
  resolveTimePickerError,
  resolveTypedTimePickerCommit,
  seedTimePickerDraft,
  serializeTimePickerValue,
  snapTimeColumnScroll,
  TIME_PICKER_DESKTOP_QUERY,
  timePickerInvalidReason,
  timePickerMissingEndReason,
  timePickerMissingReason,
  timePickerMissingStartReason,
  timePickerUnavailableReason,
  visibleTimePickerColumns,
  type TimePickerAcceptResult,
  type TimePickerColumnModel,
  type TimePickerColumnOption,
  type TimePickerCommitResult,
  type TimePickerConstraints,
  type TimePickerDraft
} from './timepicker-controller'
export * from './mentions-utils'
export * from './qrcode-utils'

// Table v0.6.0 upgrades
export {
  EMPTY_TABLE_RECORDS,
  EMPTY_TABLE_FILTER_RULES,
  EMPTY_TABLE_HIDDEN_KEYS,
  EMPTY_TABLE_SELECTED_KEYS,
  EMPTY_TABLE_FILTERS,
  DEFAULT_TABLE_SORT,
  DEFAULT_TABLE_PAGINATION,
  type TableKeyList,
  mergeTablePagination,
  resolveTableKeyList,
  getNextTableSortState,
  mergeTableFilterValue,
  getNextTableSelectRowKeys,
  getNextTableExpandKeys,
  getNextTableColumnFixed,
  applyTableColumnOrder,
  coerceTableEditValue,
  getTableCellValue,
  commitTableCellEdit,
  resolveTablePaginationTotal,
  shouldSkipTableLocalProcessing,
  applyTableFixedOverrides,
  resolveTableDisplayColumns,
  resolveTableQueryPage,
  resolveTableExportRecords,
  resolveTableSelectLoadedKeys,
  type TableIndexedRow,
  indexTableDataSource,
  type TableViewInput,
  type TableView,
  resolveTableProcessedRows,
  resolveTableView,
  formatW9Label,
  getW9DataLabels,
  nextMultiSort,
  columnHasSpan,
  tableHasSpannedColumns,
  resolveCellSpan,
  virtualizeMiddleColumns,
  getTableColumnRenderEntries,
  getTableColumnSpacerStyle,
  shiftSelectTableKeys,
  selectionAnnouncement,
  toggleCollapsedKey,
  resolveTableKeyboardMode,
  nextGridCell,
  commitValidatedCellEdit,
  formatExportCell,
  resolveFormattedExportRows,
  sumNumericColumn,
  buildSummaryCells,
  cardVirtualWindow,
  reorderByHandle,
  toggleLegendHidden,
  isLegendHidden,
  domainExtentIncludingHidden,
  layoutGroupedOrStackedBars,
  formatChartTimeTick,
  chartReferenceInDomain,
  brushDomain,
  chartSeriesForHitTest,
  structuredTooltipRows,
  separatePieLabels,
  pieOuterRadius,
  radarRatio,
  gaugeShowsPointer,
  heatColorBand,
  heatBandLabel,
  funnelLayerRatios,
  drillInto,
  drillBreadcrumb,
  drillBack,
  drillVisibleNodes,
  layoutWaterfall,
  layoutSankey,
  registerCodeEditorLanguage,
  registeredCodeEditorLanguage,
  findCodeMatches,
  replaceCodeMatches,
  matchBrackets,
  codeEditorLineWindow,
  markdownHeadings,
  lockedPaneScroll,
  htmlToMarkdown,
  slashInsertBlock,
  serializeRichText,
  applyMarkdownShortcut,
  setRichTextImageWidth,
  canEmitFileOpen,
  canEmitFileRename,
  canEmitFileDelete,
  searchFileTree,
  nudgeAnnotationBox,
  scaleAnnotationBox,
  movePolygonVertex,
  pushAnnotationHistory,
  undoAnnotation,
  virtualGridWindow,
  stickyIndexesInWindow,
  scrollOffsetForId,
  appendInfiniteIds,
  dragMoveAnnouncement,
  paginatePrintPreview,
  groupActivityByDate,
  latestActivityAnnouncement,
  commentEditRequest,
  commentDisplayHtml,
  filterAssignees,
  toggleAssignee,
  nextListboxIndex,
  narrowWidgetParams,
  schemaFieldIsReadOnly,
  stableModelSnapshot,
  wizardStepIsDirty,
  ganttDependencyAnchors,
  isGanttMilestone,
  countdownRemainingRatio,
  calendarWeekNumber,
  timelineLabelSide,
  collapseLevelKeys,
  orgVisibleIds,
  findOrgMatch,
  ganttVisibleWindow,
  ganttRowWindow,
  devWarnUnknown,
  type W9DataLabels,
  type TableVirtualStrategy,
  type TableSortLevel,
  type PinnedVirtualColumns,
  type TableColumnRenderEntry,
  type TableKeyboardMode,
  type GridCellMove,
  type TableEditKind,
  type TableEditResult,
  type TableEditFailure,
  type TableExportScopeName,
  type BarSeriesInput,
  type LaidOutGroupedBar,
  type ChartReferenceMark,
  type StructuredTooltipRow,
  type PieLabelBox,
  type PieRadiusMode,
  type RadarIndicatorScale,
  type GaugeDisplay,
  type HeatColorStop,
  type FunnelRatio,
  type DrillNode,
  type LaidOutWaterfallBar,
  type SankeyNodeInput,
  type SankeyLinkInput,
  type LaidOutSankeyNode,
  type LaidOutSankeyLink,
  type LaidOutSankey,
  type CodeLanguageDefinition,
  type CodeMatch,
  type BracketPair,
  type MarkdownHeading,
  type RichTextBlockType,
  type RichTextBlock,
  type FilePermission,
  type FileSearchHit,
  type AnnotationHistoryEntry,
  type PrintPreviewPage,
  type CommentEditRequest,
  type GanttDependencyKind
} from './table-controller'
export * from './table-filter-utils'
export {
  resolveGroupCellValue,
  buildTableGroupBlocks,
  tableGroupHeaderClasses,
  getGroupHeaderCellClasses
} from './table-group-utils'
export type { TableGroupBlock } from './table-group-utils'
export * from './table-resize-utils'

// Form v0.6.0 upgrades
export * from './form-dependency-utils'
export * from './form-history-utils'
export * from './form-control-utils'
export * from './form-controller'
export * from './i18n/w9/form-labels'
export { collapsedTagSummary, formErrorSummary } from './w9-form-enhancements'
export type {
  CaretAnchor,
  CheckedStrategy,
  FormErrorSummaryItem,
  SignatureHistory,
  TextFragment
} from './w9-form-enhancements'
export * from './form-item-value'
export * from './upload-queue-utils'
export * from './upload-controller'

// Responsive utilities
export * from './responsive'
export type { ViewportQueryOptions } from './viewport-utils'
export * from './viewport-floating-utils'
export * from './gesture-utils'

// Drag & Drop utilities (v0.8.0+)
export * from './drag'
export * from './list-reorder'
export * from './fullscreen-utils'

// Splitter utilities (v0.8.0+)
export * from './splitter-utils'

// Resizable utilities (v0.8.0+)
export * from './resizable-utils'

// ScrollArea utilities (v2.1.0+)
export * from './scroll-area-utils'

// CodeEditor utilities (v0.8.0+)
export * from './code-editor-utils'

// CodeEditor highlighter engine (PR-17)
export * from './code-highlighter'

// RichTextEditor utilities (v0.8.0+)
export * from './rich-text-editor-utils'

// MarkdownEditor utilities (v1.6+)
export * from './markdown-editor-utils'

// RichTextEditor engine (PR-17)
export * from './rich-text-engine'

// VirtualTable utilities (v0.8.0+)
export {
  DEFAULT_VIRTUAL_COLUMN_WIDTH,
  EMPTY_VIRTUAL_TABLE_ROWS,
  EMPTY_VIRTUAL_TABLE_COLUMNS,
  virtualTableContainerClasses,
  virtualTableHeaderClasses,
  virtualTableHeaderCellClasses,
  virtualTableRowClasses,
  virtualTableRowHoverClasses,
  virtualTableRowFocusClasses,
  virtualTableRowStripedClasses,
  virtualTableRowSelectedClasses,
  virtualTableFixedCellSelectedClasses,
  virtualTableCellClasses,
  virtualTableBorderedClasses,
  virtualTableEmptyClasses,
  virtualTableLoadingClasses,
  calculateVirtualColumnRange,
  getVirtualTableColumnWidths,
  resolveVirtualTableWidth,
  resolveVirtualTableColumnVirtualization,
  scrollTopToRevealVirtualTableRow,
  resolveVirtualTableRowIdentity,
  resolveVirtualTableRowIdentities,
  nextEnabledRowIndex,
  getVirtualRowKey,
  resolveVirtualTableSelectedKeys,
  isVirtualTableCellControlTarget,
  getNextVirtualTableSelection,
  getVirtualTableContainerClasses,
  getVirtualTableRowClasses,
  getVirtualTableFixedCellStyle,
  getVirtualTableFixedCellClasses,
  getVirtualTableFixedHeaderCellClasses,
  getVirtualTableFixedColumnPosition
} from './virtual-table-utils'
export type {
  VirtualColumnRange,
  VirtualTableRowIdentity,
  VirtualTableFixedInfo,
  VirtualTableFixedCellClassOptions
} from './virtual-table-utils'

// InfiniteScroll utilities (v0.8.0+)
export {
  infiniteScrollContainerFocusClasses,
  infiniteScrollLoaderClasses,
  infiniteScrollEndClasses,
  infiniteScrollSentinelClasses,
  getLogicalInlineScroll,
  infiniteScrollContainerCanAdvance,
  infiniteScrollRootMargin,
  compensateInverseScrollStart,
  shouldLoadMore,
  getInfiniteScrollSentinelStyle,
  getInfiniteScrollChromeClasses,
  type InfiniteScrollObserverOptions,
  createInfiniteScrollObserver,
  createInfiniteScrollFlight,
  getInfiniteScrollContainerClasses
} from './infinite-scroll-utils'

// FileManager utilities (v0.8.0+)
export * from './file-utils'
export * from './file-manager-utils'

// ImageAnnotation utilities (v1.6+)
export {
  imageAnnotationContainerClasses,
  imageAnnotationStageClasses,
  imageAnnotationDrawingClasses,
  IMAGE_ANNOTATION_MAX_STAGE_HEIGHT,
  imageAnnotationImageClasses,
  imageAnnotationOverlayClasses,
  imageAnnotationReadonlyOverlayClasses,
  imageAnnotationFrameClasses,
  imageAnnotationOverlayPreserveAspectRatio,
  imageAnnotationToolbarClasses,
  imageAnnotationToolButtonClasses,
  imageAnnotationDeleteButtonClasses,
  imageAnnotationLabelClasses,
  imageAnnotationShapeClasses,
  defaultImageAnnotationTools,
  IMAGE_ANNOTATION_FREEHAND_MIN_DISTANCE,
  getImageAnnotationToolButtonClasses,
  getImageAnnotationStrokeColor,
  stepImageAnnotationShapeIndex,
  createAnnotationFrameCoalescer,
  clampImageAnnotationUnit,
  clampImageAnnotationPoint,
  getImageAnnotationPointFromClient,
  normalizeImageAnnotationBox,
  shouldCommitImageAnnotationBox,
  createImageAnnotationBox,
  createImageAnnotationPath,
  isImageAnnotationPath,
  isImageAnnotationPathClosed,
  getImageAnnotationPathData,
  getImageAnnotationCenter,
  getImageAnnotationToolTypeLabel,
  getImageAnnotationShapeAriaLabel,
  isImageAnnotationShapeTool,
  resolveImageAnnotationTool,
  createImageAnnotationId,
  getAnnotationDisplaySize,
  getImageAnnotationStageStyle,
  getImageAnnotationFrameStyle,
  getImageAnnotationViewBox,
  getImageAnnotationShapePaint,
  isImageAnnotationShapeTarget,
  startImageAnnotationDraw,
  moveImageAnnotationDraw,
  draftImageAnnotationFromDraw,
  finishImageAnnotationDraw,
  addImageAnnotationPolygonPoint,
  commitImageAnnotationPolygon,
  shouldCommitImageAnnotationPath
} from './image-annotation-utils'
export type {
  ImageAnnotationLabels,
  ImageAnnotationShapePaint,
  ImageAnnotationDrawState
} from './image-annotation-utils'

// OrgChart utilities (v1.6+)
export * from './org-chart-utils'

// Gantt utilities (v1.6+)
export * from './gantt-utils'

// InputGroup utilities (v0.9.0+)
export * from './input-group-utils'

// Repeated press utilities (v0.9.0+)
export * from './repeat-action-utils'

// Group component utilities (v0.9.0+)
export * from './group-utils'

// Chart resize utilities (v0.9.0+)
export * from './chart-resize-utils'
export * from './chart-interaction'

// Chart symbols reach this barrel once, through `styles` → `chart/`.

// PrintLayout utilities (v0.9.0+)
export * from './print-layout-utils'

export * from './image-lightbox'

// Composite shared helpers (FormWizard / CropUpload navigation + file pipeline)
export * from './form-wizard-utils'
export * from './workflow-detail-shell-utils'
export * from './table-toolbar-utils'
export {
  cropUploadTriggerClasses,
  cropUploadTriggerDisabledClasses,
  fileFromCropResult,
  withCropFile,
  createCropUploadSession,
  getCropUploadTriggerClasses
} from './crop-upload-utils'
export type { CropUploadSessionState, CropUploadSession } from './crop-upload-utils'

// AspectRatio utilities (v2.1.0+)
export * from './aspect-ratio-utils'

// Masonry utilities (v2.1.0+)
export * from './masonry-utils'

export * from './compose-classes'
export {
  sanitizeChartSvgTree,
  chartExportBasename,
  serializeChartSvg,
  getChartSvgDataUrl,
  downloadChartSvg,
  downloadChartBlob
} from './chart-export-utils'
export type { ChartExportFormat, ChartDownloadOptions } from './chart-export-utils'
export * from './workflow-field-permissions'

export { resolveConfigDirection, resolveTigerConfig } from './config-provider-utils'
export type { ResolveTigerConfigInput } from './config-provider-utils'

export { createDocumentConfigHandle, readDocumentOwnerLocale } from './document-config'
export type { DocumentConfigHandle, DocumentConfigValues } from './document-config'

export { createRenderOutlet } from './overlay-outlet'
export type { RenderOutlet, RenderOutletItem } from './overlay-outlet'

export { createDismissActionEvent, settleDismissAction } from './confirm-action'

export {
  deriveAccentScale,
  accentScaleCssVars,
  ACCENT_STEP_COUNT,
  NEUTRAL_STEP_COUNT,
  SHADOW_STEP_COUNT
} from './accent-scale'
export type { AccentScale, AccentScaleOptions, RadiusScale } from './accent-scale'
export {
  relativeLuminance,
  contrastRatio,
  assertContrast,
  deriveInteractionStates,
  TEXT_CONTRAST_MIN,
  BOUNDARY_CONTRAST_MIN,
  ContrastError
} from './contrast'
export { colorSchemeInitScript } from './color-scheme-script'
export type { ColorSchemeInitOptions } from './color-scheme-script'
export { partAttrs, stateAttrs, COMPONENT_PARTS } from './part-state'
export type { PartAttrMap, StateAttrMap, ComponentPartName } from './part-state'
export type { RovingFocus, RovingFocusOptions, RovingItem, RovingOrientation } from './roving-focus'
export type { DismissLayer, DismissLayerOptions } from './dismiss-layer'
export { tigerContainer, CONTAINER_BREAKPOINT_NAMES } from './container-breakpoints'
export type { ContainerBreakpointName } from './container-breakpoints'
export { chartStatusChannel, STATUS_CHANNELS, CHART_PALETTE_COUNT } from './status-channel'
export type { StatusChannel } from './status-channel'
export { createExportStream, printExchangeTokens } from './data-export-exchange'
export type { ExportStreamOptions, PrintExchangeTokens } from './data-export-exchange'
export { toggleInplace } from './inplace-utils'
export type { InplaceState, InplaceAction, InplaceActionType } from './inplace-utils'
export type { DismissActionEvent } from './confirm-action'

export {
  FEEDBACK_SCOPE_STACK,
  activateFeedbackScope,
  clearMessages,
  clearNotifications,
  createFeedbackScope,
  createModalQueue,
  destroyAllConfirmModals,
  dismissConfirmModal,
  enqueueConfirmModal,
  enqueueMessage,
  enqueueNotification,
  getActiveFeedbackScope,
  settleConfirmModalOk,
  settleMessage
} from './feedback-scope'
export type {
  ConfirmModalInput,
  ConfirmModalKind,
  FeedbackScope,
  ImperativeModalRecord,
  MessagePromisePhases,
  MessageQueueItem,
  ModalQueue
} from './feedback-scope'
