/**
 * Request-scoped theme application.
 *
 * Each browser root (and each server render) owns a scope. CSS variables are
 * written into a style element on that root so light and `.dark` can disagree
 * without a process-wide singleton. `auto` does not stamp `.dark`; the first
 * paint follows the class or `data-tiger-color-scheme` already on the root.
 */

import type { ThemeConfig, ThemePreset, ColorScheme } from '../types/theme'
import { isAllowedThemeValue } from '../theme-runtime'
import { isBrowser } from '../utils/env'
import { devWarn } from '../utils/dev-warn'
import { isElementOfAnyRealm } from '../utils/node-realm'
import { defaultTheme } from './default/theme'
import { vibrantTheme } from './vibrant/theme'
import { professionalTheme } from './professional/theme'
import { minimalTheme } from './minimal/theme'
import { naturalTheme } from './natural/theme'
import { modernTheme } from './modern/theme'
import { highContrastTheme } from './high-contrast/theme'
import { resolveThemeConfig, themeConfigOwnCssVars, themeConfigToCssVars } from './theme-config'

const builtInPresets = [
  defaultTheme,
  vibrantTheme,
  professionalTheme,
  minimalTheme,
  naturalTheme,
  modernTheme,
  highContrastTheme
]

// The conversions are pure and live in their own module so the Tailwind plugin
// can import them without pulling in this registry and its seven presets.
export {
  mergeThemeConfig,
  THEME_CONFIG_CSS_VARS,
  THEME_TRANSITION_PROPERTIES,
  themeConfigOwnCssVars,
  themeConfigToCssVars,
  themeTransitionValue
} from './theme-config'

/** Resolves a preset against the default theme unless another fallback is given. */
export function resolvePresetThemeConfig(
  preset: ThemePreset | undefined,
  scheme: 'light' | 'dark',
  fallback: ThemePreset = defaultTheme
): ThemeConfig {
  return resolveThemeConfig(preset, scheme, fallback)
}

export interface ThemeChangeEvent {
  theme: string
  colorScheme: 'light' | 'dark'
}

export type ThemeChangeListener = (event: ThemeChangeEvent) => void

export const THEME_ROOT_ATTRIBUTE = 'data-tiger-theme-scope'

/**
 * Nearest ancestor (including the node itself) marked as a theme root.
 * Portals use this instead of always attaching to `documentElement`.
 */
export function nearestThemeRoot(node: Node | null): HTMLElement | null {
  if (!node) return null
  const element = isElementOfAnyRealm(node) ? node : node.parentElement
  if (!element) return null
  return element.closest<HTMLElement>(`[${THEME_ROOT_ATTRIBUTE}]`)
}

export interface TigerThemeScopeOptions {
  root?: HTMLElement | null
  theme?: string
  colorScheme?: ColorScheme
  /**
   * Child root. Only variables this preset sets are written, so parent
   * custom properties keep inheriting.
   */
  nested?: boolean
}

export interface TigerThemeScope {
  registerTheme(preset: ThemePreset): void
  getTheme(name: string): ThemePreset | undefined
  getAvailableThemes(): string[]
  getCurrentTheme(): string
  getResolvedColorScheme(): 'light' | 'dark'
  getColorScheme(): ColorScheme
  setTheme(name: string): void
  defineTheme(preset: ThemePreset): void
  setColorScheme(scheme: ColorScheme): void
  /**
   * Sets the theme and color scheme, then paints once. An unregistered theme
   * is rejected the way `setTheme` rejects it, so the current theme is kept.
   * Optional only so an existing `TigerThemeScope` implementer needs no
   * change; every scope from `createTigerThemeScope` has it.
   */
  setThemeAndColorScheme?(theme: string, colorScheme: ColorScheme): void
  onChange(listener: ThemeChangeListener): () => void
  apply(): void
  dispose(): void
}

let nextScopeId = 0

/** Root state the scope found before its first write, restored on release/dispose. */
interface RootSnapshot {
  hasClass: boolean
  hasStyle: boolean
  themeScopeAttr: string | null
  themeAttr: string | null
  darkClass: boolean
  colorSchemeStyle: string
  colorSchemeAttr: string | null
}

interface SchemeStamp {
  attr: string
  darkClass: boolean
  colorSchemeStyle: string
}

interface ScopeRootRecord {
  scopeId: string
  theme: string
  stamp: SchemeStamp | null
  seq: number
}

interface RootScopeRegistry {
  baseSnapshot: RootSnapshot
  records: ScopeRootRecord[]
  nextSeq: number
  schemeExternallyModified: boolean
}

/** Active scopes per root; weak keys so disposed or detached roots are not retained. */
const rootScopeRegistries = new WeakMap<HTMLElement, RootScopeRegistry>()

function readRootSnapshot(root: HTMLElement): RootSnapshot {
  return {
    hasClass: root.hasAttribute('class'),
    hasStyle: root.hasAttribute('style'),
    themeScopeAttr: root.getAttribute('data-tiger-theme-scope'),
    themeAttr: root.getAttribute('data-tiger-theme'),
    darkClass: root.classList.contains('dark'),
    colorSchemeStyle: root.style.colorScheme,
    colorSchemeAttr: root.getAttribute('data-tiger-color-scheme')
  }
}

function latestStampedPeer(records: ScopeRootRecord[]): ScopeRootRecord | undefined {
  for (let i = records.length - 1; i >= 0; i -= 1) {
    if (records[i].stamp) return records[i]
  }
  return undefined
}

function schemeMatchesStamp(root: HTMLElement, stamp: SchemeStamp): boolean {
  return (
    root.classList.contains('dark') === stamp.darkClass &&
    root.style.colorScheme === stamp.colorSchemeStyle &&
    root.getAttribute('data-tiger-color-scheme') === stamp.attr
  )
}

function peerRestoreSnapshot(peer: ScopeRootRecord, base: RootSnapshot): RootSnapshot {
  const stamp = peer.stamp!
  return {
    hasClass: base.hasClass,
    hasStyle: base.hasStyle,
    themeScopeAttr: peer.scopeId,
    themeAttr: peer.theme,
    darkClass: stamp.darkClass,
    colorSchemeStyle: stamp.colorSchemeStyle,
    colorSchemeAttr: stamp.attr
  }
}

function isCoherentScheme(darkClass: boolean, style: string, attr: string | null): boolean {
  if (darkClass && style === 'dark' && attr === 'dark') return true
  if (!darkClass && style === 'light' && attr === 'light') return true
  return !darkClass && style === '' && attr === null
}

function readExplicitScheme(root: HTMLElement | null): 'light' | 'dark' | null {
  if (!root) return null
  const attr = root.getAttribute('data-tiger-color-scheme')
  if (attr === 'dark' || attr === 'light') return attr
  if (root.classList.contains('dark')) return 'dark'
  return null
}

/**
 * Scheme the scoped stylesheet actually paints for an `auto` scope: the root's
 * own attribute/class wins, then the `.dark <scope>` rule — an ancestor dark
 * class — applies unless the root explicitly says light.
 */
function readScopedScheme(root: HTMLElement | null): 'light' | 'dark' {
  const own = readExplicitScheme(root)
  if (own) return own
  if (root?.parentElement?.closest('.dark')) return 'dark'
  return 'light'
}

function decls(vars: Record<string, string>): string {
  return Object.entries(vars)
    .filter(([, value]) => isAllowedThemeValue(value))
    .map(([name, value]) => `${name}:${value}`)
    .join(';')
}

export function createTigerThemeScope(options: TigerThemeScopeOptions = {}): TigerThemeScope {
  const presets = new Map<string, ThemePreset>()
  for (const preset of builtInPresets) presets.set(preset.name, preset)

  const nested = options.nested === true
  let currentThemeName = options.theme ?? 'default'
  let colorScheme: ColorScheme = options.colorScheme ?? 'auto'
  let root =
    options.root === undefined ? (isBrowser() ? document.documentElement : null) : options.root
  const scopeId = `tiger-theme-${++nextScopeId}`
  let styleEl: HTMLStyleElement | null = null
  let rootSnapshot: RootSnapshot | null = null
  let rootSnapshotSeq: number | null = null
  let rootSnapshotSchemePeerId: string | null = null
  let schemeStamp: { attr: string; darkClass: boolean; colorSchemeStyle: string } | null = null
  const listeners: ThemeChangeListener[] = []

  /** Takes a registered theme name and warns otherwise, keeping the current theme. */
  function acceptThemeName(name: string): boolean {
    if (presets.has(name)) return true
    devWarn(`themeScope.setTheme.${name}`, `[Tigercat] Theme "${name}" is not registered.`)
    return false
  }

  function resolved(): 'light' | 'dark' {
    if (colorScheme === 'dark' || colorScheme === 'light') return colorScheme
    return readScopedScheme(root)
  }

  function ensureStyle(): HTMLStyleElement | null {
    if (!isBrowser() || !root) return null
    const doc = root.ownerDocument
    if (!styleEl || styleEl.ownerDocument !== doc) {
      styleEl = doc.createElement('style')
      styleEl.setAttribute('data-tiger-theme-style', scopeId)
      doc.head.appendChild(styleEl)
    }
    return styleEl
  }

  /**
   * Restore scheme fields while the root still holds what this scope wrote.
   * `restoreTo` comes from a living stamped peer, the pre-stamp baseline, or a
   * still-current root snapshot; never from a released peer. Unchanged values
   * are not rewritten.
   */
  function releaseScheme(restoreTo: RootSnapshot): void {
    if (!root || !schemeStamp) return
    const targetRoot = root
    const stamp = schemeStamp
    const nextDark = restoreTo.darkClass
    const nextStyle = restoreTo.colorSchemeStyle
    const nextAttr = restoreTo.colorSchemeAttr
    const targetCoherent = isCoherentScheme(nextDark, nextStyle, nextAttr)

    const currentDark = targetRoot.classList.contains('dark')
    const currentStyle = targetRoot.style.colorScheme
    const currentAttr = targetRoot.getAttribute('data-tiger-color-scheme')
    const coherentNow = isCoherentScheme(currentDark, currentStyle, currentAttr)
    let changedScheme = false

    if (!coherentNow) {
      // External or preset partial state: per-field guard, same as the base guard.
      if (currentDark === stamp.darkClass && currentDark !== nextDark) {
        targetRoot.classList.toggle('dark', nextDark)
        changedScheme = true
      }
      if (currentStyle === stamp.colorSchemeStyle && currentStyle !== nextStyle) {
        targetRoot.style.colorScheme = nextStyle
        changedScheme = true
      }
      if (currentAttr === stamp.attr) {
        if (nextAttr === null) {
          if (currentAttr !== null) {
            targetRoot.removeAttribute('data-tiger-color-scheme')
            changedScheme = true
          }
        } else if (currentAttr !== nextAttr) {
          targetRoot.setAttribute('data-tiger-color-scheme', nextAttr)
          changedScheme = true
        }
      }
    } else if (
      currentDark === stamp.darkClass &&
      currentStyle === stamp.colorSchemeStyle &&
      currentAttr === stamp.attr
    ) {
      // All three scheme fields still hold this scope's own stamp: restore all
      // of them from one source so they cannot end up split.
      if (currentDark !== nextDark) {
        targetRoot.classList.toggle('dark', nextDark)
        changedScheme = true
      }
      if (currentStyle !== nextStyle) {
        targetRoot.style.colorScheme = nextStyle
        changedScheme = true
      }
      if (nextAttr === null) {
        if (currentAttr !== null) {
          targetRoot.removeAttribute('data-tiger-color-scheme')
          changedScheme = true
        }
      } else if (currentAttr !== nextAttr) {
        targetRoot.setAttribute('data-tiger-color-scheme', nextAttr)
        changedScheme = true
      }
    }
    // Otherwise a living peer, baseline restore, or external writer already
    // left a coherent scheme on the root: keep it untouched.
    if (changedScheme && targetCoherent) {
      const registry = rootScopeRegistries.get(targetRoot)
      if (registry) registry.schemeExternallyModified = false
    }

    if (
      !nextDark &&
      nextAttr === null &&
      targetRoot.classList.length === 0 &&
      !restoreTo.hasClass &&
      targetRoot.hasAttribute('class')
    ) {
      targetRoot.removeAttribute('class')
    }

    // Remove an un-preset empty `style` attribute only after every `.style`
    // write above and without touching `.style` afterwards: Blink otherwise
    // flushes the empty declaration back as `style=""` when it syncs.
    if (
      nextStyle === '' &&
      targetRoot.style.colorScheme === '' &&
      !restoreTo.hasStyle &&
      targetRoot.getAttribute('style') === ''
    ) {
      targetRoot.removeAttribute('style')
    }
    schemeStamp = null
  }

  /**
   * Release this scope's root markers. While a living peer holds the root
   * marker, scheme fields are released only by the latest non-auto writer (by
   * registration order, before removing this record). Once a writer notices
   * the root scheme no longer matches its stamp, non-current releases and
   * switches to auto leave scheme fields alone until the next non-auto apply
   * or a library restore writes them again.
   */
  function releaseRoot(): void {
    if (!root || !rootSnapshot) return
    const targetRoot = root
    const registry = rootScopeRegistries.get(targetRoot)
    const base = registry?.baseSnapshot ?? rootSnapshot
    const currentScopeAttr = targetRoot.getAttribute('data-tiger-theme-scope')
    const currentThemeAttr = targetRoot.getAttribute('data-tiger-theme')
    const wasLatestStamped = latestStampedPeer(registry?.records ?? [])?.scopeId === scopeId
    const externallyModifiedBefore = Boolean(registry?.schemeExternallyModified)
    if (
      registry &&
      schemeStamp &&
      wasLatestStamped &&
      !schemeMatchesStamp(targetRoot, schemeStamp)
    ) {
      registry.schemeExternallyModified = true
    }
    const canReleaseScheme = Boolean(registry && !externallyModifiedBefore && wasLatestStamped)

    if (registry) {
      registry.records = registry.records.filter((item) => item.scopeId !== scopeId)
      if (registry.records.length === 0) rootScopeRegistries.delete(targetRoot)
    }
    const remaining = registry?.records ?? []
    const isLivingScope = (id: string | null): boolean =>
      id !== null && remaining.some((item) => item.scopeId === id)
    const peerOwnsRoot = currentScopeAttr !== scopeId && isLivingScope(currentScopeAttr)

    if (currentScopeAttr !== scopeId && currentScopeAttr !== null && !peerOwnsRoot) {
      // An external writer owns the root marker now; leave root DOM alone.
      rootSnapshot = null
      rootSnapshotSeq = null
      rootSnapshotSchemePeerId = null
      schemeStamp = null
      return
    }

    const top = remaining[remaining.length - 1]
    const topStamped = latestStampedPeer(remaining)
    const snapshotSource =
      rootSnapshotSchemePeerId === null
        ? null
        : remaining.find((item) => item.scopeId === rootSnapshotSchemePeerId)
    const snapshotSourceAlive =
      rootSnapshotSchemePeerId === null ||
      Boolean(
        snapshotSource?.stamp &&
        snapshotSource.stamp.attr === rootSnapshot.colorSchemeAttr &&
        snapshotSource.stamp.darkClass === rootSnapshot.darkClass &&
        snapshotSource.stamp.colorSchemeStyle === rootSnapshot.colorSchemeStyle
      )
    const snapshotStillCurrent =
      snapshotSourceAlive &&
      rootSnapshotSeq === (top?.seq ?? 0) &&
      (rootSnapshot.themeScopeAttr === null ||
        rootSnapshot.themeScopeAttr === base.themeScopeAttr ||
        isLivingScope(rootSnapshot.themeScopeAttr))
    const fallback = topStamped ? peerRestoreSnapshot(topStamped, base) : base

    if (peerOwnsRoot) {
      if (canReleaseScheme && schemeStamp && schemeMatchesStamp(targetRoot, schemeStamp)) {
        releaseScheme(fallback)
      }
      rootSnapshot = null
      rootSnapshotSeq = null
      rootSnapshotSchemePeerId = null
      schemeStamp = null
      return
    }

    const target = snapshotStillCurrent ? rootSnapshot : fallback
    if (canReleaseScheme) releaseScheme(target)

    const scopeOwned = currentScopeAttr === scopeId
    const nextTheme = target.themeAttr
    if (scopeOwned && currentThemeAttr !== nextTheme) {
      if (nextTheme === null) targetRoot.removeAttribute('data-tiger-theme')
      else targetRoot.setAttribute('data-tiger-theme', nextTheme)
    }

    const nextScope = target.themeScopeAttr
    if (scopeOwned) {
      if (nextScope === null) {
        if (currentScopeAttr !== null) targetRoot.removeAttribute('data-tiger-theme-scope')
      } else if (currentScopeAttr !== nextScope) {
        targetRoot.setAttribute('data-tiger-theme-scope', nextScope)
      }
    }

    rootSnapshot = null
    rootSnapshotSeq = null
    rootSnapshotSchemePeerId = null
    schemeStamp = null
  }

  function apply(): void {
    if (!presets.has(currentThemeName)) {
      devWarn(
        `themeScope.setTheme.${currentThemeName}`,
        `[Tigercat] Theme "${currentThemeName}" is not registered.`
      )
      return
    }
    const preset = presets.get(currentThemeName)
    const lightSource = nested ? (preset?.light ?? {}) : resolvePresetThemeConfig(preset, 'light')
    const darkSource = nested ? (preset?.dark ?? {}) : resolvePresetThemeConfig(preset, 'dark')
    const lightVars = nested
      ? themeConfigOwnCssVars(lightSource)
      : themeConfigToCssVars(lightSource)
    const darkVars = nested ? themeConfigOwnCssVars(darkSource) : themeConfigToCssVars(darkSource)
    const light = decls(lightVars)
    const dark = decls(darkVars)
    const selector = `[data-tiger-theme-scope="${scopeId}"]`
    // A scheme changes text tokens. The same root has to paint the canvas or
    // light text sits on whatever surface is behind the provider.
    const canvas = 'background-color:var(--tiger-surface);color:var(--tiger-text)'
    const css = [
      `${selector}{${light};${canvas}}`,
      `${selector}[data-tiger-color-scheme="dark"],${selector}.dark:not([data-tiger-color-scheme="light"]){${dark}}`,
      `.dark ${selector}:not([data-tiger-color-scheme="light"]){${dark}}`
    ].join('')

    if (root && isBrowser()) {
      let registry = rootScopeRegistries.get(root)
      if (!registry) {
        registry = {
          baseSnapshot: readRootSnapshot(root),
          records: [],
          nextSeq: 0,
          schemeExternallyModified: false
        }
        rootScopeRegistries.set(root, registry)
      }
      const wasLatestStamped = latestStampedPeer(registry.records)?.scopeId === scopeId
      const externallyModifiedBefore = registry.schemeExternallyModified
      if (schemeStamp && wasLatestStamped && !schemeMatchesStamp(root, schemeStamp)) {
        registry.schemeExternallyModified = true
      }
      if (rootSnapshot === null) {
        rootSnapshot = readRootSnapshot(root)
        rootSnapshotSeq = registry.records[registry.records.length - 1]?.seq ?? 0
        const source = latestStampedPeer(registry.records)
        rootSnapshotSchemePeerId =
          source?.stamp &&
          source.stamp.attr === rootSnapshot.colorSchemeAttr &&
          source.stamp.darkClass === rootSnapshot.darkClass &&
          source.stamp.colorSchemeStyle === rootSnapshot.colorSchemeStyle
            ? source.scopeId
            : null
      }
      registry.records = [
        ...registry.records.filter((item) => item.scopeId !== scopeId),
        { scopeId, theme: currentThemeName, stamp: null, seq: ++registry.nextSeq }
      ]
      const record = registry.records[registry.records.length - 1]
      root.setAttribute('data-tiger-theme-scope', scopeId)
      root.setAttribute('data-tiger-theme', currentThemeName)
      if (colorScheme === 'auto') {
        if (wasLatestStamped && !externallyModifiedBefore) {
          const others = registry.records.filter((item) => item.scopeId !== scopeId)
          const peer = latestStampedPeer(others)
          releaseScheme(
            peer ? peerRestoreSnapshot(peer, registry.baseSnapshot) : registry.baseSnapshot
          )
        }
        schemeStamp = null
        record.stamp = null
      } else {
        root.setAttribute('data-tiger-color-scheme', colorScheme)
        root.classList.toggle('dark', colorScheme === 'dark')
        root.style.colorScheme = colorScheme
        registry.schemeExternallyModified = false
        schemeStamp = {
          attr: colorScheme,
          darkClass: colorScheme === 'dark',
          colorSchemeStyle: colorScheme
        }
        record.stamp = schemeStamp
      }
      const style = ensureStyle()
      if (style) style.textContent = css
    }

    const event: ThemeChangeEvent = { theme: currentThemeName, colorScheme: resolved() }
    for (const listener of listeners) listener(event)
  }

  const scope: TigerThemeScope = {
    registerTheme(preset) {
      presets.set(preset.name, preset)
    },
    getTheme(name) {
      return presets.get(name)
    },
    getAvailableThemes() {
      return Array.from(presets.keys())
    },
    getCurrentTheme() {
      return currentThemeName
    },
    getResolvedColorScheme() {
      return resolved()
    },
    getColorScheme() {
      return colorScheme
    },
    setTheme(name) {
      if (!acceptThemeName(name)) return
      currentThemeName = name
      apply()
    },
    defineTheme(preset) {
      presets.set(preset.name, preset)
      currentThemeName = preset.name
      apply()
    },
    setColorScheme(scheme) {
      colorScheme = scheme
      apply()
    },
    setThemeAndColorScheme(name, scheme) {
      if (acceptThemeName(name)) currentThemeName = name
      colorScheme = scheme
      apply()
    },
    onChange(listener) {
      listeners.push(listener)
      return () => {
        const index = listeners.indexOf(listener)
        if (index !== -1) listeners.splice(index, 1)
      }
    },
    apply,
    dispose() {
      styleEl?.remove()
      styleEl = null
      releaseRoot()
      listeners.length = 0
      root = null
    }
  }

  return scope
}

export function readTigerDocumentTheme(root?: HTMLElement | null): {
  theme: string
  colorScheme: 'light' | 'dark'
} {
  const target = root === undefined ? (isBrowser() ? document.documentElement : null) : root
  const theme = target?.getAttribute('data-tiger-theme') || 'default'
  const explicit = readExplicitScheme(target)
  return { theme, colorScheme: explicit ?? 'light' }
}
