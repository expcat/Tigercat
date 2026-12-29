/**
 * Placement options supported by the floating system.
 * These map directly to Floating UI placements.
 *
 * Import-free leaf: locale presets reach it and must not load Floating UI declarations.
 */
export type FloatingPlacement =
  | 'top'
  | 'top-start'
  | 'top-end'
  | 'bottom'
  | 'bottom-start'
  | 'bottom-end'
  | 'left'
  | 'left-start'
  | 'left-end'
  | 'right'
  | 'right-start'
  | 'right-end'
