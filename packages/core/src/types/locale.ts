import type { DatePickerLocalePreset } from './datepicker'
import type { TimePickerLabels } from './timepicker'

export type TigerLocaleDirection = 'ltr' | 'rtl'

export interface TigerLocaleCommon {
  countdownTargetText?: string
  dangerText?: string
  sidebarCollapseText?: string
  sidebarExpandText?: string
  dragMoveText?: string
  okText?: string
  cancelText?: string
  closeText?: string
  loadingText?: string
  emptyText?: string
  /** Default "no more items" text for infinite-scroll end state */
  noMoreText?: string
  /** Default placeholder for in-component search inputs (Select/Tree/Transfer/Cascader…) */
  searchPlaceholder?: string
  /** Default label for clear actions */
  clearText?: string
  /** Imperative Message close-button accessible name */
  closeMessageAriaLabel?: string
  /** Imperative Notification close-button accessible name */
  closeNotificationAriaLabel?: string
  /** Default accessible name for Sidebar (`<aside>`) when none is passed */
  sidebarAriaLabel?: string
  /** Skip link on the outermost layout. Targets the page `main`. */
  skipToContent?: string
  /** Default accessible name for SplitButton chevron / "more" triggers */
  moreOptionsText?: string
  /** Default Popconfirm title when none is passed */
  confirmTitle?: string
  /** Spoken when a top loading bar finishes */
  loadingFinishedText?: string
  /** Spoken when a top loading bar fails */
  loadingFailedText?: string
  /** Notification primary-action button when `onClick` has no label */
  viewText?: string
}

export interface TigerLocaleEmpty {
  noData?: string
  noDataAvailable?: string
  noResults?: string
  error?: string
}

export interface TigerLocaleModal {
  closeAriaLabel?: string
  okText?: string
  cancelText?: string
  /** Accessible name when the dialog has no visible title */
  dialogAriaLabel?: string
}

export interface TigerLocaleDrawer {
  resizeAriaLabel?: string
  closeAriaLabel?: string
  /** Accessible name when the drawer has no visible title */
  dialogAriaLabel?: string
}

export interface TigerLocaleAlert {
  /** Close-button accessible name */
  closeAriaLabel?: string
}

export interface TigerLocaleQRCode {
  scannedText?: string
  ariaLabel?: string
  expiredText?: string
  refreshText?: string
  loadingText?: string
  /** Shown when the value is empty or too long to encode */
  errorText?: string
}

export interface TigerLocaleMarquee {
  /** Accessible name when Marquee is a labeled region */
  ariaLabel?: string
}

export interface TigerLocaleImage {
  galleryListAriaLabel?: string
  galleryOpenAriaLabel?: string
  /** Preview control name. Template: supports {alt} */
  previewAriaLabel?: string
  /** Substituted for {alt} when the image has no alternative text */
  previewFallbackAlt?: string
  /** Accessible name for ImageGroup */
  groupAriaLabel?: string
  /** Visible text when the bitmap fails to load */
  loadErrorText?: string
}

export interface TigerLocaleImageCompare {
  /** Accessible name for the comparison slider handle */
  ariaLabel?: string
  /** Alt text for the starting image */
  beforeAlt?: string
  /** Alt text for the ending image */
  afterAlt?: string
  /** Slider value. Template: supports {percent} */
  valueText?: string
}

export interface TigerLocaleDescriptions {
  /** Glyph appended to labels when `colon` is on */
  colon?: string
}

export interface TigerLocaleList {
  /** Fallback `alt` when a default item has an image avatar but no title */
  avatarAlt?: string
  /** Accessible name for the reorder handle */
  dragHandleAriaLabel?: string
}

export interface TigerLocaleMasonry {
  /** Spoken when shortest-column layout is not source order */
  visualOrderText?: string
}

export interface TigerLocaleScrollArea {
  /** Accessible name when the viewport is a tab stop without a user label */
  ariaLabel?: string
}

export interface TigerLocalePrintLayout {
  /** On-screen page-break indicator */
  pageBreak?: string
}

export interface TigerLocaleTimeline {
  pendingText?: string
  /** Announced when a pending item is replaced or cleared. */
  pendingReplacedText?: string
}

export interface TigerLocaleWorkflowTimeline {
  /** Status tag: waiting / not started */
  pending?: string
  /** Status tag: current step */
  active?: string
  /** Status tag: approved */
  approved?: string
  /** Status tag: rejected */
  rejected?: string
  /** Status tag: canceled / withdrawn */
  canceled?: string
  /** Accessible name for the timeline */
  ariaLabel?: string
  /** Accessible name for the action toolbar */
  actionsAriaLabel?: string
  /** Node kind: start / initiator */
  kindStart?: string
  /** Node kind: approval */
  kindApprove?: string
  /** Node kind: carbon copy */
  kindCc?: string
  /** Node kind: condition branch stub */
  kindCondition?: string
  /** Node kind: end / terminator */
  kindEnd?: string
  /** Sign mode: sequential approval */
  signSequential?: string
  /** Sign mode: all must approve (countersign) */
  signCountersign?: string
  /** Sign mode: any one approval (or-sign) */
  signOrsign?: string
  /** Accessible name for the read-only workflow tree */
  viewerAriaLabel?: string
  /** Current-path highlight label */
  currentPath?: string
  /** Reject rollback-point label */
  rollbackPoint?: string
  /** Return-to node highlight (live instance, not reject) */
  returnTarget?: string
  /** ActionBar confirm title: approve */
  confirmApprove?: string
  /** ActionBar confirm title: reject */
  confirmReject?: string
  /** ActionBar confirm title: cancel / withdraw */
  confirmCancel?: string
  /** ActionBar confirm title: transfer */
  confirmTransfer?: string
  /** ActionBar confirm description: approve. May be empty. */
  confirmApproveDescription?: string
  /** ActionBar confirm description: reject */
  confirmRejectDescription?: string
  /** ActionBar confirm description: cancel / withdraw */
  confirmCancelDescription?: string
  /** ActionBar confirm description: transfer */
  confirmTransferDescription?: string
  /** Optional-comment placeholder */
  commentPlaceholder?: string
  /** Required-comment placeholder / aria copy. Empty submit is blocked. */
  commentRequired?: string
  /** Legend / path: branch that was not taken */
  offPath?: string
  /** Status tag for a terminal CC node */
  ccNotified?: string
  /** Sign-mode hint: countersign */
  signCountersignHint?: string
  /** Sign-mode hint: or-sign */
  signOrsignHint?: string
  /** Or-sign progress: any one person */
  signOrsignAny?: string
  /** Sign-mode hint: sequential */
  signSequentialHint?: string
  /** Accessible name for the Viewer path legend */
  legendAriaLabel?: string
  /** Countersign progress template. Supports {approved} and {total}. */
  actorsProgress?: string
  /** Default action-bar label: approve */
  actionApprove?: string
  /** Default action-bar label: reject */
  actionReject?: string
  /** Default action-bar label: transfer */
  actionTransfer?: string
  /** Default action-bar label: cancel / withdraw */
  actionCancel?: string
  /** Default action-bar label: comment */
  actionComment?: string
  /** Default action-bar label: add-sign */
  actionAddsign?: string
  /** Default action-bar label: return to a prior node */
  actionReturn?: string
  /** Default action-bar label: request changes (return to start, direct resume) */
  actionRequestChanges?: string
  /** Add-sign position: before the current node */
  addsignBefore?: string
  /** Add-sign position: after the current node */
  addsignAfter?: string
  /** Tag on a temporary add-sign node */
  addsignTag?: string
  /** Parked after-add-sign waiting to be applied. Supports {names} and {comment}. */
  pendingAfterAddsign?: string
  /** ActionBar confirm title: add-sign */
  confirmAddsign?: string
  /** ActionBar confirm description: add-sign */
  confirmAddsignDescription?: string
  /** ActionBar confirm title: return */
  confirmReturn?: string
  /** ActionBar confirm description: return */
  confirmReturnDescription?: string
  /** ActionBar confirm title: request changes */
  confirmRequestChanges?: string
  /** ActionBar confirm description: request changes */
  confirmRequestChangesDescription?: string
  /** Return-target picker heading */
  returnPickerTitle?: string
  /** Return button disabled: no eligible node */
  returnNoTargets?: string
  /** Resume after return: redo every node from the target */
  returnResumeResequence?: string
  /** Resume after return: jump back to the returner */
  returnResumeDirect?: string
  /** Field permission: editable */
  fieldEditable?: string
  /** Field permission: read-only */
  fieldReadonly?: string
  /** Field permission: hidden */
  fieldHidden?: string
  /** Advanced: manual approval */
  autoDecideManual?: string
  /** Advanced: auto-approve the node */
  autoDecideAutoPass?: string
  /** Advanced: auto-reject the instance */
  autoDecideAutoReject?: string
  /** Empty approver: skip and pass */
  emptyApproverSkipPass?: string
  /** Empty approver: pause */
  emptyApproverPause?: string
  /** Empty approver: transfer to admin */
  emptyApproverTransferAdmin?: string
  /** Empty approver: transfer to a designated user */
  emptyApproverTransferUser?: string
  /** Overflow menu trigger */
  moreActions?: string
  /** Task waiting on a before-addsign node */
  taskBlocked?: string
  /** Intercept copy when commentRequired is set and the comment is empty */
  commentRequiredBlock?: string
  /** Confirm blocked: transfer / add-sign needs a chosen assignee */
  assigneeRequired?: string
}

export interface TigerLocaleWorkflowDesigner {
  /** Accessible name for the designer region */
  ariaLabel?: string
  /** Add a sibling step to the current list */
  addStep?: string
  /** Add a child under this step */
  addChild?: string
  /** Remove this step */
  removeStep?: string
  /** Move this step up among siblings */
  moveUp?: string
  /** Move this step down among siblings */
  moveDown?: string
  /** Title field label */
  titleLabel?: string
  /** Title field placeholder */
  titlePlaceholder?: string
  /** Kind field label */
  kindLabel?: string
  /** Sign-mode field label */
  signModeLabel?: string
  /** Actor field label */
  actorLabel?: string
  /** Actor field placeholder */
  actorPlaceholder?: string
  /** Empty / invalid subpath copy */
  subpathEmpty?: string
  /** Insert a sibling after the current node */
  insertSibling?: string
  /** Accessible name for the selected-node editor */
  editPanelAriaLabel?: string
  /** Approver list field label */
  actorsLabel?: string
  /** Add an approver to the list */
  addActor?: string
  /** Remove an approver from the list */
  removeActor?: string
  /** Empty-root hint that points at sibling insert */
  emptyHint?: string
  /** Inspector tab: approvers */
  tabApprovers?: string
  /** Inspector tab: action buttons */
  tabButtons?: string
  /** Inspector tab: form field permissions */
  tabFieldPermissions?: string
  /** Inspector tab: advanced */
  tabAdvanced?: string
  /** Duplicate this node as a sibling */
  copyStep?: string
  /** Accessible name for the insert palette */
  paletteAriaLabel?: string
  /** Inspector empty state when no node is selected */
  inspectorEmpty?: string
  /** Accessible name for the publish-validation list */
  validationAriaLabel?: string
  /** Missing start node */
  validationMissingStart?: string
  /** Missing end node */
  validationMissingEnd?: string
  /** Approve node has no resolvable approvers */
  validationEmptyApprovers?: string
  /** Condition node has no branches */
  validationMissingBranches?: string
  /** Every buttonPolicy row is disabled */
  validationButtonsAllDisabled?: string
  /** Duplicate node key */
  validationDuplicateKey?: string
  /** Publish action. Disabled while blocking issues remain. */
  publishText?: string
  /** Accessible name for a branch operator select */
  branchOperatorLabel?: string
  /** Approver source strategy */
  sourceLabel?: string
  /** Specified members */
  sourceFixed?: string
  /** Submitter themself */
  sourceSelf?: string
  /** Submitter picks at start */
  sourceStarterPick?: string
  /** Role key */
  sourceRole?: string
  /** Group key */
  sourceGroup?: string
  /** Department leader */
  sourceDeptLeader?: string
  /** Manager chain */
  sourceManagerChain?: string
  /** Reference key for role / group */
  sourceKeyLabel?: string
  /** Placeholder for a reference key */
  sourceKeyPlaceholder?: string
  /** Department-leader level */
  sourceLevelLabel?: string
  /** Manager-chain depth */
  sourceUpToLabel?: string
  /** Starter-pick allows multiple people */
  sourceMultiple?: string
  /** Empty-approver policy */
  emptyApproverLabel?: string
  /** Placeholder for a member id */
  actorIdPlaceholder?: string
  /** Button row: enabled */
  buttonEnabled?: string
  /** Button row: display name */
  buttonDisplayName?: string
  /** Button row: comment required */
  buttonCommentRequired?: string
  /** Button row: bar vs more */
  buttonPlacement?: string
  /** Placement: action bar */
  buttonPlacementBar?: string
  /** Placement: overflow menu */
  buttonPlacementMore?: string
  /** Add-sign before / after */
  addsignPositions?: string
  /** Field-permissions empty copy */
  fieldPermissionsEmpty?: string
  /** Select-all column header */
  fieldPermissionAll?: string
  /** Timeout action */
  timeoutActionLabel?: string
  /** Timeout duration display string */
  timeoutDurationLabel?: string
  /** Timeout action: remind */
  timeoutRemind?: string
  /** Auto-approve / auto-reject */
  autoDecideLabel?: string
  /** Add a condition branch */
  addBranch?: string
  /** Remove a condition branch */
  removeBranch?: string
  /** Branch display name */
  branchLabel?: string
  /** Branch expression stub */
  branchExpression?: string
  /** Expression placeholder */
  branchExpressionPlaceholder?: string
  /** Tab disabled for this kind */
  tabNotApplicable?: string
  /** Publish blocked summary */
  publishBlocked?: string
}

export interface TigerLocaleProgress {
  /** Accessible name for the progress widget (does not include the current value) */
  ariaLabel?: string
}

export interface TigerLocaleSplitter {
  expandText?: string
  collapseText?: string
  /** Accessible name for a gutter. Template: supports {index} (1-based) */
  gutterAriaLabel?: string
}

export interface TigerLocaleResizable {
  /** Accessible name for an edge handle. Template: supports {handle} */
  handleAriaLabel?: string
}

export interface TigerLocaleUpload {
  selectDirectoryText?: string
  /** Drag area aria-label */
  dragAreaAriaLabel?: string
  /** Upload button aria-label (non-drag mode) */
  buttonAriaLabel?: string

  /** Main drag-area instruction (emphasized part) */
  clickToUploadText?: string
  /** Secondary drag-area instruction */
  dragAndDropText?: string

  /** Template: supports {accept} */
  acceptInfoText?: string
  /** Template: supports {maxSize} */
  maxSizeInfoText?: string

  /** Default non-drag button text */
  selectFileText?: string

  /** File list aria-label */
  uploadedFilesAriaLabel?: string

  /** Status aria-labels */
  successAriaLabel?: string
  errorAriaLabel?: string
  uploadingAriaLabel?: string

  /** Visible queued status */
  queuedStatusText?: string

  /** Templates: support {fileName} */
  removeFileAriaLabel?: string
  previewFileAriaLabel?: string
  retryFileAriaLabel?: string

  /** Notice when a single-file upload keeps only the first file */
  singleFileText?: string
}

export interface TigerLocalePagination {
  /** Total text template: supports {total}, {start}, {end} */
  totalText?: string
  /** Items per page option suffix */
  itemsPerPageText?: string
  /** Accessible name for the page-size control */
  pageSizeAriaLabel?: string
  /** Quick jumper label */
  jumpToText?: string
  /** Accessible name for the ellipsis page jumper */
  jumpToPageAriaLabel?: string
  /** Page text (after number) */
  pageText?: string
  /** Previous page button aria-label */
  prevPageAriaLabel?: string
  /** Next page button aria-label */
  nextPageAriaLabel?: string
  /** Page button aria-label template: supports {page} */
  pageAriaLabel?: string
  /** Simple pagination page indicator template: supports {current}, {total} */
  pageIndicatorText?: string
  /** Default pagination landmark name */
  paginationAriaLabel?: string
}

export interface TigerLocaleTable {
  summaryText?: string
  filterApplyText?: string
  columnDragAriaLabel?: string
  exportPageText?: string
  exportSelectedText?: string
  exportAllText?: string
  emptyText?: string
  loadingText?: string
  expandText?: string
  collapseText?: string
  /** Current page only. Loaded-row select-all is `selectLoadedText`. */
  selectAllText?: string
  /** Select every loaded row. Remote mode only emits an event. */
  selectLoadedText?: string
  /** Accessible name for `<table>` when the caller omits one. */
  tableAriaLabel?: string
  /** Template: supports {row} */
  selectRowAriaLabel?: string
  /** Template: supports {column} */
  sortByText?: string
  clearSortText?: string
  toolbarAriaLabel?: string
  searchPlaceholder?: string
  searchButtonText?: string
  selectedText?: string
  selectedItemsText?: string
  /** Column-settings panel title / trigger label */
  columnSettingsText?: string
  /** Aria label for the column-settings trigger button */
  columnSettingsAriaLabel?: string
  /** Lock-column button aria-label. Template: supports {column} */
  lockColumnAriaLabel?: string
  /** Unlock-column button aria-label. Template: supports {column} */
  unlockColumnAriaLabel?: string
  allText?: string
  filterPlaceholder?: string
  exportCsvText?: string
  exportCsvAriaLabel?: string
  /** Template: supports {count} */
  selectionCountText?: string
  /** Template: supports {column} and {direction} */
  sortAnnouncementText?: string
  sortAscendingText?: string
  sortDescendingText?: string
  sortNoneText?: string
  /** Template: supports {row} */
  dragRowAriaLabel?: string
  expandRowAriaLabel?: string
  collapseRowAriaLabel?: string
  /** Accessible name for the card-layout sort Select */
  sortMenuAriaLabel?: string
  /** Template: supports {column} */
  filterColumnAriaLabel?: string
  /** Template: supports {key} and {count} */
  groupHeaderText?: string
  /** Query-area reset button */
  resetText?: string
}

export interface TigerLocaleDataExport {
  /** Trigger button text when multiple formats are offered */
  triggerText?: string
  /** Aria label for the export trigger when it has no visible text */
  triggerAriaLabel?: string
  /** Button/menu-item text for xlsx export */
  xlsxText?: string
  /** Button/menu-item text for markdown export */
  markdownText?: string
  /** Button/menu-item text for csv export */
  csvText?: string
  /** Trigger text while an export is running */
  exportingText?: string
  /** Visible error when serialization or download fails */
  errorText?: string
}

export interface TigerLocaleFormWizard {
  leaveStepTitle?: string
  leaveStepMessage?: string
  stayText?: string
  leaveText?: string
  prevText?: string
  nextText?: string
  finishText?: string
  /** Accessible name for the wizard group */
  ariaLabel?: string
  /** Header label for a skipped step */
  skippedText?: string
}

export interface TigerLocaleSchemaForm {
  /** Submit action text */
  submitText?: string
  /** Reset action text */
  resetText?: string
  /** Accessible name for the schema form */
  ariaLabel?: string
}

export interface TigerLocaleTour {
  prevText?: string
  nextText?: string
  finishText?: string
  closeAriaLabel?: string
  dialogAriaLabel?: string
  loadErrorText?: string
}

export interface TigerLocaleCalendar {
  weekNumberText?: string
  previousMonth?: string
  nextMonth?: string
  previousYear?: string
  nextYear?: string
  /** `{n}` is replaced with the event count for the date-cell aria-label. */
  eventCountText?: string
  /** Title button name while the month grid is showing. */
  switchToYear?: string
  /** Title button name while the year grid is showing. */
  switchToMonth?: string
}

export interface TigerLocaleFullscreen {
  enterAriaLabel?: string
  exitAriaLabel?: string
}

export interface TigerLocaleFileManager {
  downloadText?: string
  newFolderText?: string
  previewText?: string
  renameText?: string
  deleteText?: string
  uploadText?: string
  rootText?: string
  pathAriaLabel?: string
  listboxAriaLabel?: string
  searchAriaLabel?: string
  emptyText?: string
  /** Result count. Template: supports {count} */
  resultCountText?: string
}

export interface TigerLocaleImageViewer {
  flipHorizontalAriaLabel?: string
  downloadAriaLabel?: string
  originalSizeAriaLabel?: string
  dialogAriaLabel?: string
  previewDialogAriaLabel?: string
  closeAriaLabel?: string
  closePreviewAriaLabel?: string
  previousImageAriaLabel?: string
  nextImageAriaLabel?: string
  zoomOutAriaLabel?: string
  resetAriaLabel?: string
  zoomInAriaLabel?: string
  rotateLeftAriaLabel?: string
  rotateRightAriaLabel?: string
  /** Template for the current bitmap when the item has no `alt`. Uses `{index}` and `{total}`. */
  previewImageAriaLabel?: string
}

export interface TigerLocaleImageEditor {
  cropAspectAriaLabel?: string
  cropFreeText?: string
  cropRotateText?: string
  cropFlipText?: string
  cropCircleText?: string
  selectImageText?: string
  selectImageAriaLabel?: string
  cropModalTitle?: string
  cropCancelText?: string
  cropConfirmText?: string
  cropperDialogAriaLabel?: string
  imageToCropAriaLabel?: string
  moveCropAreaAriaLabel?: string
  resizeCropAreaAriaLabel?: string
  resizeHandleNw?: string
  resizeHandleN?: string
  resizeHandleNe?: string
  resizeHandleE?: string
  resizeHandleSe?: string
  resizeHandleS?: string
  resizeHandleSw?: string
  resizeHandleW?: string
  /** Live announcement of the crop box. Template: supports {width} and {height} */
  cropSizeText?: string
  loadingCropImageAriaLabel?: string
  loadErrorAriaLabel?: string
  /** Template: supports {maxSize} */
  fileTooLargeText?: string
  fileTypeRejectedText?: string
  annotationToolbarAriaLabel?: string
  annotationEditorAriaLabel?: string
  annotationCanvasAriaLabel?: string
  loadingAnnotationImageAriaLabel?: string
  loadAnnotationErrorAriaLabel?: string
  defaultAnnotationAlt?: string
  annotationShapeAriaLabel?: string
  annotationLabeledShapeAriaLabel?: string
  selectToolText?: string
  rectangleToolText?: string
  ellipseToolText?: string
  polygonToolText?: string
  freehandToolText?: string
  deleteText?: string
  /** Visible sentence when the annotation image fails to load */
  annotationLoadFailedText?: string
  /** Retry control after a failed annotation image load */
  annotationRetryText?: string
  /** Announced when a shape is smaller than `minSize` */
  annotationTooSmallText?: string
  /** Announced when a polygon has fewer than 3 points */
  annotationPolygonIncompleteText?: string
}

export interface TigerLocaleStatus {
  tagCloseAriaLabel?: string
  badgeLabel?: string
  badgeCountLabel?: string
}

export type TigerLocaleTimePicker = Partial<TimePickerLabels>

export interface TigerLocaleTaskBoard {
  /** Placeholder shown inside an empty column */
  emptyColumnText?: string
  /** Label for the add-card button */
  addCardText?: string
  /** Label for the add-column button */
  addColumnText?: string
  /** Title used when inserting a default card */
  newCardTitle?: string
  /** Title used when inserting a default column */
  newColumnTitle?: string
  /** Label for cards that match no swimlane */
  unassignedSwimlaneText?: string
  /** Template: supports {limit} */
  wipLimitText?: string
  /** Aria hint for draggable items */
  dragHintText?: string
  /** Aria label for the board root region */
  boardAriaLabel?: string
  /**
   * Grab announcement. Supports {card}, {from}, {to}, {position}, {count}.
   */
  grabAnnouncementText?: string
  /** Column grab announcement. Supports {column}, {position}, {count}. */
  columnGrabAnnouncementText?: string
}

export interface TigerLocaleChatWindow {
  emptyText?: string
  sendText?: string
  placeholder?: string
  sendingText?: string
  sentText?: string
  failedText?: string
  /** Accessible name for the message log */
  messageListAriaLabel?: string
}

export interface TigerLocaleCode {
  wrapLabel?: string
  nowrapLabel?: string
  languageLabel?: string
  copyLabel?: string
  copiedLabel?: string
  copyFailedLabel?: string
  /** Accessible name for a scrollable code block */
  scrollLabel?: string
}

export interface TigerLocaleText {
  copyLabel?: string
  copiedLabel?: string
  copyFailedLabel?: string
}

export interface TigerLocaleWatermark {
  /** Visible text when the watermark image fails to load */
  imageErrorText?: string
}

export interface TigerLocaleSegmented {
  /** Accessible name for the radio group */
  ariaLabel?: string
}

export interface TigerLocaleCommentThread {
  emptyText?: string
  replyPlaceholder?: string
  replyButtonText?: string
  cancelReplyText?: string
  likeText?: string
  likedText?: string
  replyText?: string
  moreText?: string
  loadMoreText?: string
  collapseRepliesText?: string
  /** Template: supports {count} and English {plural} */
  expandRepliesText?: string
  /** Accessible name for the comment feed */
  listAriaLabel?: string
  /** Submit control in the reply composer. Distinct from `replyText`. */
  replySubmitText?: string
  /** Local remaining replies. Template: supports {count} */
  remainingRepliesText?: string
  /** Shown when `maxDepth` has clipped nested replies */
  maxDepthReachedText?: string
  /** Duplicate id error. Supports {id}. */
  duplicateIdText?: string
  /** Cycle error. Supports {id}. */
  cycleText?: string
  /** Edit control shown when editable is on. */
  editText?: string
  /** Delete control shown when editable is on. */
  deleteText?: string
}

export interface TigerLocaleActivityFeed {
  emptyText?: string
  loadingText?: string
  /** Accessible name for the activity feed */
  listAriaLabel?: string
  /** Fallback group title when `groupBy` returns an empty key */
  otherGroupTitle?: string
  /** Polite announcement for a new item. Supports {title}. */
  newItemText?: string
  /** Failure explanation shown with the load-error retry control. */
  loadErrorText?: string
  /** Retry control after a failed page load. */
  retryText?: string
  /** Page control shown when groupByDate is on. */
  nextText?: string
}

export interface TigerLocaleNotificationCenter {
  title?: string
  emptyText?: string
  loadingText?: string
  allLabel?: string
  unreadLabel?: string
  readLabel?: string
  markAllReadText?: string
  viewAllText?: string
  markReadText?: string
  markUnreadText?: string
  /** Fallback tab title when `groupBy` returns an empty key */
  defaultGroupTitle?: string
  /** Unread badge accessible name. Template: supports {count} */
  unreadCountText?: string
  /** Accessible name for the read-state radiogroup */
  filterAriaLabel?: string
  /** Polite announcement after marking items read. Supports {count}. */
  markedReadText?: string
  /** Polite announcement after marking items unread. Supports {count}. */
  markedUnreadText?: string
  /** Polite announcement for a new item. Supports {title}. */
  newItemText?: string
}

export interface TigerLocaleWorkflowDetailShell {
  /** Accessible name for the detail region */
  ariaLabel?: string
  /** Visible title when the shell does not receive a custom header title */
  title?: string
}

export interface TigerLocaleSelect {
  maxCountText?: string
  collapsedTagsText?: string
  selectAllText?: string
  invalidValueText?: string
  /** Mobile dropdown completion action text */
  doneText?: string
  /** Trigger placeholder when no option is selected */
  placeholder?: string
  /** Empty options list / no-match copy */
  emptyText?: string
  /** Search input placeholder */
  searchPlaceholder?: string
  /** Clear-selection control accessible name */
  clearAriaLabel?: string
  /** Creatable row sentence. Template: supports {label} */
  createOptionLabel?: string
  /** Overflow count after maxTagCount. Template: supports {count} */
  moreCountText?: string
  /** Remote-loading copy shown in the panel */
  loadingText?: string
}

/**
 * Cascader column copy. Not part of Select — flat Select must not read these.
 */
export interface TigerLocaleCascader {
  /** Column accessible name. Template: supports {level} */
  levelLabel?: string
  /** Small-screen drill-down back control */
  backText?: string
  /** Expand-parent control accessible name */
  expandAriaLabel?: string
  /** Collapse-parent control accessible name */
  collapseAriaLabel?: string
}

/**
 * TreeSelect trigger copy. Same four strings as Cascader, kept off Select.
 */
export interface TigerLocaleTreeSelect {
  /** Column accessible name. Template: supports {level} */
  levelLabel?: string
  /** Small-screen drill-down back control */
  backText?: string
  /** Expand-parent control accessible name */
  expandAriaLabel?: string
  /** Collapse-parent control accessible name */
  collapseAriaLabel?: string
}

export interface TigerLocaleColorPicker {
  eyedropperText?: string
  recentColorsText?: string
  invalidValueText?: string
  /** Trigger aria-label / title. Default "Pick color". */
  trigger?: string
  /** Panel heading and dialog accessible name */
  panelTitle?: string
  /** Clear-color action text */
  clear?: string
  /** Hue slider label */
  hue?: string
  /** Saturation / brightness plane */
  saturation?: string
  brightness?: string
  /** Alpha slider label */
  alpha?: string
  /** Color value input aria-label */
  value?: string
  /** Preview swatch (decorative; not exposed as a name) */
  preview?: string
  /** Preset swatch aria-label. Template: supports {color} */
  selectPreset?: string
  /** Small-screen Done button */
  done?: string
  formatHex?: string
  formatRgb?: string
  formatHsl?: string
  /** ColorSwatch radiogroup name */
  swatches?: string
  /** Default ColorSwatch group names */
  primaryGroup?: string
  accentGroup?: string
}

export interface TigerLocaleTabs {
  /** Overflow menu trigger text */
  moreTabs?: string
  addTabAriaLabel?: string
  /** Template: supports {label} */
  closeTabAriaLabel?: string
  /** Default tablist accessible name when none is passed */
  tablistAriaLabel?: string
}

export interface TigerLocaleBreadcrumb {
  /** Default breadcrumb landmark name */
  ariaLabel?: string
  /** Ellipsis button that expands collapsed items */
  expandAriaLabel?: string
}

export interface TigerLocalePageHeader {
  /** Default back-control accessible name */
  backAriaLabel?: string
}

export interface TigerLocaleBackTop {
  /** Default BackTop button accessible name when there is no visible text */
  ariaLabel?: string
}

export interface TigerLocaleAnchor {
  /** Default Anchor landmark name */
  ariaLabel?: string
}

export interface TigerLocaleFloatButton {
  /** Default accessible name for an icon-only FloatButton */
  ariaLabel?: string
}

export interface TigerLocaleSpotlight {
  /** Default command-palette dialog title */
  title?: string
  /** Default search-field placeholder */
  placeholder?: string
}

export interface TigerLocaleScrollSpy {
  /** Default ScrollSpy landmark name */
  ariaLabel?: string
}

export interface TigerLocaleSteps {
  /** Default steps list accessible name */
  ariaLabel?: string
  waitStatus?: string
  processStatus?: string
  finishStatus?: string
  errorStatus?: string
}

export interface TigerLocaleRate {
  ariaLabel?: string
  /** Template: supports {value} */
  valueText?: string
}

export interface TigerLocaleAvatarGroup {
  overflowListAriaLabel?: string
  ariaLabel?: string
  /** Template: supports {count} */
  overflowAriaLabel?: string
}

export interface TigerLocaleCarousel {
  /** Used only when the caller names the carousel; omitted name is not a landmark. */
  ariaLabel?: string
  roleDescription?: string
  slideRoleDescription?: string
  navigationAriaLabel?: string
  previousSlideAriaLabel?: string
  nextSlideAriaLabel?: string
  pauseAriaLabel?: string
  playAriaLabel?: string
  /** Template: supports {index} */
  goToSlideAriaLabel?: string
  /** Template: supports {index} and {total} */
  slideAriaLabel?: string
}

export interface TigerLocaleTransfer {
  pageText?: string
  hiddenSelectedText?: string
  sourceTitle?: string
  targetTitle?: string
  /** Template: supports {title} */
  searchAriaLabel?: string
  /** Template: supports {title} */
  itemsAriaLabel?: string
  moveToTargetAriaLabel?: string
  moveToSourceAriaLabel?: string
  /** Template: supports {title} */
  selectAllAriaLabel?: string
}

export interface TigerLocaleChart {
  exportText?: string
  legendAriaLabel?: string
  /** Template: supports {index}, {x}, {y} */
  pointAriaLabel?: string
  /** Template: supports {index} */
  seriesName?: string
  /** Template: supports {index} */
  sliceName?: string
  /** Template: supports {label}, {value}, {percent} */
  sliceAriaLabel?: string
  /** Template: supports {index} */
  stageName?: string
  /** Template: supports {percent}; conversion relative to the first stage. */
  funnelFirstRate?: string
  /** Template: supports {percent}; conversion relative to the previous stage. */
  funnelPreviousRate?: string
  /** Template: supports {x}, {y}, {value} */
  heatmapTooltip?: string
  /** Template: supports {label}, {value}, {percent} */
  treemapTooltip?: string
  /** Template: supports {label}, {value}, {percent} */
  sunburstTooltip?: string
  orgChartAriaLabel?: string
  ganttAriaLabel?: string
  /** Template: supports {label}, {start}, {end}, {progress} */
  ganttTaskAriaLabel?: string
  ganttTodayAriaLabel?: string
  ganttUnknownDate?: string
  chartAriaLabel?: string
  lineChartAriaLabel?: string
  areaChartAriaLabel?: string
  barChartAriaLabel?: string
  scatterChartAriaLabel?: string
  pieChartAriaLabel?: string
  radarChartAriaLabel?: string
  heatmapChartAriaLabel?: string
  /** Template: supports {rows}, {columns} */
  heatmapSummary?: string
  funnelChartAriaLabel?: string
  sunburstChartAriaLabel?: string
  treemapChartAriaLabel?: string
  gaugeChartAriaLabel?: string
  waterfallChartAriaLabel?: string
}

export interface TigerLocaleCodeEditor {
  findText?: string
  replaceText?: string
  bracketMatchText?: string
  replaceAllText?: string
  editorAriaLabel?: string
}

export interface TigerLocaleMarkdownEditor {
  contentsText?: string
  formattingToolbarAriaLabel?: string
  modeToolbarAriaLabel?: string
  editorAriaLabel?: string
  previewAriaLabel?: string
  editModeLabel?: string
  splitModeLabel?: string
  previewModeLabel?: string
  /** Narrow split view: show the editor */
  showEditorText?: string
  /** Narrow split view: show the preview */
  showPreviewText?: string
  bold?: string
  italic?: string
  strikethrough?: string
  heading?: string
  blockquote?: string
  unorderedList?: string
  orderedList?: string
  inlineCode?: string
  codeBlock?: string
  link?: string
  image?: string
  table?: string
  horizontalRule?: string
  placeholderStrong?: string
  placeholderEmphasis?: string
  placeholderDeleted?: string
  placeholderCode?: string
  placeholderHeading?: string
  placeholderQuote?: string
  placeholderListItem?: string
  placeholderLinkText?: string
  placeholderImageAlt?: string
  placeholderTable?: string
}

export interface TigerLocaleRichTextEditor {
  previewText?: string
  tableText?: string
  insertTableText?: string
  insertImageText?: string
  formattingToolbarAriaLabel?: string
  editorAriaLabel?: string
  bold?: string
  italic?: string
  underline?: string
  strikethrough?: string
  heading1?: string
  heading2?: string
  heading3?: string
  bulletList?: string
  orderedList?: string
  blockquote?: string
  codeBlock?: string
  link?: string
  image?: string
  horizontalRule?: string
  undo?: string
  redo?: string
  clear?: string
  linkPrompt?: string
  imagePrompt?: string
  /** Live announcement when an image paste is rejected. */
  imageRejected?: string
}

export interface TigerLocaleCronEditor {
  summaryEveryMinute?: string
  summaryEveryHour?: string
  summaryEveryMonth?: string
  summarySentence?: string
  summaryField?: string
  summaryEveryDay?: string
  summaryStep?: string
  summaryRangeStep?: string
  summaryOr?: string
  nextRunText?: string
  ariaLabel?: string
  expressionAriaLabel?: string
  presetAriaLabel?: string
  presetPlaceholder?: string
  everyMinutePreset?: string
  hourlyPreset?: string
  dailyPreset?: string
  weeklyPreset?: string
  monthlyPreset?: string
  minuteLabel?: string
  hourLabel?: string
  dayOfMonthLabel?: string
  monthLabel?: string
  dayOfWeekLabel?: string
  modeAnyLabel?: string
  modeEveryLabel?: string
  modeSpecificLabel?: string
  modeRangeLabel?: string
  modeCustomLabel?: string
  modeAriaLabel?: string
  stepAriaLabel?: string
  valueAriaLabel?: string
  rangeStartAriaLabel?: string
  rangeEndAriaLabel?: string
  customValueAriaLabel?: string
  expressionFieldsError?: string
  fieldRequiredError?: string
  invalidStepError?: string
  stepRangeError?: string
  fieldRangeError?: string
  rangeOrderError?: string
  invalidFieldError?: string
  fieldIntegerError?: string
  dateCombinationError?: string
}

/**
 * Built-in form-validation messages.
 *
 * Used by `validateRule`/`validateField`/`validateForm` to localize the
 * default error messages. A per-rule `message` always takes precedence over
 * these. Range messages support `{min}` / `{max}` placeholders.
 */
export interface TigerLocaleFormValidation {
  errorSummary?: string
  /** Required-field message */
  required?: string
  /** Type errors */
  typeString?: string
  typeNumber?: string
  typeBoolean?: string
  typeArray?: string
  typeObject?: string
  /** Preset type errors */
  email?: string
  phone?: string
  url?: string
  date?: string
  idCard?: string
  /** Range errors — template: supports {min} */
  minLength?: string
  /** Template: supports {max} */
  maxLength?: string
  /** Template: supports {min} */
  minValue?: string
  /** Template: supports {max} */
  maxValue?: string
  /** Template: supports {min} */
  minItems?: string
  /** Template: supports {max} */
  maxItems?: string
  /** Pattern mismatch message */
  patternMismatch?: string
  /** Custom validator returned false */
  validatorFailed?: string
  /** Custom validator threw */
  validatorError?: string
}

/**
 * InputOTP labels.
 * @since 2.1.0
 */
export interface TigerLocaleInputOTP {
  /** Accessible label for the slot group */
  groupLabel?: string
  /** Per-slot aria-label — template: supports {index} (1-based) and {total} */
  slotLabel?: string
}

/**
 * TagsInput labels.
 * @since 2.1.0
 */
export interface TigerLocaleTagsInput {
  rejectedText?: string
  /** Remove-tag button aria-label — template: supports {tag} */
  removeTagLabel?: string
  /** Clear-all button aria-label */
  clearAllLabel?: string
  /** Spoken when a duplicate tag is rejected */
  duplicateText?: string
  /** Spoken when another tag would pass the limit */
  limitText?: string
}

/** Input trailing-button labels. */
export interface TigerLocaleInputLabels {
  clearAriaLabel?: string
  showPasswordAriaLabel?: string
  hidePasswordAriaLabel?: string
}

/** InputNumber spinbutton and step-button labels. */
export interface TigerLocaleInputNumber {
  incrementAriaLabel?: string
  decrementAriaLabel?: string
  /** Spoken value when the field is empty */
  emptyAriaValueText?: string
}

/** Slider thumb names. */
export interface TigerLocaleSlider {
  valueText?: string
  /** Default accessible name when none is passed */
  ariaLabel?: string
  /** Range thumb name for the lower value */
  minAriaLabel?: string
  /** Range thumb name for the upper value */
  maxAriaLabel?: string
}

export interface TigerLocaleSignature {
  hasStrokesText?: string
  redoText?: string
  invalidValueText?: string
  /** Accessible name for the signature pad widget */
  ariaLabel?: string
  /** Undo-last-stroke control */
  undoText?: string
  /** Clear-pad control. Falls back to `common.clearText`. */
  clearText?: string
}

export interface TigerLocaleNumberKeyboard {
  invalidValueText?: string
  /** Accessible name for the keypad group / dialog */
  ariaLabel?: string
  deleteText?: string
  decimalAriaLabel?: string
  idCardXAriaLabel?: string
}

export interface TigerLocaleTree {
  directoryText?: string
  /** Default accessible name for the tree widget */
  ariaLabel?: string
  /** Checkbox name. Template: supports {label} */
  selectNode?: string
  /** Expand-control name (hidden; expansion is on the treeitem) */
  expand?: string
  /** Collapse-control name */
  collapse?: string
}

export interface TigerLocaleAssigneePicker {
  emptyText?: string
  listAriaLabel?: string
}

export interface TigerLocaleInfiniteScroll {
  /** Error text when the next page fails to load. Not the top loading bar. */
  errorText?: string
  /** Retry control shown with the infinite-scroll error. */
  retryText?: string
}

export interface TigerLocale {
  assigneePicker?: TigerLocaleAssigneePicker
  /** BCP 47 locale identifier, for Intl formatting and direction inference. */
  locale?: string
  /** Text/layout direction. RTL locales should set this to `rtl`. */
  direction?: TigerLocaleDirection
  common?: TigerLocaleCommon
  empty?: TigerLocaleEmpty
  modal?: TigerLocaleModal
  drawer?: TigerLocaleDrawer
  alert?: TigerLocaleAlert
  qrcode?: TigerLocaleQRCode
  marquee?: TigerLocaleMarquee
  image?: TigerLocaleImage
  imageCompare?: TigerLocaleImageCompare
  text?: TigerLocaleText
  watermark?: TigerLocaleWatermark
  segmented?: TigerLocaleSegmented
  descriptions?: TigerLocaleDescriptions
  list?: TigerLocaleList
  masonry?: TigerLocaleMasonry
  scrollArea?: TigerLocaleScrollArea
  infiniteScroll?: TigerLocaleInfiniteScroll
  printLayout?: TigerLocalePrintLayout
  timeline?: TigerLocaleTimeline
  workflowTimeline?: TigerLocaleWorkflowTimeline
  workflowDesigner?: TigerLocaleWorkflowDesigner
  workflowDetailShell?: TigerLocaleWorkflowDetailShell
  progress?: TigerLocaleProgress
  splitter?: TigerLocaleSplitter
  resizable?: TigerLocaleResizable
  upload?: TigerLocaleUpload
  pagination?: TigerLocalePagination
  table?: TigerLocaleTable
  datePicker?: Partial<DatePickerLocalePreset>
  timePicker?: TigerLocaleTimePicker
  dataExport?: TigerLocaleDataExport
  formWizard?: TigerLocaleFormWizard
  schemaForm?: TigerLocaleSchemaForm
  tour?: TigerLocaleTour
  calendar?: TigerLocaleCalendar
  fullscreen?: TigerLocaleFullscreen
  fileManager?: TigerLocaleFileManager
  imageViewer?: TigerLocaleImageViewer
  imageEditor?: TigerLocaleImageEditor
  status?: TigerLocaleStatus
  taskBoard?: TigerLocaleTaskBoard
  chatWindow?: TigerLocaleChatWindow
  code?: TigerLocaleCode
  commentThread?: TigerLocaleCommentThread
  activityFeed?: TigerLocaleActivityFeed
  notificationCenter?: TigerLocaleNotificationCenter
  select?: TigerLocaleSelect
  cascader?: TigerLocaleCascader
  treeSelect?: TigerLocaleTreeSelect
  colorPicker?: TigerLocaleColorPicker
  tabs?: TigerLocaleTabs
  breadcrumb?: TigerLocaleBreadcrumb
  pageHeader?: TigerLocalePageHeader
  backTop?: TigerLocaleBackTop
  anchor?: TigerLocaleAnchor
  floatButton?: TigerLocaleFloatButton
  spotlight?: TigerLocaleSpotlight
  scrollSpy?: TigerLocaleScrollSpy
  steps?: TigerLocaleSteps
  rate?: TigerLocaleRate
  avatarGroup?: TigerLocaleAvatarGroup
  carousel?: TigerLocaleCarousel
  transfer?: TigerLocaleTransfer
  chart?: TigerLocaleChart
  codeEditor?: TigerLocaleCodeEditor
  markdownEditor?: TigerLocaleMarkdownEditor
  richTextEditor?: TigerLocaleRichTextEditor
  cronEditor?: TigerLocaleCronEditor
  formValidation?: TigerLocaleFormValidation
  inputOtp?: TigerLocaleInputOTP
  tagsInput?: TigerLocaleTagsInput
  input?: TigerLocaleInputLabels
  inputNumber?: TigerLocaleInputNumber
  slider?: TigerLocaleSlider
  signature?: TigerLocaleSignature
  numberKeyboard?: TigerLocaleNumberKeyboard
  tree?: TigerLocaleTree
}

/**
 * Flat custom-text overlay for single-language projects that do not need i18n.
 *
 * Same shape as `TigerLocale` but without the `locale` code / `direction`
 * fields — it carries only the component text. Pass it to
 * `<ConfigProvider locale={defineText({...})} />` for app-wide custom text, or
 * to a component's `labels` prop for a one-off override. No locale data files
 * are pulled in, so the bundle stays small.
 */
export type TigerText = Omit<Partial<TigerLocale>, 'locale' | 'direction'>

export type TigerLocaleLazyModule =
  Partial<TigerLocale> | { default?: Partial<TigerLocale> } | Record<string, unknown>

export type TigerLocaleLoader = () => PromiseLike<TigerLocaleLazyModule>

export type TigerLocaleInput =
  Partial<TigerLocale> | PromiseLike<TigerLocaleLazyModule> | TigerLocaleLoader
