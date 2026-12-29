/**
 * Drawer component types
 */

import type { TigerLocale, TigerLocaleDrawer } from './locale'

/**
 * Drawer placement - where the drawer appears from
 */
export type DrawerPlacement = 'left' | 'right' | 'top' | 'bottom' | 'start' | 'end'

/**
 * Drawer size - width for left/right, height for top/bottom
 */
export type DrawerSize = 'sm' | 'md' | 'lg' | 'xl' | 'full'

/**
 * Base drawer props interface
 */
export interface DrawerProps {
  /**
   * Whether the drawer is open
   * @default false
   */
  open?: boolean

  /**
   * Drawer placement
   * @default 'right'
   */
  placement?: DrawerPlacement

  /**
   * Drawer size
   * @default 'md'
   */
  size?: DrawerSize

  /**
   * Custom width/height (overrides size). Accepts CSS value like '400px' or '50%'.
   * Applied as width for left/right placement, height for top/bottom.
   */
  width?: string | number

  /**
   * Drawer title
   */
  title?: string

  /**
   * Whether to show close button
   * @default true
   */
  closable?: boolean

  /**
   * Whether to show mask/backdrop
   * @default true
   */
  mask?: boolean

  /**
   * Whether clicking mask closes the drawer
   * @default true
   */
  maskClosable?: boolean

  /**
   * Whether Escape closes the drawer. Independent of `closable`, which only
   * shows or hides the close button. `false` consumes Escape so layers below
   * stay open.
   * @default true
   */
  keyboard?: boolean

  /**
   * z-index of the drawer
   * @default OVERLAY_Z_INDEX.modal
   */
  zIndex?: number

  /**
   * Additional CSS class for the drawer panel.
   */
  className?: string

  /**
   * Additional CSS class for the drawer body. Custom spacing goes here.
   */
  bodyClassName?: string

  /**
   * `false` removes the default body padding. Omit or pass `true` for `px-6 py-4`.
   */
  bodyPadding?: boolean

  /**
   * Whether to destroy content on close
   * @default false
   */
  destroyOnClose?: boolean

  /**
   * Whether the drawer panel should become fullscreen on mobile viewports.
   * @default true
   */
  fullscreenOnMobile?: boolean

  /**
   * Locale overrides for common texts
   */
  locale?: Partial<TigerLocale>

  /**
   * Flat custom-text overrides for single-language use (no i18n needed).
   * Takes precedence over `locale` and global ConfigProvider text.
   */
  labels?: Partial<TigerLocaleDrawer>

  /**
   * Close button accessible name. Defaults to `locale.drawer.closeAriaLabel` (en-US `Close`).
   */
  closeAriaLabel?: string

  /**
   * CSS selector for the node to focus when the drawer opens.
   * Defaults to the dialog element.
   */
  initialFocus?: string

  /**
   * Custom inline style for the drawer panel.
   */
  panelStyle?: Record<string, string | number>

  /**
   * Drag the inner edge to change width (or height for top/bottom).
   * No transition while the pointer is down.
   * @default false
   */
  resizable?: boolean
}
