/**
 * Tigercat Design Tokens
 *
 * Three-layer token system:
 *  - Primitive: raw values (colors, spacing, radius, shadow, font, motion)
 *  - Semantic: intent mappings (bg-primary, text-secondary, border-focus, etc.)
 *  - Runtime: default theme per color scheme (runtimeThemeLight / runtimeThemeDark) plus breakpoints
 *
 * @module tokens
 */
export {
  primitiveColors,
  primitiveSpace,
  primitiveRadius,
  primitiveShadow,
  primitiveFont,
  primitiveDuration,
  primitiveEasing,
  semanticTokens,
  designTokens,
  runtimeBreakpoints,
  runtimeThemeLight,
  runtimeThemeDark
} from './tokens'

export type {
  PrimitiveColorHue,
  PrimitiveColorLevel,
  PrimitiveSpaceKey,
  PrimitiveRadiusKey,
  PrimitiveShadowKey,
  PrimitiveDurationKey,
  PrimitiveEasingKey,
  SemanticTokenCategory,
  RuntimeBreakpoint
} from './tokens'
