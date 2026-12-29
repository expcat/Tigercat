import { expect, test } from '@playwright/test'
import { exampleApps, openDemo } from './example-helpers'

const [vueApp, reactApp] = exampleApps

for (const app of exampleApps) {
  test(`${app.framework} example source can be edited, run and reset`, async ({ page }) => {
    test.setTimeout(45_000)
    const { moduleRoot, preview } = await openDemo(page, app.baseUrl, 'button', 'button-01')
    const editedLabel = `${app.framework} 已编辑按钮`
    const sourceLabel = '小号'

    await expect(moduleRoot.locator('iframe')).not.toHaveAttribute('sandbox', /allow-same-origin/)
    expect(
      await preview.locator('body').evaluate(() => {
        try {
          void parent.document
          return false
        } catch (error) {
          return error instanceof DOMException && error.name === 'SecurityError'
        }
      })
    ).toBe(true)
    await expect(preview.getByRole('button', { name: sourceLabel, exact: true })).toBeVisible()
    await moduleRoot.getByTestId('demo-edit-source').click()
    const editor = moduleRoot.getByRole('textbox', { name: /Code editor|代码编辑器/ })
    const source = await editor.inputValue()
    await editor.fill(source.replace(sourceLabel, editedLabel))
    await expect(moduleRoot.getByTestId('demo-reset')).toBeEnabled()

    await moduleRoot.getByTestId('demo-run').click()
    await expect(preview.getByRole('button', { name: editedLabel, exact: true })).toBeVisible()
    await expect(moduleRoot.locator('[role="alert"]')).toHaveCount(0)

    await moduleRoot.getByTestId('demo-reset').click()
    await expect(preview.getByRole('button', { name: sourceLabel, exact: true })).toBeVisible({
      timeout: 15_000
    })
    await expect(preview.getByRole('button', { name: editedLabel, exact: true })).toHaveCount(0)
  })
}

test('Vue overlay remains inside its independent sandbox', async ({ page }) => {
  test.setTimeout(45_000)
  const { preview } = await openDemo(page, vueApp.baseUrl, 'modal', 'modal-01')
  await preview.getByRole('button', { name: '打开对话框', exact: true }).click()
  await expect(preview.getByRole('dialog', { name: '基本对话框', exact: true })).toBeVisible()
  await expect(page.locator('body > [role="dialog"]')).toHaveCount(0)
})

test('compile errors preserve the last successful preview', async ({ page }) => {
  test.setTimeout(45_000)
  const { moduleRoot, preview } = await openDemo(page, reactApp.baseUrl, 'button', 'button-01')
  await expect(preview.getByRole('button', { name: '提交中', exact: true })).toBeVisible()
  await moduleRoot.getByTestId('demo-edit-source').click()
  await moduleRoot
    .getByRole('textbox', { name: /Code editor|代码编辑器/ })
    .fill('export default function App( {')
  await moduleRoot.getByTestId('demo-run').click()
  await expect(moduleRoot.locator('[role="alert"]')).toBeVisible()
  await expect(preview.getByRole('button', { name: '提交中', exact: true })).toBeVisible()
})

for (const app of exampleApps) {
  test(`${app.framework} chart interaction preview height and hover tooltip stay stable`, async ({
    page
  }) => {
    test.setTimeout(60_000)
    const { moduleRoot, preview } = await openDemo(
      page,
      app.baseUrl,
      'use-chart-interaction',
      'use-chart-interaction-02'
    )
    const iframe = moduleRoot.locator('iframe')
    await iframe.scrollIntoViewIfNeeded()
    const svg = preview.locator('svg[data-chart-canvas][data-chart-plot="ready"]')
    await expect(svg).toBeVisible()

    const svgHeightsPromise = svg.evaluate(async (el) => {
      const host = el.closest('[data-chart-canvas-host]') as HTMLElement | null
      const start = performance.now()
      const values: Array<[number, number]> = []
      while (performance.now() - start < 3000) {
        values.push([Number(el.getAttribute('height')), host?.getBoundingClientRect().height ?? 0])
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }
      return values
    })
    const iframeHeightsPromise = iframe.evaluate(async (el) => {
      const start = performance.now()
      const values: number[] = []
      while (performance.now() - start < 3000) {
        values.push(el.getBoundingClientRect().height)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }
      return values
    })
    const [svgHeights, iframeHeights] = await Promise.all([svgHeightsPromise, iframeHeightsPromise])

    expect(svgHeights.length).toBeGreaterThan(10)
    expect(iframeHeights.length).toBeGreaterThan(10)
    const svgOnly = svgHeights.map(([height]) => height)
    const hostOnly = svgHeights.map(([, height]) => height)
    expect(Math.max(...svgOnly) - Math.min(...svgOnly)).toBeLessThanOrEqual(1)
    expect(Math.max(...hostOnly) - Math.min(...hostOnly)).toBeLessThanOrEqual(1)
    expect(Math.max(...iframeHeights) - Math.min(...iframeHeights)).toBeLessThanOrEqual(1)
    expect(svgOnly.every((height) => height >= 240)).toBe(true)
    expect(hostOnly.every((height) => height >= 240)).toBe(true)

    const bar = preview.getByRole('button', { name: 'Q2 订单量 68', exact: true })
    const otherBar = preview.getByRole('button', { name: 'Q1 订单量 42', exact: true })
    await bar.scrollIntoViewIfNeeded()
    await bar.hover()
    await expect(preview.getByRole('tooltip')).toBeVisible()
    await expect(bar).toHaveAttribute('opacity', '1')
    await expect(otherBar).toHaveAttribute('opacity', '0.35')

    const hoverWatch = await bar.evaluate(async (el) => {
      const start = performance.now()
      const visibleSamples: boolean[] = []
      const tops: number[] = []
      while (performance.now() - start < 2600) {
        const tip = el.ownerDocument.querySelector('[role="tooltip"]')
        visibleSamples.push(Boolean(tip && tip.getBoundingClientRect().height > 0))
        tops.push(el.getBoundingClientRect().top)
        await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
      }
      return { visibleSamples, topSpread: Math.max(...tops) - Math.min(...tops) }
    })
    expect(hoverWatch.visibleSamples.every(Boolean)).toBe(true)
    expect(hoverWatch.topSpread).toBeLessThanOrEqual(1)
    await expect(preview.getByRole('tooltip')).toBeVisible()

    await bar.click()
    await expect(bar).toHaveAttribute('tabindex', '0')
    await page.mouse.move(0, 0)
    await expect(bar).toHaveAttribute('opacity', '1')
    await expect(otherBar).toHaveAttribute('opacity', '0.35')
  })
}
