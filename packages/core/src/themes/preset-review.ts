/**
 * Checklist for a named preset. This is not a screenshot test.
 * Missing accent steps, radius base, density, or shadow steps become warnings.
 */

import type { ThemePreset } from '../types/theme'
import {
  ACCENT_STEP_COUNT,
  SHADOW_STEP_COUNT,
  deriveAccentScale,
  type AccentScale,
  type AccentScaleOptions
} from '../utils/accent-scale'
import { ownRecordValue } from '../utils/own-record'
import { defaultTheme, defaultThemeKnobs } from './default/theme'
import { vibrantThemeKnobs } from './vibrant/theme'
import { professionalThemeKnobs } from './professional/theme'
import { minimalThemeKnobs } from './minimal/theme'
import { naturalThemeKnobs } from './natural/theme'
import { modernThemeKnobs } from './modern/theme'
import { highContrastThemeKnobs } from './high-contrast/theme'

interface PresetKnobs extends AccentScaleOptions {
  accent: string
}

/** Knobs of the built-in presets, keyed by preset name. */
const presetKnobs: Record<string, PresetKnobs> = {
  default: defaultThemeKnobs,
  vibrant: vibrantThemeKnobs,
  professional: professionalThemeKnobs,
  minimal: minimalThemeKnobs,
  natural: naturalThemeKnobs,
  modern: modernThemeKnobs,
  'high-contrast': highContrastThemeKnobs
}

function isThemePreset(value: PresetReviewTarget | ThemePreset): value is ThemePreset {
  return 'light' in value && 'dark' in value && typeof value.name === 'string'
}

export interface PresetReviewTarget {
  name?: string
  accent?: readonly string[]
  radiusBase?: string
  density?: number
  shadow?: readonly string[]
  lightRadius?: string
}

/**
 * Derives the review scale of a built-in preset, once per review call.
 * A review is a development-time check, so nothing is cached.
 * Unregistered names, including inherited ones such as `constructor`, get no scale.
 */
function presetScale(name: string): AccentScale | undefined {
  const knobs = ownRecordValue<PresetKnobs>(presetKnobs, name)
  if (!knobs) return undefined
  return deriveAccentScale(knobs.accent, {
    neutral: knobs.neutral,
    radius: knobs.radius,
    density: knobs.density
  })
}

export function reviewPreset(preset: PresetReviewTarget | ThemePreset): string[] {
  if (isThemePreset(preset)) return reviewNamedPreset(preset, presetScale(preset.name))
  const warnings: string[] = []
  if (!preset.accent || preset.accent.length < ACCENT_STEP_COUNT) {
    warnings.push('missing accent steps')
  }
  const radius = preset.radiusBase ?? preset.lightRadius
  if (!radius) warnings.push('missing radius base')
  if (preset.density === undefined || !Number.isFinite(preset.density)) {
    warnings.push('missing density')
  }
  if (!preset.shadow || preset.shadow.length < SHADOW_STEP_COUNT) {
    warnings.push('missing shadow steps')
  }
  return warnings
}

export { defaultTheme }

export function reviewNamedPreset(preset: ThemePreset, scale: AccentScale | undefined): string[] {
  return reviewPreset({
    name: preset.name,
    accent: scale?.accent,
    radiusBase: scale?.radius.base ?? preset.light.radius?.md,
    density: scale?.density,
    shadow: scale?.shadow,
    lightRadius: preset.light.radius?.md
  })
}
