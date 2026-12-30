import { expect, test } from '@playwright/test'
import { exampleApps, nativeControlTabKey, openDemo, revealDemoIframe } from './example-helpers'

for (const { framework, baseUrl } of exampleApps) {
  test.describe(`${framework} — Interaction flows`, () => {
    // Overlay iframes plus page chrome need more than Playwright Desktop 1280x720.
    test.use({ viewport: { width: 1280, height: 1400 } })

    test('Carousel keeps a drag that ends outside its viewport', async ({ page }) => {
      const { preview } = await openDemo(page, baseUrl, 'carousel', 'carousel-01')
      const viewport = preview.locator('[data-tiger-carousel-viewport]')
      await viewport.scrollIntoViewIfNeeded()
      const box = (await viewport.boundingBox())!
      const y = box.y + 24
      await page.mouse.move(box.x + box.width * 0.75, y)
      await page.mouse.down()
      await page.mouse.move(box.x - 12, y, { steps: 8 })
      await page.mouse.up()
      await expect(preview.locator('[data-tiger-carousel-tab="1"]')).toHaveAttribute(
        'aria-current',
        'true'
      )
    })

    test('LineChart tracks the final pointer position and dismisses on exit', async ({ page }) => {
      const { preview } = await openDemo(page, baseUrl, 'line-chart', 'line-chart-01')
      const plot = preview.locator('[data-plot-hit]')
      await plot.scrollIntoViewIfNeeded()
      const tooltip = preview.locator('[data-chart-tooltip]')
      const box = (await plot.boundingBox())!
      const y = box.y + box.height / 2
      const pointCenterX = async (index: number) => {
        const point = (await preview.locator(`[data-point-index="${index}"]`).boundingBox())!
        return point.x + point.width / 2
      }
      await page.mouse.move(await pointCenterX(1), y)
      await expect(tooltip).toContainText('180')
      const next = await pointCenterX(2)
      await page.mouse.move(next, y, { steps: 8 })
      await page.mouse.move(next, y)
      await expect(tooltip).toContainText('150')
      await page.mouse.move(box.x - 12, y)
      await expect(tooltip).toBeHidden()
    })

    test('Tabs keeps disabled panes unavailable in the overflow menu', async ({ page }) => {
      const { moduleRoot, preview } = await openDemo(page, baseUrl, 'tabs', 'tabs-04')
      const list = preview.locator('[role="tablist"][aria-orientation="vertical"]')
      const active = list.getByRole('tab', { name: '安全设置' })
      await expect(active).toBeVisible()
      // Leave room for the active tab only.
      await active.evaluate((tab) => {
        const list = tab.closest<HTMLElement>('[role="tablist"]')!
        list.style.maxHeight = `${tab.getBoundingClientRect().height}px`
      })
      await revealDemoIframe(moduleRoot)
      const more = preview.getByRole('button', { name: '更多', exact: true })
      await expect(more).toBeVisible()
      await more.click()
      const disabled = preview.getByRole('menuitem', { name: '基础信息' })
      await expect(disabled).toHaveAttribute('aria-disabled', 'true')
      await disabled.click({ force: true })
      await expect(active).toHaveAttribute('aria-selected', 'true')
      await expect(active).toHaveAttribute('tabindex', '0')
      await page.keyboard.press('Escape')
      await more.press('ArrowDown')
      await expect(preview.getByRole('menuitem', { name: '通知' })).toBeFocused()
      await page.keyboard.press('Enter')
      await expect(list.getByRole('tab', { name: '通知' })).toHaveAttribute('aria-selected', 'true')
    })

    test('gallery preview advances focus immediately after keyboard opening', async ({
      page,
      browserName
    }) => {
      const { preview } = await openDemo(page, baseUrl, 'gallery', 'gallery-01')
      const reverseTab = nativeControlTabKey(browserName, true)
      const tabKey = nativeControlTabKey(browserName)
      await preview.getByRole('button', { name: '湖面', exact: true }).focus()
      await page.keyboard.press('Enter')
      await page.keyboard.press(reverseTab)
      await page.keyboard.press(reverseTab)
      await expect(preview.getByRole('button', { name: '打开预览', exact: true })).toBeFocused()
      await page.keyboard.press('Enter')
      const dialog = preview.getByRole('dialog', { name: '图片预览', exact: true })
      await expect(dialog.locator('img')).toHaveAttribute('alt', '湖面')
      await expect(dialog.getByRole('button', { name: '关闭预览', exact: true })).toBeFocused()
      await page.keyboard.press(tabKey)
      await expect(dialog.getByRole('button', { name: '上一张图片', exact: true })).toBeFocused()
    })

    test('the slider follows CSS-inherited RTL for layout, pointer and keyboard', async ({
      page
    }) => {
      const { preview } = await openDemo(page, baseUrl, 'slider', 'slider-05')
      const thumb = preview.getByRole('slider', { name: 'Volume' })
      const position = () =>
        thumb.evaluate((element) => {
          const track = element.parentElement!.getBoundingClientRect()
          const box = element.getBoundingClientRect()
          return Math.round(((box.left + box.width / 2 - track.left) / track.width) * 100)
        })

      await expect.poll(position).toBe(70)
      await thumb.click()
      await expect(thumb).toHaveAttribute('aria-valuenow', '30')
      await thumb.press('ArrowRight')
      await expect(thumb).toHaveAttribute('aria-valuenow', '29')
      await expect.poll(position).toBe(71)

      const track = (await thumb.locator('..').boundingBox())!
      const y = track.y + track.height / 2
      await page.mouse.move(track.x + track.width * 0.71, y)
      await page.mouse.down()
      await page.mouse.move(track.x + track.width * 0.4, y)
      await page.mouse.up()
      await expect(thumb).toHaveAttribute('aria-valuenow', '60')
      await expect.poll(position).toBe(40)

      await preview.getByRole('button', { name: '0', exact: true }).click()
      await expect(thumb).toHaveAttribute('aria-valuenow', '0')
      await expect.poll(position).toBe(100)
    })

    test('modal form validates and submits', async ({ page }) => {
      const { moduleRoot, preview } = await openDemo(page, baseUrl, 'modal', 'modal-04')
      await preview.getByRole('button', { name: '编辑资料', exact: true }).click()
      const dialog = preview.getByRole('dialog').filter({ hasText: '编辑资料' })
      await expect(dialog).toBeVisible()
      await revealDemoIframe(moduleRoot)

      const initialDialogBox = await dialog.boundingBox()
      await dialog.locator('[aria-haspopup="listbox"]').click()
      const listbox = preview.getByRole('listbox')
      await expect(listbox).toBeVisible()
      const popupFitsViewport = await listbox.evaluate((element) => {
        const rect = element.getBoundingClientRect()
        return (
          rect.left >= 0 &&
          rect.top >= 0 &&
          rect.right <= document.documentElement.clientWidth &&
          rect.bottom <= document.documentElement.clientHeight
        )
      })
      expect(popupFitsViewport).toBe(true)
      const openDialogBox = await dialog.boundingBox()
      expect(openDialogBox?.width).toBe(initialDialogBox?.width)
      expect(openDialogBox?.height).toBe(initialDialogBox?.height)
      await listbox.getByRole('option').first().click()
      await expect(listbox).toBeHidden()

      await revealDemoIframe(moduleRoot)
      await dialog.getByRole('button', { name: '保存', exact: true }).click()
      await expect(dialog.getByText('请填写姓名')).toBeVisible()
      await dialog.getByPlaceholder('请输入姓名').fill('Tigercat User')
      await dialog.getByPlaceholder('name@example.com').fill('user@example.com')
      await revealDemoIframe(moduleRoot)
      await dialog.getByRole('button', { name: '保存', exact: true }).click()
      await expect(dialog).toBeHidden({ timeout: 3_000 })
    })

    test('drawer opens and closes from the footer action', async ({ page }) => {
      const { moduleRoot, preview } = await openDemo(page, baseUrl, 'drawer', 'drawer-01')
      await preview.getByRole('button', { name: '打开抽屉', exact: true }).click()
      const drawer = preview.getByRole('dialog').filter({ hasText: '基本抽屉' })
      await expect(drawer).toBeVisible()
      const initialDrawerBox = await drawer.boundingBox()
      await drawer.locator('[aria-haspopup="listbox"]').click()
      const listbox = preview.getByRole('listbox')
      await expect(listbox).toBeVisible()
      const openDrawerBox = await drawer.boundingBox()
      expect(openDrawerBox?.width).toBe(initialDrawerBox?.width)
      expect(openDrawerBox?.height).toBe(initialDrawerBox?.height)
      await listbox.getByRole('option', { name: 'Alice' }).click()
      await expect(listbox).toBeHidden()
      await revealDemoIframe(moduleRoot)
      // Footer Button has text 关闭; header X only has aria-label 关闭.
      await drawer.getByText('关闭', { exact: true }).click()
      await expect(drawer).toBeHidden()
    })

    test('workflow overflow confirmation uses the More button as its anchor', async ({ page }) => {
      const { moduleRoot, preview } = await openDemo(
        page,
        baseUrl,
        'workflow-viewer',
        'workflow-viewer-01'
      )
      for (const width of [1280, 390]) {
        await page.setViewportSize({ width, height: 1400 })
        await revealDemoIframe(moduleRoot)
        const more = preview.getByRole('button', { name: '更多', exact: true })
        await more.click()
        const pageItem = page.getByRole('menuitem', { name: '退回', exact: true })
        const frameItem = preview.getByRole('menuitem', { name: '退回', exact: true })
        await expect
          .poll(async () => (await pageItem.isVisible()) || (await frameItem.isVisible()))
          .toBe(true)
        await ((await pageItem.isVisible()) ? pageItem : frameItem).click()
        const dialog = preview.getByRole('dialog', { name: '确认退回？', exact: true })
        await expect(dialog).toBeVisible()
        await expect(more).toHaveAttribute('aria-controls', (await dialog.getAttribute('id')) ?? '')
        await expect
          .poll(async () => {
            const [anchor, popup] = await Promise.all([more.boundingBox(), dialog.boundingBox()])
            if (!anchor || !popup) return false
            const gap = Math.min(
              Math.abs(anchor.y - popup.y - popup.height),
              Math.abs(popup.y - anchor.y - anchor.height)
            )
            return (
              anchor.width > 0 &&
              anchor.height > 0 &&
              gap <= 12 &&
              popup.x >= 0 &&
              popup.x + popup.width <= width &&
              (width === 390 || Math.abs(popup.x - anchor.x) < 2)
            )
          })
          .toBe(true)
        await dialog.getByRole('button', { name: '取消', exact: true }).click()
        await expect(dialog).toBeHidden()
        await expect(more).toBeFocused()
      }
    })

    test('spotlight focuses the search, navigates displayed groups, and restores focus on Escape', async ({
      page
    }) => {
      const { preview } = await openDemo(page, baseUrl, 'spotlight', 'spotlight-01')
      const trigger = preview.getByRole('button', { name: '打开命令面板', exact: true })
      await trigger.focus()
      await trigger.press('Enter')
      const input = preview.getByRole('combobox')
      await expect(input).toBeFocused()
      await input.press('ArrowDown')
      const help = preview.getByRole('option', { name: '打开帮助中心', exact: true })
      await expect(help).toHaveAttribute('aria-selected', 'true')
      await expect(input).toHaveAttribute('aria-activedescendant', (await help.getAttribute('id'))!)
      await input.fill('邀请')
      await expect(preview.getByRole('option', { name: /邀请成员/ })).toBeVisible()
      await input.press('Escape')
      await expect(preview.getByRole('dialog')).toBeHidden()
      await expect(trigger).toBeFocused()
    })
  })
}
