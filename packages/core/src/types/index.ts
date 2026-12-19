/**
 * Core Types - Re-export all component type definitions
 *
 * Types are organized by component category:
 * - Form components: button, input, textarea, select, checkbox, radio, switch, slider, datepicker, timepicker, upload, form
 * - Layout components: space, divider, layout, grid, container
 * - Data display: table, tag, badge, card, avatar, list, descriptions, timeline, tree, skeleton, progress
 * - Navigation: menu, tabs, breadcrumb, steps, pagination, dropdown, context-menu, navigation-menu, page-header
 * - Feedback: drawer, modal, alert, message, notification, loading, popconfirm, popover, tooltip
 * - Other: link, text, icon, code, highlight, kbd, marquee, split-button, image-compare, chart, locale
 */

// Base shared interfaces (v1.0+)
export * from './base'
export * from './viewport'
export * from './scroll-root'

// Form components
export * from './button'
export * from './input'
export * from './input-number'
export * from './input-otp'
export * from './tags-input'
export * from './mask-input'
export * from './textarea'
export * from './select'
export * from './cascader'
export * from './auto-complete'
export * from './signature'
export * from './number-keyboard'
export * from './transfer'
export * from './tree-select'
export * from './cron-editor'
export * from './checkbox'
export * from './radio'
export * from './switch'
export * from './slider'
export * from './datepicker'
export * from './timepicker'
export * from './upload'
export * from './form'

// Layout components
export * from './space'
export * from './divider'
export * from './layout'
export * from './app-shell'
export * from './grid'
export * from './container'
export * from './scroll-area'
export * from './aspect-ratio'
export * from './masonry'

// Data display components
export * from './table'
export * from './tag'
export * from './badge'
export * from './card'
export * from './avatar'
export * from './list'
export * from './descriptions'
export * from './data-export'
export * from './timeline'
export * from './workflow-timeline'
export * from './workflow-action-bar'
export * from './workflow-viewer'
export * from './workflow-detail-shell'
export * from './workflow-designer'
export * from './countdown'
export * from './tree'
export * from './skeleton'
export * from './progress'
export * from './collapse'

// Navigation components
export * from './menu'
export * from './tabs'
export * from './breadcrumb'
export * from './steps'
export * from './pagination'
export * from './dropdown'
export * from './popup-menu'
export * from './context-menu'
export * from './navigation-menu'
export * from './page-header'
export * from './spotlight'
export * from './scroll-spy'

// Feedback components
export * from './drawer'
export * from './modal'
export * from './alert'
export * from './message'
export * from './notification'
export * from './loading'
export * from './loading-bar'
export * from './floating-popup'
export * from './popconfirm'
export * from './popover'
export * from './tooltip'

// Composite components
export * from './chat'
export * from './activity-feed'
export * from './comment-thread'
export * from './notification-center'
export * from './table-toolbar'
export * from './form-wizard'
export * from './schema-form'
export * from './task-board'

// Image components
export type {
  ImageFit,
  CropRect,
  CropResult,
  CropHandle,
  ImageLightboxItem,
  PreviewNavState,
  ImageProps,
  ImageViewerBaseProps,
  ImagePreviewProps,
  GalleryItem,
  GalleryProps,
  ImageCropperProps
} from './image'
export * from './inplace'
export * from './copy-button'
export * from './image-compare'

// Other components
export * from './link'
export * from './text'
export * from './icon'
export * from './code'
export * from './highlight'
export * from './kbd'
export * from './marquee'
export * from './split-button'
export * from './chart'
export * from './locale'
export * from './config-provider'
export * from './carousel'
export * from './back-top'
export * from './anchor'
export * from './fullscreen'
export * from './use-fullscreen'

// Phase 1B/1C components (v0.6.0+)
export * from './rate'
export * from './segmented'
export * from './statistic'
export * from './color-picker'
export * from './color-swatch'
export * from './virtual-list'
export * from './calendar'
export * from './mentions'
export * from './qrcode'

// Generic type-safe interfaces (v0.5.0+)
export * from './generics'

// Shared event callback types (v0.5.0+)
export * from './events'

// Shared slot/render-prop context types (v0.5.0+)
export * from './slots'

// New visual/feedback components (v0.7.0+)
export * from './result'
export * from './empty'
export * from './watermark'
export * from './float-button'
export * from './tour'
export * from './affix'

// Theme configuration types (v0.7.0+)
export * from './theme'

// Drag & Drop types (v0.8.0+)
export * from './drag'

// Splitter types (v0.8.0+)
export * from './splitter'

// Resizable types (v0.8.0+)
export * from './resizable'

// CodeEditor types (v0.8.0+)
export * from './code-editor'

// RichTextEditor types (v0.8.0+)
export * from './rich-text-editor'

// MarkdownEditor types (v1.6+)
export * from './markdown-editor'

// VirtualTable types (v0.8.0+)
export * from './virtual-table'

// InfiniteScroll types (v0.8.0+)
export * from './infinite-scroll'

// FileManager types (v0.8.0+)
export * from './file-manager'

// ImageAnnotation types (v1.6+)
export * from './image-annotation'

// OrgChart types (v1.6+)
export * from './org-chart'

// Gantt types (v1.6+)
export * from './gantt'

// InputGroup types (v0.9.0+)
export * from './input-group'

// PrintLayout types (v0.9.0+)
export * from './print-layout'
export * from './notification-bell'
export * from './assignee-picker'
