/**
 * Published root entry of `@expcat/tigercat-core`.
 *
 * `./index` remains the single aggregate. `defaultTheme` and `designTokens`
 * are re-exported from their own build entries so that importing only a theme
 * preset or the tokens does not pull in the aggregate's chunks.
 */

export * from './index'
export { defaultTheme } from './themes/default/theme'
export { designTokens } from './tokens/index'
