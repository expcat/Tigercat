/**
 * @vitest-environment node
 */
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { LAYOUT_GRID_CSS, THEME_CSS_VARS } from '@expcat/tigercat-core'

const indexSource = readFileSync(
  new URL('../../packages/core/src/index.ts', import.meta.url),
  'utf8'
)
const stylesSource = readFileSync(
  new URL('../../packages/core/src/utils/styles/index.ts', import.meta.url),
  'utf8'
)
const packageJson = JSON.parse(
  readFileSync(new URL('../../packages/core/package.json', import.meta.url), 'utf8')
) as { sideEffects: boolean }

describe('foundation entry', () => {
  it('keeps Tailwind, heavy modules and style reducers out of root barrels', () => {
    expect(indexSource).not.toMatch(/tailwind-plugin|tailwindcss/)
    expect(indexSource).not.toMatch(/export const version/)
    expect(packageJson.sideEffects).toBe(false)
    expect(stylesSource).not.toMatch(
      /form-validation|workflow-runtime|tree-controller|menu-controller|navigation-menu-controller|chart-interaction/
    )
    expect(stylesSource).not.toMatch(/internal\//)
  })

  it('layout geometry is static media CSS', () => {
    expect(LAYOUT_GRID_CSS).toContain('@media (min-width:')
    expect(LAYOUT_GRID_CSS).not.toContain('data-tiger-bp')
    expect(LAYOUT_GRID_CSS).not.toContain('row-reverse')
    expect(THEME_CSS_VARS).not.toHaveProperty('textMuted')
    expect(THEME_CSS_VARS).not.toHaveProperty('fill')
    expect(THEME_CSS_VARS).not.toHaveProperty('bg')
  })
})
