/**
 * @vitest-environment happy-dom
 */

import { build } from 'esbuild'
import { describe, it, expect } from 'vitest'
import {
  iconNames,
  iconRegistry,
  extendedIcons,
  rocketIcon,
  gridIcon,
  chartPieIcon
} from '@expcat/tigercat-core/icons/registry'

describe('extended icons', () => {
  it('exposes standalone stroke definitions usable via the Icon `icon` prop', () => {
    expect(Object.keys(extendedIcons).length).toBeGreaterThan(50)
    for (const def of [rocketIcon, gridIcon, extendedIcons['sort-ascending']]) {
      expect(def.viewBox).toBe('0 0 24 24')
      expect(def.mode).toBe('stroke')
      expect(def.paths.length).toBeGreaterThan(0)
    }
    // Multi-path glyph survives the definition shape.
    expect(chartPieIcon.paths.length).toBe(2)
  })

  it('maps record keys to the same exported constants', () => {
    expect(extendedIcons.rocket).toBe(rocketIcon)
    expect(extendedIcons.grid).toBe(gridIcon)
    expect(extendedIcons['chart-pie']).toBe(chartPieIcon)
    expect(gridIcon).toBe(iconRegistry.dashboard)
    for (const name of [
      'fullscreen',
      'fullscreen-exit',
      'bolt',
      'chart-bar',
      'database'
    ] as const) {
      expect(extendedIcons[name]).toBe(iconRegistry[name])
    }
  })

  it('keeps standalone names out of the built-in registry', () => {
    for (const name of ['grid', 'rocket', 'sort-ascending', 'cart', 'play']) {
      expect(iconNames).not.toContain(name)
    }
  })

  it('bundles a standalone icon without retaining built-in paths', async () => {
    const { outputFiles } = await build({
      stdin: {
        contents: "export { rocketIcon } from './packages/core/src/utils/icons/registry'",
        resolveDir: process.cwd()
      },
      bundle: true,
      format: 'esm',
      minify: true,
      write: false
    })
    const bundle = outputFiles[0].text
    expect(bundle).toContain(rocketIcon.paths[0])
    expect(iconNames.filter((name) => bundle.includes(iconRegistry[name].paths[0]))).toEqual([])
  })
})
