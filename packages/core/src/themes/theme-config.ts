/**
 * Pure ThemeConfig conversions: a preset layered over a fallback preset, and a
 * config turned into CSS variables. The Tailwind plugin, theme scopes and QR
 * code painting share this file, so it must not import the registry
 * (`./manager`) or any preset — the plugin only ships the presets it names.
 */

import type { ThemeConfig, ThemePreset } from '../types/theme'
import { THEME_CSS_VARS, semanticColorsToCssVars, isAllowedThemeValue } from '../theme-runtime'

export function mergeThemeConfig(base: ThemeConfig = {}, override: ThemeConfig = {}): ThemeConfig {
  return {
    colors: { ...base.colors, ...override.colors },
    typography: { ...base.typography, ...override.typography },
    radius: { ...base.radius, ...override.radius },
    shadows: { ...base.shadows, ...override.shadows },
    spacing: { ...base.spacing, ...override.spacing },
    motion: { ...base.motion, ...override.motion }
  }
}

/** One preset's config for a scheme, layered over the fallback preset's config. */
export function resolveThemeConfig(
  preset: ThemePreset | undefined,
  scheme: 'light' | 'dark',
  fallback: ThemePreset
): ThemeConfig {
  return mergeThemeConfig(fallback[scheme], preset?.[scheme] ?? {})
}

export const THEME_CONFIG_CSS_VARS = {
  typography: {
    fontFamily: '--tiger-font-family',
    fontFamilyMono: '--tiger-font-family-mono',
    fontSizeBase: '--tiger-font-size-base',
    fontSizeSm: '--tiger-font-size-sm',
    fontSizeLg: '--tiger-font-size-lg',
    fontWeightNormal: '--tiger-font-weight-normal',
    fontWeightMedium: '--tiger-font-weight-medium',
    fontWeightSemibold: '--tiger-font-weight-semibold',
    fontWeightBold: '--tiger-font-weight-bold',
    lineHeightNormal: '--tiger-line-height-normal',
    lineHeightTight: '--tiger-line-height-tight'
  },
  radius: {
    none: '--tiger-radius-none',
    sm: '--tiger-radius-sm',
    md: '--tiger-radius-md',
    lg: '--tiger-radius-lg',
    xl: '--tiger-radius-xl',
    full: '--tiger-radius-full'
  },
  shadows: {
    xs: '--tiger-shadow-xs',
    sm: '--tiger-shadow-sm',
    md: '--tiger-shadow-md',
    lg: '--tiger-shadow-lg',
    xl: '--tiger-shadow-xl'
  },
  spacing: {
    xs: '--tiger-spacing-xs',
    sm: '--tiger-spacing-sm',
    md: '--tiger-spacing-md',
    lg: '--tiger-spacing-lg',
    xl: '--tiger-spacing-xl'
  },
  motion: {
    durationFast: '--tiger-motion-duration-quick',
    durationBase: '--tiger-motion-duration-base',
    durationSlow: '--tiger-motion-duration-slow',
    easing: '--tiger-motion-ease-standard'
  }
} as const

export const THEME_TRANSITION_PROPERTIES =
  'color, background-color, border-color, outline-color, text-decoration-color, box-shadow, opacity, transform'

const THEME_TRANSITION_CSS_VARS = {
  durationFast: '--tiger-transition-quick',
  durationBase: '--tiger-transition-base',
  durationSlow: '--tiger-transition-emphasized'
} as const

export function themeTransitionValue(duration: string, easing: string): string {
  return THEME_TRANSITION_PROPERTIES.split(', ')
    .map((property) => `${property} ${duration} ${easing}`)
    .join(', ')
}

const DEFAULT_TRANSITION_EASING = 'cubic-bezier(0.4, 0, 0.2, 1)'
/**
 * Nested scopes compose shorthands against the easing custom property so an
 * easing set on a parent keeps flowing until the nested config sets its own.
 */
const INHERITED_TRANSITION_EASING = 'var(--tiger-motion-ease-standard)'

/** Derived transition shorthands for the motion durations the config sets. */
function motionTransitionCssVars(
  motion: ThemeConfig['motion'],
  fallbackEasing: string
): Record<string, string> {
  const vars: Record<string, string> = {}
  if (!motion) return vars
  const easing = motion.easing ?? fallbackEasing
  if (!isAllowedThemeValue(easing)) return vars
  if (motion.durationBase) {
    vars[THEME_TRANSITION_CSS_VARS.durationBase] = themeTransitionValue(motion.durationBase, easing)
  }
  if (motion.durationFast) {
    vars[THEME_TRANSITION_CSS_VARS.durationFast] = themeTransitionValue(motion.durationFast, easing)
  }
  if (motion.durationSlow) {
    vars[THEME_TRANSITION_CSS_VARS.durationSlow] = themeTransitionValue(motion.durationSlow, easing)
  }
  return vars
}

export function themeConfigToCssVars(config: ThemeConfig): Record<string, string> {
  const vars: Record<string, string> = {
    ...semanticColorsToCssVars(config.colors)
  }

  for (const section of ['typography', 'radius', 'shadows', 'spacing', 'motion'] as const) {
    const values = config[section]
    if (!values) continue
    const varNames = THEME_CONFIG_CSS_VARS[section]
    for (const [key, value] of Object.entries(values)) {
      const varName = varNames[key as keyof typeof varNames]
      if (varName && value && isAllowedThemeValue(value)) vars[varName] = value
    }
  }

  Object.assign(vars, motionTransitionCssVars(config.motion, DEFAULT_TRANSITION_EASING))

  return vars
}

/** CSS variables for keys the config actually sets. Parent breakpoints stay inherited. */
export function themeConfigOwnCssVars(config: ThemeConfig): Record<string, string> {
  const vars: Record<string, string> = {}
  if (config.colors) {
    for (const [key, value] of Object.entries(config.colors)) {
      const varName = THEME_CSS_VARS[key as keyof typeof THEME_CSS_VARS]
      if (varName && value && isAllowedThemeValue(value)) vars[varName] = value
    }
  }
  for (const section of ['typography', 'radius', 'shadows', 'spacing', 'motion'] as const) {
    const values = config[section]
    if (!values) continue
    const varNames = THEME_CONFIG_CSS_VARS[section]
    for (const [key, value] of Object.entries(values)) {
      const varName = varNames[key as keyof typeof varNames]
      if (varName && value && isAllowedThemeValue(value)) vars[varName] = value
    }
  }
  Object.assign(vars, motionTransitionCssVars(config.motion, INHERITED_TRANSITION_EASING))
  return vars
}
