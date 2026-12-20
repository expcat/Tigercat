/**
 * Component style utilities
 *
 * Tailwind class generators and style helpers for each component.
 * These functions produce framework-agnostic class name strings.
 */

// Interaction styles (0.2.0+)
export * from '../interaction-styles'

// Form components
export * from '../button-utils'
export * from '../joined-group-utils'
export * from '../theme-colors'
export * from '../status-mix'
export * from '../checkbox-utils'
export * from '../switch-utils'
export * from '../slider-style-utils'
export * from '../input-styles'
export * from '../input-number-utils'
export * from '../form-item-styles'
export * from '../select-utils'
export * from '../textarea-auto-resize'
export * from '../radio-utils'
export * from '../radio-group-utils'

// Date/Time components
export * from '../datepicker-styles'
export {
  timePickerBaseClasses,
  timePickerPanelClasses,
  timePickerDesktopColumnsClasses,
  getTimePickerMobileSelectRowClasses,
  timePickerMobileSelectClasses,
  timePickerRangeHeaderClasses,
  getTimePickerRangeTabButtonClasses,
  timePickerColumnClasses,
  timePickerColumnHeaderClasses,
  timePickerColumnListClasses,
  getTimePickerItemClasses,
  timePickerFooterClasses,
  timePickerFooterButtonClasses,
  focusTimePickerOption,
  type TimePickerFocusUnit,
  type TimePickerFocusAction
} from '../timepicker-utils'
export * from '../upload-utils'

// Layout components
export * from '../grid'
export * from '../divider'
export * from '../layout-utils'
export * from '../space'

// Data display components
export * from '../table-utils'
export * from '../tag-utils'
export * from '../badge-utils'
export * from '../card-utils'
export {
  avatarBaseClasses,
  avatarSizeClasses,
  avatarShapeClasses,
  avatarDefaultBgColor,
  avatarDefaultTextColor,
  avatarImageClasses,
  getInitials,
  avatarGeneratedTextColor,
  generateAvatarColor,
  resolveAvatarPaint,
  resolveAvatarName,
  AVATAR_IMAGE_PROP_KEYS,
  pickAvatarImageAttrs,
  avatarGroupBaseClasses,
  avatarGroupItemClasses,
  avatarGroupOverflowBaseClasses
} from '../avatar-utils'
export type { AvatarImageProps } from '../avatar-utils'
export * from '../list-utils'
export * from '../descriptions-utils'
export * from '../timeline-utils'
export * from '../workflow-timeline-utils'
export * from '../workflow-viewer-layout'
export {
  skeletonBaseStyles,
  SKELETON_MAX_ROWS,
  resolveSkeletonRows,
  resolveSkeletonVariant,
  skeletonShapeClasses,
  type SkeletonClassOptions,
  getSkeletonClasses,
  getSkeletonInlineStyle,
  getParagraphRowWidth,
  isSkeletonNamed,
  resolveSkeletonAriaHidden
} from '../skeleton-utils'
export {
  progressBaseStyles,
  progressMetricVars,
  progressLineBaseClasses,
  progressLineInnerClasses,
  progressTextBaseClasses,
  progressCircleBaseClasses,
  progressLineSizeClasses,
  progressCircleSizeClasses,
  progressTextSizeClasses,
  progressStripedClasses,
  progressStripedAnimationClasses,
  getStatusVariant,
  formatProgressText,
  calculateCirclePath,
  getCircleSize,
  progressTrackBgClasses,
  progressCircleTextClasses,
  progressCircleTrackStrokeClasses,
  type ProgressViewInput,
  type ProgressView,
  resolveProgressView,
  getProgressFillClasses,
  progressStepFilled,
  getProgressStrokeClasses
} from '../progress-utils'
export {
  collapseBaseClasses,
  collapseGhostClasses,
  collapseBorderlessClasses,
  collapsePanelBaseClasses,
  collapseHeaderRowClasses,
  collapsePanelHeaderBaseClasses,
  collapsePanelHeaderActiveClasses,
  collapsePanelHeaderDisabledClasses,
  collapseExtraClasses,
  collapsePanelContentWrapperClasses,
  collapsePanelContentBaseClasses,
  collapseIconBaseClasses,
  collapseIconExpandedClasses,
  collapseIconPositionClasses,
  collapseHeaderTextClasses,
  getCollapseContainerClasses,
  getCollapsePanelClasses,
  getCollapsePanelHeaderClasses,
  getCollapseIconClasses,
  collapseKeyOf,
  isSameCollapseKey,
  type NormalizeActiveKeysOptions,
  normalizeActiveKeys,
  isPanelActive,
  type CollapseHeaderFocusAction,
  type CollapseHeaderRecord,
  getCollapseHeaderTarget,
  type CollapseTransitionElement,
  type CollapseTransitionController,
  type CollapseTransitionControllerOptions
} from '../collapse-utils'

// Navigation components
export {
  menuModeClasses,
  menuCollapsedModeClasses,
  menuItemBaseClasses,
  menuItemHoverLightClasses,
  menuItemHoverDarkClasses,
  menuItemSelectedLightClasses,
  menuItemSelectedDarkClasses,
  menuItemDisabledClasses,
  menuItemIconClasses,
  menuCollapsedIconClasses,
  submenuTitleClasses,
  submenuExpandIconClasses,
  submenuExpandIconExpandedClasses,
  submenuExpandIconPopupClasses,
  submenuContentPopupClasses,
  submenuContentVerticalClasses,
  submenuContentInlineClasses,
  submenuHeightTransitionClasses,
  menuItemGroupTitleClasses,
  menuSearchFieldClasses,
  menuSearchInputClasses,
  menuSearchEmptyClasses,
  menuCollapsedItemClasses,
  menuCollapsedGlyphClasses,
  MENU_POPUP_HOVER_CLOSE_MS,
  MENU_DEFAULT_INLINE_INDENT,
  getMenuClasses,
  getMenuItemClasses,
  getSubMenuTitleClasses,
  getSubMenuExpandIconClasses,
  getMenuItemIndent,
  shouldIndentMenuItem,
  menuKeyId,
  parseMenuKeyId,
  sameMenuKey,
  uniqueMenuKeys,
  isKeySelected,
  isKeyOpen,
  toggleKey,
  replaceKeys,
  normalizeMenuSearchQuery,
  matchesMenuSearch,
  type MenuNodeKind,
  getMenuItemKind,
  isMenuSubmenuItem,
  filterMenuItems,
  getMenuSearchExpandKeys,
  collectMenuDescendantKeys,
  hasSelectedMenuDescendant,
  type MenuIconKind,
  resolveMenuIconKind,
  menuCollapsedTooltip,
  normalizeMenuItemBadge,
  getMenuCollapsedInitial,
  getMenuPlainText,
  getMenuListRole,
  isMenuRoving,
  menuBaseStyles,
  type SubmenuHeightTransitionElement,
  type SubmenuHeightTransitionController,
  type SubmenuHeightTransitionControllerOptions,
  getInitialSubmenuHeightTransitionStyle,
  createSubmenuHeightTransitionController,
  getMenuNavigationKeys,
  getMenuButtons,
  moveFocusInMenu,
  focusMenuEdge,
  initRovingTabIndex,
  collectMenuRootTabStops,
  resolveMenuTabStopKey,
  nextMenuRovingKey,
  focusFirstChildItem,
  getMenuPopupPlacement
} from '../menu-utils'
export {
  type TabNavListStyle,
  type TabIndicatorStyle,
  type TabRecord,
  TAB_PANE_COMPONENT_NAME,
  tabsBaseClasses,
  tabNavBaseClasses,
  tabNavPositionClasses,
  tabNavLineBorderClasses,
  tabNavListBaseClasses,
  tabNavListPositionClasses,
  tabNavListCenteredClasses,
  tabItemBaseClasses,
  tabItemSizeClasses,
  tabItemLineClasses,
  tabItemLineActiveClasses,
  tabIndicatorBaseClasses,
  tabIndicatorPositionClasses,
  tabItemCardClasses,
  tabItemCardActiveClasses,
  tabItemEditableCardClasses,
  tabItemEditableCardActiveClasses,
  tabItemPillsClasses,
  tabItemPillsActiveClasses,
  tabItemDisabledClasses,
  tabCloseButtonClasses,
  tabContentBaseClasses,
  tabPaneBaseClasses,
  tabPaneHiddenClasses,
  tabAddButtonClasses,
  normalizeTabKey,
  formatTabKey,
  parseTabKey,
  isKeyActive,
  findTabIndex,
  getEnabledTabKeys,
  getDefaultActiveKey,
  resolveDisplayedActiveKey,
  isIllegalTabKey,
  getNextActiveKey,
  getAdjacentEnabledKey,
  getTabKeyboardDelta,
  getTabSwipeDelta,
  isSwipeBlockedByNestedScroll,
  pickTablistNamingAttrs,
  isTabPaneType,
  isTabPaneChildProps,
  readTabPaneKey,
  getTabsContainerClasses,
  getTabNavClasses,
  getTabNavListClasses,
  getTabNavListStyle,
  getTabIndicatorClasses,
  getTabIndicatorStyleFromBox,
  measureTabIndicatorBox,
  getTabItemClasses,
  getTabContentClasses,
  getTabPaneClasses,
  type TabActivation,
  tabActivationSelectsOnArrow,
  splitOverflowTabKeys,
  resolveTabListOverflow,
  getTabAddButtonClasses
} from '../tabs-utils'
export * from '../breadcrumb-utils'
export * from '../steps-utils'
export * from '../dropdown-utils'
export * from '../context-menu-utils'
export {
  NAVIGATION_MENU_ITEM_VALUE_ATTR,
  NAVIGATION_MENU_DEFAULT_DELAY_DURATION,
  NAVIGATION_MENU_DEFAULT_SKIP_DELAY_DURATION,
  NAVIGATION_MENU_DEFAULT_OFFSET,
  NAVIGATION_MENU_ENTER_CLASS,
  NAVIGATION_MENU_CHEVRON_PATH,
  NAVIGATION_MENU_BAR_ITEM_ATTR,
  navigationMenuValueId,
  parseNavigationMenuValueId,
  sameNavigationMenuValue,
  isNavigationMenuValueOpen,
  isNavigationMenuOpen,
  resolveNavigationMenuOpenValue,
  isNavigationMenuTriggerOpenKey,
  getNavigationMenuBarItems,
  getNavigationMenuClasses,
  getNavigationMenuListClasses,
  getNavigationMenuItemClasses,
  getNavigationMenuTriggerClasses,
  getNavigationMenuChevronClasses,
  getNavigationMenuIndicatorStyle,
  measureNavigationIndicator,
  getNavigationMenuContentClasses,
  getNavigationMenuLinkClasses
} from '../navigation-menu-utils'
export * from '../page-header-utils'

// Feedback components
export * from '../drawer-utils'
export * from '../modal-utils'
export * from '../alert-utils'
export * from '../message-utils'
export * from '../notification-utils'
export * from '../loading-utils'
export {
  DEFAULT_LOADING_BAR_HEIGHT,
  DEFAULT_LOADING_BAR_COLOR,
  DEFAULT_LOADING_BAR_MIN_DISPLAY_MS,
  loadingBarFillBaseClasses,
  loadingBarColorClasses,
  type LoadingBarNotice,
  type LoadingBarRuntimeState,
  getLoadingBarNoticeText,
  getLoadingBarProgressValue,
  getLoadingBarContainerClasses,
  getLoadingBarFillClasses,
  getLoadingBarFillStyle,
  type LoadingBarTimeoutId,
  type LoadingBarTimerHooks,
  type LoadingBarController,
  createLoadingBarController
} from '../loading-bar-utils'
export {
  createFloatingHoverDelayController,
  createOverlayPopupController,
  createTooltipDelayGroup,
  DEFAULT_FLOATING_HOVER_HIDE_DELAY_MS,
  DEFAULT_FLOATING_HOVER_SHOW_DELAY_MS,
  TOOLTIP_DELAY_SKIP_MS,
  type FloatingHoverDelayController,
  type FloatingHoverDelayControllerOptions,
  type OverlayPopupController,
  type OverlayPopupControllerOptions,
  type OverlayPopupDismissReason,
  type OverlayPopupTrigger,
  type TooltipDelayGroup,
  type TriggerHandlerMap
} from '../floating-popup-utils'
export * from '../popconfirm-utils'
export * from '../overlay-panel'
export * from '../popover-utils'
export * from '../tooltip-utils'

// Basic components
export * from '../link-utils'
export * from '../icon-utils'
export * from '../code-utils'
export {
  resolveTextTag,
  resolveTextSize,
  resolveTextWeight,
  resolveTextColor,
  getTextClasses,
  isTextCopyable,
  resolveTextCopyableOptions,
  resolveTextCopyContent,
  textCopyableRootClasses,
  textCopyableBodyClasses,
  textCopyableButtonClasses,
  textCopyableLiveClasses
} from '../text-utils'
export {
  kbdBaseClasses,
  kbdSizeClasses,
  kbdKeyClasses,
  kbdSeparatorClasses,
  kbdSubtleVariantClasses,
  kbdDefaultVariantClasses,
  normalizeKbdKeys,
  resolveKbdSeparator,
  resolveKbdSize,
  resolveKbdVariant,
  getKbdParts,
  formatKbdCombo,
  getKbdVariantClasses,
  getKbdRootClasses,
  formatKbdSeparatorText
} from '../kbd-utils'
export type { KbdPart } from '../kbd-utils'
export {
  highlightRootClasses,
  highlightMarkClasses,
  resolveHighlightText,
  findHighlightRanges,
  getHighlightSegments,
  getHighlightRootClasses,
  getHighlightMarkClasses,
  sliceTextByHighlightRanges
} from '../highlight-utils'
export {
  marqueeRootClasses,
  marqueeHorizontalClasses,
  marqueeVerticalClasses,
  marqueeTrackClasses,
  marqueeTrackVerticalClasses,
  marqueeContentClasses,
  marqueeContentVerticalClasses,
  marqueeFadeClasses,
  marqueeBaseStyles,
  resolveMarqueeDirection,
  resolveMarqueeRepeat,
  resolveMarqueePauseOnHover,
  resolveMarqueePauseOnFocus,
  resolveMarqueeAriaLabel,
  resolveMarqueeRegion,
  syncMarqueeClones,
  getMarqueeCloneAttributes,
  isMarqueePaused,
  isMarqueeFocusInside,
  getMarqueeTrackStyle,
  getMarqueeContentStyle,
  getMarqueeRootClasses,
  getMarqueeTrackClasses,
  getMarqueeContentClasses
} from '../marquee-utils'
export * from '../split-button-utils'

// Image components
export {
  basicLabel,
  imageBaseClasses,
  imageFrameClasses,
  imagePreviewHostClasses,
  getImageImgClasses,
  imageErrorClasses,
  imageLoadingClasses,
  imageLoadingOverlayClasses,
  imagePreviewCursorClass,
  resolveImagePreviewEnabled,
  isImageHoverPreviewEnabled,
  resolveImageHoverPlacement,
  formatImagePreviewAriaLabel,
  createImageLoadState,
  resetImageLoadState,
  imageLoadStateFromElement,
  applyImageLoadSuccess,
  applyImageLoadError,
  resolveImagePreviewSrc,
  imageErrorIconPath,
  imageLoadingSpinnerPath,
  imageLoadingSpinnerClasses,
  zoomInIconPath,
  zoomOutIconPath,
  resetIconPath,
  prevIconPath,
  nextIconPath,
  previewCloseIconPath,
  flipHorizontalIconPath,
  downloadIconPath,
  imagePreviewMaskClasses,
  imagePreviewWrapperClasses,
  imagePreviewImgClasses,
  imagePreviewImgMotionClasses,
  imagePreviewToolbarClasses,
  imagePreviewToolbarBtnClasses,
  imagePreviewNavBtnClasses,
  imagePreviewNavPrevClasses,
  imagePreviewNavNextClasses,
  imagePreviewCloseBtnClasses,
  imagePreviewChromeStyles,
  imagePreviewCounterClasses,
  imageViewerIcons,
  imageCropperBaseStyles,
  imageCropperSizeHostClasses,
  imageCropperToolbarClasses,
  imageCropperAspectGroupClasses,
  imageCropperToolButtonClasses,
  imageCropperContainerClasses,
  imageCropperFrameClasses,
  imageCropperImgClasses,
  imageCropperMaskClasses,
  IMAGE_CROPPER_MASK_FILL,
  imageCropperSelectionClasses,
  imageCropperGuideClasses,
  imageCropperDragAreaClasses,
  getCropperHandleClasses,
  getCropperHandleStyle,
  CROP_HANDLES,
  isPositiveFinite,
  clampScale,
  constrainCropRect,
  resizeCropRect,
  moveCropRect,
  getInitialCropRect,
  resolveCropperAvailableSize,
  getCropperDisplaySize,
  planCropperDisplaySize,
  remapCropRect,
  createCropperImageLoader,
  formatCropperResizeAriaLabel,
  getCropperHandleName,
  CROP_OUTPUT_MAX_EDGE,
  CROP_ASPECT_PRESETS,
  cropAspectPresetLabelKey,
  resolveCropAspectRatio,
  resolvePressedCropAspectPreset,
  cropCanvas,
  nudgeCropHandle,
  formatCropSizeText,
  getTouchDistance,
  toCSSSize,
  clampGalleryIndex,
  formatGalleryCount,
  normalizeRotation,
  createDefaultTransform,
  getImageTransformStyle,
  downloadCurrentImageUrl,
  applyWheelZoom,
  createPanState,
  startPan,
  movePan,
  createPinchState,
  startPinch,
  movePinch
} from '../image-utils'
export type {
  BasicLabelGroup,
  ImageLoadState,
  CropperImageLoader,
  CropAspectPreset,
  CropCanvasOptions,
  TouchPoint,
  GestureTransform,
  ImagePreviewToolbarAction,
  ImagePreviewToolbarItemContext,
  WheelZoomOptions,
  PanState,
  PanResult,
  PinchState
} from '../image-utils'
export {
  imageCompareRootClasses,
  imageCompareHorizontalClasses,
  imageCompareVerticalClasses,
  imageCompareDisabledClasses,
  imageCompareAfterClasses,
  imageCompareBeforeClasses,
  imageCompareHandleClasses,
  imageCompareHandleHorizontalClasses,
  imageCompareHandleVerticalClasses,
  imageCompareHandleDisabledClasses,
  imageCompareLineClasses,
  imageCompareLineHorizontalClasses,
  imageCompareLineVerticalClasses,
  imageCompareKnobClasses,
  resolveImageCompareOrientation,
  isImageCompareVertical,
  resolveImageCompareRtl,
  resolveImageCompareFit,
  resolveImageCompareStep,
  resolveImageComparePosition,
  resolveImageCompareAlt,
  formatImageCompareValueText,
  resolveImageCompareAriaLabel,
  isImageCompareHandleTarget,
  getImageComparePointerClientPoint,
  getImageComparePositionFromPointer,
  getImageCompareKeyboardPosition,
  getImageCompareClipStyle,
  getImageCompareHandleStyle,
  getImageCompareRootStyle,
  getImageCompareRootClasses,
  getImageCompareAfterClasses,
  getImageCompareBeforeClasses,
  getImageCompareHandleClasses,
  getImageCompareLineClasses,
  getImageCompareKnobClasses,
  getImageCompareImgClasses
} from '../image-compare-utils'
export type { ImageComparePointerRect, ImageCompareKeyboardOptions } from '../image-compare-utils'

// Other components
export {
  type CarouselFrameCallback,
  type CarouselFrameRequest,
  type CarouselFrameCancel,
  type CarouselSwipeDirection,
  type CarouselDir,
  type CarouselAxis,
  type CarouselTouchPoint,
  type CarouselSwipeOptions,
  type CarouselLoopTarget,
  type CarouselRegion,
  type CarouselAutoplayControllerOptions,
  type CarouselAutoplayController,
  resolveCarouselDir,
  isCarouselRtl,
  resolveCarouselRootDir,
  normalizeAutoplayInterval,
  isCarouselAutoplayRequested,
  isCarouselAutoplayEnabled,
  carouselBaseClasses,
  carouselViewportClasses,
  carouselTrackScrollClasses,
  getCarouselViewportClasses,
  getCarouselTrackScrollClasses,
  carouselTrackInstantClasses,
  carouselBaseStyles,
  carouselTrackFadeClasses,
  carouselSlideBaseClasses,
  carouselSlideFadeActiveClasses,
  carouselSlideFadeInactiveClasses,
  carouselDotsBaseClasses,
  carouselDotsPositionClasses,
  carouselDotClasses,
  carouselDotMarkClasses,
  carouselDotActiveClasses,
  carouselArrowBaseClasses,
  carouselPrevArrowClasses,
  carouselNextArrowClasses,
  carouselArrowDisabledClasses,
  carouselPauseButtonClasses,
  getCarouselContainerClasses,
  getCarouselDotsClasses,
  getCarouselDotClasses,
  getCarouselDotMarkClasses,
  getCarouselArrowClasses,
  getCarouselSlideClasses,
  getNextSlideIndex,
  getPrevSlideIndex,
  isNextDisabled,
  isPrevDisabled,
  clampSlideIndex,
  shouldLoopCarousel,
  getCarouselSlidesPerView,
  getCarouselWindowStart,
  isCarouselSlideVisible,
  resolveCarouselSlideOrder,
  type CarouselWindowTrackState,
  type CarouselWindowTransition,
  resolveCarouselWindowTransition,
  getCarouselAxisTransform,
  getCarouselTrackRenderedOffset,
  getCarouselSlideSizeStyle,
  formatCarouselSlideStatus,
  carouselStatusClasses,
  getCarouselPointerPoint,
  resolveCarouselSwipeDirection,
  isCarouselAxisLock,
  isCarouselChromeTarget,
  isCarouselKeyboardIgnoredTarget,
  resolveCarouselKeyboardNavigation,
  resolveCarouselRegion,
  isCarouselPaused,
  isCarouselFocusInside,
  createCarouselAutoplayController,
  carouselPrevArrowPath,
  carouselNextArrowPath
} from '../carousel-utils'
export {
  anchorBaseClasses,
  anchorInkContainerVerticalClasses,
  anchorInkContainerHorizontalClasses,
  anchorInkActiveVerticalClasses,
  anchorInkActiveHorizontalClasses,
  anchorLinkListVerticalClasses,
  anchorLinkListHorizontalClasses,
  anchorNestedListClasses,
  anchorLinkBaseClasses,
  anchorLinkActiveClasses,
  getAnchorWrapperClasses,
  getAnchorInkContainerClasses,
  getAnchorInkActiveClasses,
  getAnchorLinkListClasses,
  getAnchorLinkClasses,
  getAnchorTargetElement,
  getContainerScrollTop,
  getElementOffsetTop,
  resolveAnchorScrollContainer,
  type AnchorClickLike,
  shouldHandleAnchorClick,
  resolveActiveAnchorHref,
  replaceAnchorHash,
  findAnchorLinkElement,
  getAnchorInkStyle,
  sortAnchorHrefsByDocumentOrder,
  scrollToAnchor,
  findActiveAnchorAtOffsetLine,
  findNearestAnchorToOffsetLine,
  type ProgrammaticScrollLock,
  type ProgrammaticScrollLockOptions,
  createProgrammaticScrollLock,
  type AnchorObserverOptions,
  createAnchorObserver
} from '../anchor-utils'

// Chart components
export * from '../chart'
export * from '../chart-shared'
export * from '../funnel-chart-utils'
export * from '../gauge-chart-utils'
export * from '../heatmap-chart-utils'
export * from '../treemap-chart-utils'
export * from '../sunburst-chart-utils'

// Visual / feedback components (v0.7.0+)
export {
  resultBaseClasses,
  RESULT_ICON_SIZE_PX,
  resultIconContainerBaseClasses,
  resultIconClasses,
  resultHttpLabelClasses,
  resultTitleClasses,
  resultSubTitleClasses,
  resultExtraClasses,
  resultHeadingTag,
  getResultColorScheme,
  getResultIconPath,
  isHttpResultStatus
} from '../result-utils'
export type { ResultColorScheme } from '../result-utils'
export * from '../empty-utils'
export * from '../watermark-utils'
export * from '../float-button-utils'
export * from '../tour-utils'
export * from '../affix-utils'
