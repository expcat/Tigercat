---
name: tigercat-theme
description: Tigercat theme configuration for Tailwind CSS v4, CSS variables, dark mode, and motion
---

# Theme

Tigercat is Tailwind CSS v4-only. Full app CSS lives in [getting-started.md](getting-started.md).
One plugin line: `@plugin "@expcat/tigercat-core/tailwind"`.

The runtime variables components read (`--tiger-primary`, `--tiger-radius-md`,
`--tiger-transition-base`, …) are the public theme API. `tokens.json` generates those names.
Do not load a second palette, alias variables, or a `data-tiger-style` layer.

First paint comes from the plugin (`:root` / `.dark`). `colorScheme="auto"` does not stamp
`.dark`; it follows the class or `data-tiger-color-scheme` already on `<html>`. When both
are present, `data-tiger-color-scheme="light"` wins over a `dark` class.

## Runtime API

`ConfigProvider` (`theme` / `colorScheme` / `dir`) is the app entry. The outermost mounted
provider owns `<html>`: theme, color scheme, `dir`, and `lang`. Nested providers update
`useTigerConfig()` and apply an explicit theme to their subtree. Each root keeps its own scope.
An earlier root unmounting does not clear a later sibling's `dir`.
`<html>` is the document element of the document that holds this provider's host element
(`app.mount`, Teleport, or Portal target), so a root provider mounted into an iframe writes
the iframe's `<html>` and registers its locale owner there, not on the main document.

`lang` on `<html>` is this layer's locale id (`locale.locale`). A locale overlay with no id
does not replace an existing `lang`.

```ts
import {
  createTigerThemeScope,
  isBrowser,
  readTigerDocumentTheme,
  setCssVarsCached,
  THEME_CSS_VARS
} from '@expcat/tigercat-core'

const scope = createTigerThemeScope()
scope.setTheme('high-contrast')
scope.setColorScheme('light') // 'light' | 'dark' | 'auto'
if (isBrowser()) {
  const el = document.documentElement
  setCssVarsCached(el, { [THEME_CSS_VARS.primary]: '#2563eb' })
  const primary = getComputedStyle(el).getPropertyValue(THEME_CSS_VARS.primary).trim() || undefined
}
readTigerDocumentTheme() // { theme, colorScheme: 'light' | 'dark' }
scope.dispose()
```

A scope merges the preset onto the default theme for that scheme, then writes colors, radius,
typography, motion, and spacing. Switching scheme does not drop radius or motion.

`setThemeAndColorScheme(theme, scheme)` sets both and paints once, so prefer it when both
change together. An unregistered theme is rejected the way `setTheme` rejects it: the current
theme is kept and the scheme still applies.

For a local override, read and write on the same host element. `THEME_CSS_VARS` uses canonical
keys (`textSecondary`, `surfaceMuted`, `surface`). There is no `textMuted` / `fill` / `bg` alias.

Solid fills use on-color tokens: `--tiger-primary-foreground`, `--tiger-secondary-foreground`,
`--tiger-error-foreground`.

Layout, Menu, PageHeader and DataTableWithToolbar structural separators use 30% of
`--tiger-border`; default/success/warning Tag outlines follow the same treatment.
Input borders retain their full token contrast. Menu selected backgrounds use the
outline-hover token without a competing transparent background.

ActivityFeed stacks timestamps below wrapping titles on narrow screens. WorkflowDesigner
summary titles and type badges wrap without squeezing their labels.

## Switches

| Need           | How                                                                                  |
| -------------- | ------------------------------------------------------------------------------------ |
| Dark mode      | `<ConfigProvider colorScheme="dark">` or `<html class="dark">` before paint          |
| Modern visuals | `<ConfigProvider theme="modern">` or `createTigercatPlugin({ preset: modernTheme })` |
| High contrast  | `<ConfigProvider theme="high-contrast">`                                             |
| Reduced motion | One `prefers-reduced-motion` switch sets duration variables to `0ms`                 |
| RTL            | `dir` on ConfigProvider, or locale `direction`. See [i18n.md](i18n.md)               |

`theme` on the document is `data-tiger-theme`. The scope root paints
`background-color: var(--tiger-surface)` and `color: var(--tiger-text)` with the active scheme.

A nested provider that sets `theme` restyles that subtree. It uses its own `colorScheme`, or the
parent scheme when it does not set one. `document={false}` supplies context only and lets a
descendant own `<html>`.

## Motion

Durations are `--tiger-motion-duration-quick`, `--tiger-motion-duration-base`, and
`--tiger-motion-duration-slow`. Easing is `--tiger-motion-ease-standard`. Transitions list
properties; they do not use `all`.

```ts
import {
  createMotionSequence,
  getComponentMotionStyle,
  getComponentMotionTransition,
  getStaggeredMotionStyle,
  injectViewTransitionStyles,
  startTigercatViewTransition
} from '@expcat/tigercat-core'
```

Component motion should read those variables. Route transitions use `startTigercatViewTransition()`
and degrade when View Transitions or reduced motion are unavailable.

Under `prefers-reduced-motion: reduce`, `tokens.css` and the plugin also zero animation and
transition delays and set `scroll-behavior: auto` on `.tiger-motion-aware` and
`[data-tiger-motion]`. Those three carry no `!important`, so author rules still override them.

Next: [getting-started.md](getting-started.md) · [tokens.md](tokens.md) · [i18n.md](i18n.md)
