import { expect, test, type Locator } from '@playwright/test'
import { exampleApps, openDemo } from './example-helpers'

const REACT_URL = exampleApps[1].baseUrl

async function dispatchTouchSwipe(
  target: Locator,
  startX: number,
  endX: number,
  y = 120
): Promise<void> {
  await target.evaluate(
    (element, points) => {
      const createTouch = (x: number) =>
        new Touch({ identifier: 1, target: element, clientX: x, clientY: points.y })

      element.dispatchEvent(
        new TouchEvent('touchstart', { bubbles: true, touches: [createTouch(points.startX)] })
      )
      element.dispatchEvent(
        new TouchEvent('touchmove', { bubbles: true, touches: [createTouch(points.endX)] })
      )
      element.dispatchEvent(
        new TouchEvent('touchend', {
          bubbles: true,
          changedTouches: [createTouch(points.endX)]
        })
      )
    },
    { startX, endX, y }
  )
}

test.describe('Mobile touch interactions', () => {
  for (const { framework, baseUrl } of exampleApps) {
    test(`${framework} Carousel cancels a touch drag and accepts the next swipe`, async ({
      page
    }) => {
      const { preview } = await openDemo(page, baseUrl, 'carousel', 'carousel-01')
      const viewport = preview.locator('[data-tiger-carousel-viewport]')
      await viewport.scrollIntoViewIfNeeded()
      const box = (await viewport.boundingBox())!
      const session = await page.context().newCDPSession(page)
      const drag = async (end: 'touchCancel' | 'touchEnd') => {
        const at = (fraction: number) => [{ x: box.x + box.width * fraction, y: box.y + 24 }]
        await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: at(0.8) })
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(0.6) })
        await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: at(0.2) })
        await session.send('Input.dispatchTouchEvent', { type: end, touchPoints: [] })
      }

      await viewport.evaluate((el) => {
        el.addEventListener(
          'pointercancel',
          (event) => {
            if (event instanceof PointerEvent && event.isTrusted && event.pointerType === 'touch') {
              el.setAttribute('data-canceled', '')
            }
          },
          { once: true }
        )
      })
      await drag('touchCancel')
      await expect(viewport).toHaveAttribute('data-canceled', '')
      const current = preview.locator('[data-tiger-carousel-tab][aria-current="true"]')
      await expect(current).toHaveAttribute('data-tiger-carousel-tab', '0')
      await drag('touchEnd')
      await expect(current).toHaveAttribute('data-tiger-carousel-tab', '1')
    })
  }

  test('drawer closes with an outward swipe on mobile Chromium', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'Touch coverage uses mobile Chromium')
    const { preview } = await openDemo(page, REACT_URL, 'drawer', 'drawer-01')
    await preview.getByRole('button', { name: '打开抽屉', exact: true }).click()
    const drawer = preview.locator('[data-tiger-drawer]')
    await expect(drawer).toBeVisible()
    await dispatchTouchSwipe(drawer.locator('[data-tiger-overlay-handle]'), 80, 360)
    await expect(preview.locator('[data-tiger-drawer-root]')).toBeHidden()
  })
})
