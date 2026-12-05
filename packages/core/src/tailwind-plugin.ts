import plugin from 'tailwindcss/plugin'
import type { PluginAPI } from 'tailwindcss/plugin'
import type { ThemePreset } from './types/theme'
import { defaultTheme } from './themes/default/theme'
import { highContrastTheme } from './themes/high-contrast/theme'
import {
  resolvePresetThemeConfig,
  themeConfigToCssVars,
  themeTransitionValue
} from './themes/manager'
import {
  forcedColorsActiveVars,
  forcedColorsContrastVars,
  forcedColorsFocusOutline
} from './themes/forced-colors'
import { aspectRatioBaseStyles } from './utils/aspect-ratio-utils'
import { cardBaseStyles } from './utils/card-utils'
import { carouselBaseStyles } from './utils/carousel-utils'
import { dividerBaseStyles } from './utils/divider'
import { dropdownBaseStyles } from './utils/dropdown-utils'
import { imageCropperBaseStyles, imagePreviewChromeStyles } from './utils/image-utils'
import { loadingAnimationBaseStyles } from './utils/loading-utils'
import { marqueeBaseStyles } from './utils/marquee-utils'
import { menuBaseStyles } from './utils/menu-utils'
import { printLayoutBaseStyles } from './utils/print-layout-utils'
import { progressBaseStyles, progressMetricVars } from './utils/progress-utils'
import { skeletonBaseStyles } from './utils/skeleton-utils'
import { spaceBaseStyles } from './utils/space'
import { stepConnectorBaseStyles } from './utils/steps-utils'
import { timelineBaseStyles } from './utils/timeline-utils'
import { workflowDetailShellBaseStyles } from './utils/workflow-detail-shell-utils'
import { cartesianChartAnimationBaseStyles } from './utils/chart/color'
import { chartCanvasFocusStyles } from './utils/chart/focus-styles'
import { watermarkBaseStyles } from './utils/watermark-utils'
import { workflowDesignerCanvasBaseStyles } from './utils/workflow-designer-utils'
import { LAYOUT_GRID_CSS } from './utils/layout-grid-styles'

export { forcedColorsCss } from './themes/forced-colors'

/** Each object stays separate so shared `@media` keys merge instead of replacing. */
/** Semantic utilities. Component keyframes stay in their style modules. */
export const tigercatSemanticTheme = {
  colors: {
    surface: 'var(--tiger-surface)',
    muted: 'var(--tiger-text-secondary)',
    line: 'var(--tiger-border)'
  },
  borderRadius: {
    md: 'var(--tiger-radius-md)'
  }
} as const

const tigercatComponentStyleParts: Array<Record<string, unknown>> = [
  progressBaseStyles,
  aspectRatioBaseStyles,
  cardBaseStyles,
  carouselBaseStyles,
  dividerBaseStyles,
  dropdownBaseStyles,
  imageCropperBaseStyles,
  imagePreviewChromeStyles,
  loadingAnimationBaseStyles,
  marqueeBaseStyles,
  menuBaseStyles,
  printLayoutBaseStyles,
  skeletonBaseStyles,
  spaceBaseStyles,
  stepConnectorBaseStyles,
  timelineBaseStyles,
  workflowDetailShellBaseStyles,
  watermarkBaseStyles,
  workflowDesignerCanvasBaseStyles,
  chartCanvasFocusStyles,
  cartesianChartAnimationBaseStyles
]

function cssVarsForPreset(preset: ThemePreset | undefined, scheme: 'light' | 'dark') {
  return themeConfigToCssVars(resolvePresetThemeConfig(preset ?? defaultTheme, scheme))
}

export const tigercatTheme = cssVarsForPreset(defaultTheme, 'light')
export const tigercatDarkTheme = cssVarsForPreset(defaultTheme, 'dark')

const highContrastLight = cssVarsForPreset(highContrastTheme, 'light')
const highContrastDark = cssVarsForPreset(highContrastTheme, 'dark')

/** Media preferences must also beat the unlayered rules written by runtime scopes. */
function mediaVars(vars: Record<string, string>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(vars).map(([name, value]) => [name, `${value} !important`])
  )
}

const reducedMotionVars = mediaVars({
  '--tiger-motion-duration-quick': '0ms',
  '--tiger-motion-duration-base': '0ms',
  '--tiger-motion-duration-slow': '0ms',
  '--tiger-transition-quick': themeTransitionValue('0ms', 'linear'),
  '--tiger-transition-base': themeTransitionValue('0ms', 'linear'),
  '--tiger-transition-emphasized': themeTransitionValue('0ms', 'linear')
})

const tigercatReducedMotionBase = {
  '@media (prefers-reduced-motion: reduce)': {
    ':root, .dark, [data-tiger-theme-scope]': reducedMotionVars,
    '.tiger-motion-aware, .tiger-motion-aware::before, .tiger-motion-aware::after, [data-tiger-motion]':
      {
        animationDuration: '0ms',
        animationIterationCount: '1',
        animationDelay: '0ms',
        transitionDuration: '0ms',
        transitionDelay: '0ms',
        scrollBehavior: 'auto'
      }
  }
}

const tigercatForcedColorsBase = {
  '@media (prefers-contrast: more)': {
    ':where(:root, [data-tiger-theme-scope])': mediaVars({
      ...highContrastLight,
      ...forcedColorsContrastVars
    }),
    ':where(.dark, .dark [data-tiger-theme-scope]:not([data-tiger-color-scheme="light"]), [data-tiger-theme-scope][data-tiger-color-scheme="dark"])':
      mediaVars({
        ...highContrastDark,
        ...forcedColorsContrastVars
      })
  },
  '@media (forced-colors: active)': {
    ':root, .dark, [data-tiger-theme-scope]': mediaVars(forcedColorsActiveVars),
    ':focus, :focus-visible': { ...forcedColorsFocusOutline }
  }
}

/** Sizes utilities that already reference these vars. Missing vars invalidate width, height, radius, and type. */
const componentMetricVars = {
  ...progressMetricVars,
  '--tiger-component-avatar-size-sm': '2rem',
  '--tiger-component-avatar-size-md': '2.5rem',
  '--tiger-component-avatar-size-lg': '3rem',
  '--tiger-component-avatar-size-xl': '4rem',
  '--tiger-component-avatar-font-size-sm': '0.75rem',
  '--tiger-component-avatar-font-size-md': '0.875rem',
  '--tiger-component-avatar-font-size-lg': '1rem',
  '--tiger-component-avatar-font-size-xl': '1.25rem',
  '--tiger-component-avatar-icon-size-sm': '1rem',
  '--tiger-component-avatar-icon-size-md': '1.25rem',
  '--tiger-component-avatar-icon-size-lg': '1.5rem',
  '--tiger-component-avatar-icon-size-xl': '2rem',
  '--tiger-component-avatar-border-radius': '9999px',
  '--tiger-component-badge-padding-x': '0.375rem',
  '--tiger-component-badge-font-size': '0.75rem',
  '--tiger-component-badge-font-weight': '600',
  '--tiger-component-badge-border-radius': '9999px',
  '--tiger-component-tag-border-radius': 'var(--tiger-radius-md)',
  '--tiger-component-collapse-border-color':
    'color-mix(in srgb, var(--tiger-border) 30%, transparent)',
  '--tiger-component-collapse-header-padding-x': 'var(--tiger-spacing-md)',
  '--tiger-component-collapse-header-padding-y': '0.75rem',
  '--tiger-component-collapse-content-padding': 'var(--tiger-spacing-md)',
  '--tiger-component-modal-overlay-bg': 'rgb(0 0 0 / 0.45)',
  '--tiger-component-modal-width-sm': '24rem',
  '--tiger-component-modal-width-md': '32rem',
  '--tiger-component-modal-width-lg': '48rem',
  '--tiger-component-modal-width-xl': '64rem',
  '--tiger-component-drawer-overlay-bg': 'rgb(0 0 0 / 0.45)',
  '--tiger-component-drawer-width-sm': '16rem',
  '--tiger-component-drawer-width-md': '24rem',
  '--tiger-component-drawer-width-lg': '32rem',
  '--tiger-component-drawer-width-xl': '40rem'
}

function pluginBase(preset: ThemePreset): Record<string, unknown> {
  return mergeBase([
    {
      ':root': { ...cssVarsForPreset(preset, 'light'), ...componentMetricVars },
      '.dark': cssVarsForPreset(preset, 'dark')
    },
    tigercatForcedColorsBase,
    tigercatReducedMotionBase,
    ...tigercatComponentStyleParts
  ])
}

function mergeBase(parts: Array<Record<string, unknown>>): Record<string, unknown> {
  const merged: Record<string, unknown> = {}
  // Media blocks carry overrides (reduced motion, forced colors, contrast)
  // that must win over the plain component rules, so emit them last instead
  // of at the position of their first occurrence.
  const media: Record<string, unknown> = {}
  for (const part of parts) {
    for (const [selector, body] of Object.entries(part)) {
      const bucket = selector.startsWith('@media') ? media : merged
      const previous = bucket[selector]
      if (
        previous &&
        typeof previous === 'object' &&
        body &&
        typeof body === 'object' &&
        !Array.isArray(previous) &&
        !Array.isArray(body)
      ) {
        bucket[selector] = { ...(previous as object), ...(body as object) }
      } else {
        bucket[selector] = body
      }
    }
  }
  return { ...merged, ...media }
}

function asBase(value: Record<string, unknown>): Parameters<PluginAPI['addBase']>[0] {
  return value as Parameters<PluginAPI['addBase']>[0]
}

function addDarkVariant(addVariant: PluginAPI['addVariant']): void {
  addVariant('dark', '&:where(.dark, .dark *)')
}

const semanticPluginTheme = {
  theme: {
    extend: tigercatSemanticTheme
  }
}

export const tigercatPlugin = plugin(function ({ addBase, addVariant }: PluginAPI) {
  addDarkVariant(addVariant)
  addBase(asBase(mergeBase([pluginBase(defaultTheme), parseLayoutCss(LAYOUT_GRID_CSS)])))
}, semanticPluginTheme)

export interface TigercatPluginOptions {
  /** Theme preset written to `:root` / `.dark`. */
  preset?: ThemePreset
}

export function createTigercatPlugin(options: TigercatPluginOptions = {}) {
  const preset = options.preset ?? defaultTheme
  return plugin(function ({ addBase, addVariant }: PluginAPI) {
    addDarkVariant(addVariant)
    addBase(asBase(mergeBase([pluginBase(preset), parseLayoutCss(LAYOUT_GRID_CSS)])))
  }, semanticPluginTheme)
}

type LayoutDecls = Record<string, string | Record<string, string>>

function declarationBlock(body: string): Record<string, string> {
  const decls: Record<string, string> = {}
  for (const part of body.split(';')) {
    const colon = part.indexOf(':')
    if (colon === -1) continue
    const prop = part.slice(0, colon).trim()
    const value = part.slice(colon + 1).trim()
    if (prop && value) decls[prop] = value
  }
  return decls
}

/** Turn the static layout sheet into the object shape `addBase` accepts. */
function parseLayoutCss(css: string): Record<string, LayoutDecls> {
  const root: Record<string, LayoutDecls> = {}
  const source = css.replace(/\/\*[\s\S]*?\*\//g, '')
  const stack: string[] = []
  let buffer = ''

  for (let i = 0; i < source.length; i += 1) {
    const ch = source[i]
    if (ch === '{') {
      stack.push(buffer.trim())
      buffer = ''
      continue
    }
    if (ch === '}') {
      const selector = stack.pop() ?? ''
      const body = buffer
      buffer = ''
      if (!selector || selector.startsWith('@')) continue
      const atRules = stack.filter((item) => item.startsWith('@'))
      const decls = declarationBlock(body)
      if (Object.keys(decls).length === 0) continue
      if (atRules.length === 1) {
        const at = atRules[0]!
        const nested = root[at] ?? {}
        nested[selector.trim()] = decls
        root[at] = nested
      } else if (atRules.length === 0) {
        root[selector.trim()] = { ...(root[selector.trim()] ?? {}), ...decls }
      }
      continue
    }
    buffer += ch
  }

  return root
}

export default tigercatPlugin
