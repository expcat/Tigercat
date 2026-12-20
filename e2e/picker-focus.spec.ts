import { expect, test } from '@playwright/test'
import { exampleApps, nativeControlTabKey, openDemo } from './example-helpers'

for (const { framework, baseUrl } of exampleApps) {
  for (const [route, demoId, fieldName, optionName] of [
    ['auto-complete', 'auto-complete-04', '查找条目', '条目'],
    ['mentions', 'mentions-05', '查找成员', '成员']
  ] as const) {
    test(`${framework} ${route} keeps keyboard navigation within the visible option list`, async ({
      page
    }) => {
      await page.setViewportSize({ width: 1440, height: 900 })
      const { preview } = await openDemo(page, baseUrl, route, demoId)
      const input = preview.getByLabel(fieldName, { exact: true })
      const options = preview.getByRole('listbox')
      await input.focus()
      if (route === 'mentions') await input.press('@')
      await expect(options).toBeVisible()
      await expect.poll(() => options.evaluate((list) => list.clientHeight)).toBe(256)

      await options.evaluate((list) => {
        const style = list.ownerDocument.createElement('style')
        style.textContent =
          '@layer theme { [data-positioned="true"]:has([role="listbox"]) { max-height: 144px !important } }'
        list.ownerDocument.head.append(style)
      })
      await expect.poll(() => options.evaluate((list) => list.clientHeight)).toBe(142)

      const expectActiveVisible = async (index: number) => {
        const option = options.getByRole('option', { name: `${optionName} ${index}`, exact: true })
        await expect(option).toBeAttached()
        await expect(input).toHaveAttribute(
          'aria-activedescendant',
          await option.evaluate((el) => el.id)
        )
        const visible = await option.evaluate((row) => {
          const list = row.closest<HTMLElement>('[role=listbox]')!
          const top = list.getBoundingClientRect().top + list.clientTop
          const rect = row.getBoundingClientRect()
          return rect.top >= top - 0.5 && rect.bottom <= top + list.clientHeight + 0.5
        })
        expect(visible).toBe(true)
      }

      for (const [key, index] of [
        ['End', 1000],
        ['ArrowUp', 999],
        ['Home', 1],
        ['ArrowDown', 2]
      ] as const) {
        await input.press(key)
        await expectActiveVisible(index)
      }

      await input.evaluate((field) => {
        for (let i = 0; i < 3; i += 1) {
          field.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })
          )
        }
      })
      await expectActiveVisible(5)
      await input.press('Enter')
      await expect(input).toHaveValue(route === 'mentions' ? '@member5 ' : '条目 5')
      await expect(options).toBeHidden()
    })
  }

  for (const moveAfterRefresh of [false, true]) {
    const scenario = moveAfterRefresh ? 'with new mouse movement' : 'with a stationary mouse'
    test(`${framework} AutoComplete selects the hovered option after an async refresh ${scenario}`, async ({
      page
    }) => {
      await page.clock.install()
      const { preview } = await openDemo(page, baseUrl, 'auto-complete', 'auto-complete-03')
      const input = preview.getByRole('combobox')
      const options = preview.getByRole('option')
      const react = preview.getByRole('option', { name: 'React', exact: true })
      const vue = preview.getByRole('option', { name: 'Vue', exact: true })
      await input.focus()
      await input.press('ArrowDown')
      await expect(options).toHaveText(['React', 'Vue', 'Svelte'])
      await page.clock.pauseAt(Date.now() + 1_000)

      await page.keyboard.type('e')
      await page.keyboard.press('Home')
      await expect(input).toHaveAttribute(
        'aria-activedescendant',
        await react.evaluate((el) => el.id)
      )
      await vue.hover({ force: true })
      const hoveredId = await vue.evaluate((el) => el.id)
      await expect(input).toHaveAttribute('aria-activedescendant', hoveredId)

      await page.clock.runFor(1_300)
      await page.clock.resume()
      await expect(options).toHaveText(['Vue', 'Svelte', 'React'])
      await input.evaluate(
        () =>
          new Promise<void>((done) =>
            requestAnimationFrame(() => requestAnimationFrame(() => done()))
          )
      )
      const refreshedId = await vue.evaluate((el) => el.id)
      expect(refreshedId).not.toBe(hoveredId)
      await expect(input).toHaveAttribute('aria-activedescendant', refreshedId)
      await expect(input).toHaveValue('e')
      if (moveAfterRefresh) {
        const svelte = preview.getByRole('option', { name: 'Svelte', exact: true })
        await svelte.hover({ position: { x: 12, y: 12 } })
        await expect(input).toHaveAttribute(
          'aria-activedescendant',
          await svelte.evaluate((el) => el.id)
        )
        await react.hover()
        await expect(input).toHaveAttribute(
          'aria-activedescendant',
          await react.evaluate((el) => el.id)
        )
        await svelte.hover()
      }
      await page.keyboard.press('Enter')
      await expect(input).toHaveValue(moveAfterRefresh ? 'Svelte' : 'Vue')
      await expect(
        preview.getByText(moveAfterRefresh ? /value: svelte/ : /value: vue/)
      ).toBeVisible()
      await expect(input).not.toHaveAttribute('aria-activedescendant')
    })
  }

  test(`${framework} Mentions retains the highlighted member through an async reorder`, async ({
    page
  }) => {
    const { preview } = await openDemo(page, baseUrl, 'mentions', 'mentions-04')
    const input = preview.getByRole('textbox', { name: '异步提及' })
    const options = preview.getByRole('option')
    const beta = preview.getByRole('option', { name: 'Beta', exact: true })
    await input.focus()
    await page.keyboard.type('hi @')
    await expect(options).toHaveText(['Alpha', 'Beta', 'Charlie'])
    await expect(preview.locator('[data-positioned="true"]').filter({ has: beta })).toBeVisible()

    await page.keyboard.type('a')
    await beta.hover()
    const previousId = await beta.evaluate((el) => el.id)
    await expect(input).toHaveAttribute('aria-activedescendant', previousId)

    await expect(options).toHaveText(['Charlie', 'Alpha', 'Beta'])
    await input.evaluate(
      () =>
        new Promise<void>((done) =>
          requestAnimationFrame(() => requestAnimationFrame(() => done()))
        )
    )

    const refreshedId = await beta.evaluate((el) => el.id)
    expect(refreshedId).not.toBe(previousId)
    await expect(input).toHaveAttribute('aria-activedescendant', refreshedId)
    await expect(input).toHaveValue('hi @a')
    await page.keyboard.press('Enter')
    await expect(input).toHaveValue('hi @beta ')
    await expect(input).toBeFocused()
    await expect(input).not.toHaveAttribute('aria-activedescendant')
    await expect(preview.getByText('已选成员 ID member-2')).toBeVisible()
  })

  test(`${framework} SplitButton opens at the menu edge and tabs to the trigger successor`, async ({
    page,
    browserName
  }) => {
    const tabKey = nativeControlTabKey(browserName)
    const { moduleRoot, preview } = await openDemo(page, baseUrl, 'button', 'button-01')
    const imports = ['SplitButton', 'DropdownMenu', 'DropdownItem', 'Drawer']
      .map(
        (name) => `import { ${name} } from '@expcat/tigercat-${framework.toLowerCase()}/${name}'`
      )
      .join('\n')
    const splitButton = `<SplitButton defaultOpen>Save<DropdownMenu><DropdownItem>Draft</DropdownItem><DropdownItem>Publish</DropdownItem></DropdownMenu></SplitButton><button>After save</button><button>Last action</button>`
    await moduleRoot.getByTestId('demo-edit-source').click()
    for (const nested of [false, true]) {
      const content = nested
        ? `<Drawer open title="Nested actions">${splitButton}</Drawer>`
        : `<section aria-label="Page actions">${splitButton}</section>`
      const source =
        framework === 'React'
          ? `${imports}\nexport default function App() { return <>${content}</> }`
          : `<script setup lang="ts">${imports}</script><template>${content}</template>`
      await moduleRoot.getByRole('textbox', { name: /Code editor|代码编辑器/ }).fill(source)
      await moduleRoot.getByTestId('demo-run').click()
      const scope = nested
        ? preview.getByRole('dialog', { name: 'Nested actions' })
        : preview.getByRole('region', { name: 'Page actions' })
      await expect(scope).toBeVisible()
      const trigger = scope.locator('[data-split-button-trigger]')
      const menu = preview.getByRole('menu')
      const draft = menu.getByRole('menuitem', { name: 'Draft', exact: true })
      await expect(draft).toBeVisible()
      await draft.focus()
      await expect(draft).toBeFocused()
      await page.keyboard.press('Escape')
      await expect(menu).toHaveCount(0)
      await expect(trigger).toBeFocused()

      for (const [key, label] of [
        ['ArrowDown', 'Draft'],
        ['ArrowUp', 'Publish']
      ]) {
        await trigger.focus()
        await trigger.press(key)
        await expect(menu.getByRole('menuitem', { name: label, exact: true })).toBeFocused()
        await page.keyboard.press(tabKey)
        await expect(menu).toHaveCount(0)
        await expect(scope.getByRole('button', { name: 'After save' })).toBeFocused()
        await page.keyboard.press(tabKey)
        await expect(scope.getByRole('button', { name: 'Last action' })).toBeFocused()
      }
      await trigger.focus()
      await trigger.press('ArrowDown')
      await expect(menu.getByRole('menuitem', { name: 'Draft', exact: true })).toBeFocused()
      await page.keyboard.press('Shift+Tab')
      await expect(menu).toHaveCount(0)
      await expect(scope.locator('[data-split-button-primary]')).toBeFocused()
    }
  })

  test(`${framework} pickers restore focus inside a Drawer and preserve the next Tab stop`, async ({
    page,
    browserName
  }) => {
    const tabKey = nativeControlTabKey(browserName)
    await page.setViewportSize({ width: 1280, height: 1400 })
    const { moduleRoot, preview } = await openDemo(page, baseUrl, 'button', 'button-01')
    const imports = ['Drawer', 'DatePicker', 'TimePicker', 'TreeSelect']
      .map(
        (name) => `import { ${name} } from '@expcat/tigercat-${framework.toLowerCase()}/${name}'`
      )
      .join('\n')
    const source =
      framework === 'React'
        ? `${imports}
        export default function App() {
          return <Drawer open title="Picker focus" width={520}>
            <DatePicker aria-label="Date" /><button>After date</button>
            <DatePicker range aria-label="Date range" /><button>After date range</button>
            <TimePicker aria-label="Time" /><button>After time</button>
            <TimePicker range aria-label="Time range" /><button>After time range</button>
            <TreeSelect aria-label="Tree" searchable defaultExpandAll treeData={[{ key: 'root', label: 'Root', children: [{ key: 'leaf', label: 'Leaf' }] }]} />
            <button>After tree</button>
          </Drawer>
        }`
        : `<script setup lang="ts">
        import { ref } from 'vue'
        ${imports}
        const treeOpen = ref(true)
        </script>
        <template><Drawer open title="Picker focus" :width="520">
          <DatePicker aria-label="Date" /><button>After date</button>
          <DatePicker range aria-label="Date range" /><button>After date range</button>
          <TimePicker aria-label="Time" /><button>After time</button>
          <TimePicker range aria-label="Time range" /><button>After time range</button>
          <TreeSelect v-model:open="treeOpen" aria-label="Tree" searchable default-value="leaf" :clearable="false" :tree-data="[{ key: 'root', label: 'Root', children: [{ key: 'leaf', label: 'Leaf' }] }]" />
          <button>After tree</button>
        </Drawer></template>`
    await moduleRoot.getByTestId('demo-edit-source').click()
    await moduleRoot.getByRole('textbox', { name: /Code editor|代码编辑器/ }).fill(source)
    await moduleRoot.getByTestId('demo-run').click()
    const drawer = preview.getByRole('dialog', { name: 'Picker focus' })
    await expect(drawer).toBeVisible()
    const tree = drawer.getByRole('combobox', { name: 'Tree', exact: true })
    if (framework === 'Vue') {
      await expect(tree).toHaveAttribute('aria-expanded', 'true')
      const leaf = preview.getByRole('treeitem', { name: 'Leaf', exact: true, selected: true })
      await expect(leaf).toBeVisible()
      await expect(tree).toHaveAttribute(
        'aria-activedescendant',
        await leaf.evaluate((el) => el.id)
      )
      await tree.press('Escape')
      await expect(tree).toHaveAttribute('aria-expanded', 'false')
      await expect(tree).toBeFocused()
    }
    for (const name of ['Date', 'Date range', 'Time', 'Time range']) {
      const input = drawer.getByRole('textbox', { name, exact: true })
      await input.focus()
      await input.press('ArrowDown')
      await expect(input).toHaveAttribute('aria-expanded', 'true')
      const panel = preview.locator(
        '[data-tiger="datepicker-panel"], [data-tiger="timepicker-panel"]'
      )
      await expect(panel).toBeVisible()
      if (name.startsWith('Time')) {
        await expect(panel).toHaveAttribute('data-positioned', 'true')
        await expect(
          panel.locator('[data-tiger-timepicker-unit="hour"][tabindex="0"]')
        ).toBeFocused()
      } else {
        await panel.locator('button:not([disabled]), [tabindex="0"]').first().focus()
        await expect
          .poll(() => panel.evaluate((node) => node.contains(node.ownerDocument.activeElement)))
          .toBe(true)
      }
      await page.keyboard.press('Escape')
      await expect(panel).toHaveCount(0)
      await expect(drawer).toBeVisible()
      await expect(input).toBeFocused()
      await input.press(tabKey)
      await expect(input.locator('..').getByRole('button')).toBeFocused()
      await page.keyboard.press(tabKey)
      await expect(
        drawer.getByRole('button', { name: `After ${name.toLowerCase()}`, exact: true })
      ).toBeFocused()
    }
    await tree.click()
    await expect(preview.getByRole('treeitem', { name: /Root/ })).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(tree).toHaveAttribute('aria-expanded', 'false')
    await expect(tree).toBeFocused()
    await tree.press(tabKey)
    await expect(drawer.getByRole('button', { name: 'After tree', exact: true })).toBeFocused()
  })

  test(`${framework} TimePicker focuses the visible hour after positioning`, async ({ page }) => {
    for (const withoutMatchMedia of [false, true]) {
      if (withoutMatchMedia) {
        await page.addInitScript(() => {
          if (window !== window.parent) {
            Object.defineProperty(window, 'matchMedia', { value: undefined })
          }
        })
        await page.goto('about:blank')
      }
      for (const width of [1280, 500, 640]) {
        await test.step(`${width}px, matchMedia ${withoutMatchMedia ? 'absent' : 'available'}`, async () => {
          await page.setViewportSize({ width, height: 1400 })
          const { moduleRoot, preview } = await openDemo(
            page,
            baseUrl,
            'timepicker',
            'timepicker-01'
          )
          // The preview has its own CSS viewport inside the example shell.
          const iframe = moduleRoot.locator('iframe')
          await iframe.evaluate((frame, width) => {
            frame.style.setProperty('width', `${width}px`, 'important')
            frame.style.setProperty('max-width', 'none', 'important')
          }, width)
          await expect(iframe).toHaveCSS('width', `${width}px`)
          const input = preview.locator('input[aria-haspopup="dialog"]').first()
          // The iframe viewport can update after the host applies its width.
          await expect.poll(() => input.evaluate(() => innerWidth)).toBe(width)
          expect(await input.evaluate(() => typeof matchMedia === 'function')).toBe(
            !withoutMatchMedia
          )
          const panel = preview.locator('[data-tiger="timepicker-panel"]')
          const hour =
            width < 640
              ? panel.getByRole('combobox').first()
              : panel.getByRole('option', { name: '09 时', exact: true })

          for (let opening = 0; opening < 2; opening += 1) {
            await input.press('ArrowDown')
            await expect(panel).toHaveAttribute('data-positioned', 'true')
            await expect(hour).toBeVisible()
            await expect(hour).toBeFocused()
            await page.keyboard.press('Escape')
            await expect(panel).toHaveCount(0)
            await expect(input).toBeFocused()
          }
        })
      }
    }
  })
}

test('React controlled pickers restore the visible virtual list when reopened', async ({
  page
}) => {
  const { baseUrl } = exampleApps.find(({ framework }) => framework === 'React')!
  await page.setViewportSize({ width: 1440, height: 900 })

  for (const [component, route, demoId] of [
    ['AutoComplete', 'auto-complete', 'auto-complete-04'],
    ['Mentions', 'mentions', 'mentions-05']
  ] as const) {
    await test.step(component, async () => {
      const { moduleRoot, preview } = await openDemo(page, baseUrl, route, demoId)
      const source = `import { useState } from 'react'
import { ${component} } from '@expcat/tigercat-react/${component}'

const options = Array.from({ length: 1000 }, (_, i) => ({ value: 'item-' + i, label: 'Option ' + i }))

export default function App() {
  const [open, setOpen] = useState(true)
  return (
    <div onKeyDown={(event) => {
      if (event.key === 'F2') setOpen((previous) => !previous)
    }}>
      <${component} aria-label="Suggestions" open={open} options={options} filterOption={false} />
    </div>
  )
}`
      await moduleRoot.getByTestId('demo-edit-source').click()
      await moduleRoot.getByRole('textbox', { name: /Code editor|代码编辑器/ }).fill(source)
      await moduleRoot.getByTestId('demo-run').click()

      const field = preview.getByLabel('Suggestions', { exact: true })
      const list = preview.getByRole('listbox')
      const query = component === 'Mentions' ? 'hi @query' : 'query'
      await page.mouse.move(2, 2)
      await field.focus()
      await field.pressSequentially(query)
      await expect(list).toBeVisible()
      await field.press('Home')
      const first = list.getByRole('option', { name: 'Option 0', exact: true })
      const firstId = await first.getAttribute('id')
      await expect(field).toHaveAttribute('aria-activedescendant', firstId!)

      const visibleOptions = () =>
        list.evaluate((node) => {
          const start = node.getBoundingClientRect().top + node.clientTop
          const end = start + node.clientHeight
          return [...node.querySelectorAll('[role="option"]')]
            .filter((row) => {
              const { top, bottom } = row.getBoundingClientRect()
              return top < end && bottom > start
            })
            .map((row) => row.textContent)
        })
      const expectedVisible = Array.from({ length: 7 }, (_, index) => `Option ${975 + index}`)
      await list.evaluate((node) => {
        node.scrollTop = 39_000
      })
      await expect.poll(visibleOptions).toEqual(expectedVisible)

      await field.press('F2')
      await expect(list).toHaveCount(0)
      await field.press('F2')
      await expect(list).toBeVisible()
      await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(39_000)
      await expect.poll(visibleOptions).toEqual(expectedVisible)
      await expect(field).toBeFocused()
      await expect(field).toHaveValue(query)
      await expect(field).not.toHaveAttribute('aria-activedescendant')

      await field.press('Home')
      await expect.poll(() => list.evaluate((node) => node.scrollTop)).toBe(0)
      await expect(field).toHaveAttribute('aria-activedescendant', firstId!)
    })
  }
})

test('React Mentions preserves the scroll position when the open list becomes virtual', async ({
  page
}) => {
  const { baseUrl } = exampleApps.find(({ framework }) => framework === 'React')!
  await page.setViewportSize({ width: 1440, height: 900 })
  const { moduleRoot, preview } = await openDemo(page, baseUrl, 'mentions', 'mentions-05')
  const source = `import { useEffect, useState } from 'react'
import { Mentions } from '@expcat/tigercat-react/Mentions'

const options = Array.from({ length: 1000 }, (_, i) => ({ value: 'item-' + i, label: 'Option ' + i }))
const disabledOptions = options.map((option) => ({ ...option, disabled: true }))
type Candidates = { count: number; disabled: boolean }

export default function App() {
  const [{ count, disabled }, setCandidates] = useState<Candidates>({ count: 6, disabled: false })
  useEffect(() => {
    const update = (event: Event) => setCandidates((event as CustomEvent<Candidates>).detail)
    window.addEventListener('test-update-candidates', update)
    return () => window.removeEventListener('test-update-candidates', update)
  }, [])
  return (
    <Mentions aria-label="Suggestions" open options={(disabled ? disabledOptions : options).slice(0, count)} filterOption={false} />
  )
}`
  await moduleRoot.getByTestId('demo-edit-source').click()
  await moduleRoot.getByRole('textbox', { name: /Code editor|代码编辑器/ }).fill(source)
  await moduleRoot.getByTestId('demo-run').click()

  const field = preview.getByLabel('Suggestions', { exact: true })
  const list = preview.getByRole('listbox')
  await page.mouse.move(2, 2)
  await field.focus()
  await field.pressSequentially('hi @query')
  await expect(list).toBeVisible()
  await list.evaluate((node) => {
    const style = node.ownerDocument.createElement('style')
    style.textContent =
      '@layer theme { [data-positioned="true"]:has([role="listbox"]) { max-height: 144px !important } }'
    node.ownerDocument.head.append(style)
  })
  await expect.poll(() => list.evaluate((node) => node.clientHeight)).toBe(142)
  await field.press('Home')
  await field.press('ArrowDown')
  await field.press('ArrowDown')
  const active = list.getByRole('option', { name: 'Option 2', exact: true })
  const activeId = await active.evaluate((node) => node.id)
  await expect(field).toHaveAttribute('aria-activedescendant', activeId)

  const originalList = await list.elementHandle()
  const readTop = () => list.evaluate((node) => node.scrollTop)
  const scroll = (top: number) => list.evaluate((node, next) => (node.scrollTop = next), top)
  const updateCandidates = (count: number, disabled: boolean) =>
    field.evaluate(
      (_, detail) => {
        window.dispatchEvent(new CustomEvent('test-update-candidates', { detail }))
      },
      { count, disabled }
    )
  const expectPositionAfterGrowing = async (disabled: boolean) => {
    await expect(list.getByRole('option')).toHaveCount(6)
    await expect(list).not.toHaveAttribute('data-tiger-mentions-virtual')
    await scroll(33)
    await expect.poll(readTop).toBe(33)
    await updateCandidates(20, disabled)
    await expect(list).toHaveAttribute('data-tiger-mentions-virtual', '')
    expect(await list.evaluate((node, original) => node === original, originalList)).toBe(true)
    await expect.poll(readTop).toBe(33)
    if (disabled) await expect(field).not.toHaveAttribute('aria-activedescendant')
    else await expect(field).toHaveAttribute('aria-activedescendant', activeId)
    await expect(field).toBeFocused()
  }

  await test.step('entering the virtual window for the first time', async () => {
    await expectPositionAfterGrowing(false)
  })
  for (const disabled of [false, true]) {
    await test.step(`returning to a virtual window with ${disabled ? 'disabled' : 'enabled'} options`, async () => {
      await updateCandidates(1_000, disabled)
      await expect.poll(() => list.evaluate((node) => node.scrollHeight)).toBe(40_000)
      await scroll(39_000)
      await expect(list.getByRole('option', { name: 'Option 975', exact: true })).toBeAttached()
      await updateCandidates(6, disabled)
      await expectPositionAfterGrowing(disabled)
    })
  }
})
