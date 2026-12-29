/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent, within } from '@testing-library/vue'
import { createSSRApp, defineComponent, h, ref } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Transfer } from '@expcat/tigercat-vue/Transfer'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { axe, expectNoA11yViolations } from '../utils'

const windowBuilds = vi.hoisted(() => ({ count: 0 }))
const partitionCalls = vi.hoisted(() => ({ count: 0 }))
const hasKeyCalls = vi.hoisted(() => ({ count: 0 }))

vi.mock('../../packages/core/src/utils/transfer-utils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../packages/core/src/utils/transfer-utils')>()
  return {
    ...actual,
    hasTransferKey: (...args: Parameters<typeof actual.hasTransferKey>) => {
      hasKeyCalls.count++
      return actual.hasTransferKey(...args)
    },
    partitionTransferSelection: (...args: Parameters<typeof actual.partitionTransferSelection>) => {
      partitionCalls.count++
      return actual.partitionTransferSelection(...args)
    }
  }
})

vi.mock('../../packages/core/src/utils/virtual-list-utils', async (importOriginal) => {
  const actual =
    await importOriginal<typeof import('../../packages/core/src/utils/virtual-list-utils')>()
  return {
    ...actual,
    variableSizeStrategy: (...args: Parameters<typeof actual.variableSizeStrategy>) => {
      windowBuilds.count++
      return actual.variableSizeStrategy(...args)
    }
  }
})

const dataSource = [
  { key: '1', label: 'Item 1' },
  { key: '2', label: 'Item 2' },
  { key: '3', label: 'Item 3' },
  { key: '4', label: 'Item 4' },
  { key: '5', label: 'Item 5', disabled: true }
]

describe('Transfer', () => {
  describe('Rendering', () => {
    it('should render two panels', () => {
      const { container } = render(Transfer, {
        props: { dataSource }
      })

      expect(container.querySelector('[aria-label="Source"]')).toBeInTheDocument()
      expect(container.querySelector('[aria-label="Target"]')).toBeInTheDocument()
    })

    it('resolves SSR titles from labels before locales and after dedicated props', async () => {
      const labels = { sourceTitle: 'Labels source', targetTitle: 'Labels target' }
      const html = await renderToString(createSSRApp(Transfer, { dataSource, labels }))
      expect(html).toContain('Labels source (0/5)')
      expect(html).toContain('Labels target (0/0)')

      for (const titleProps of [
        {},
        { sourceTitle: 'Dedicated source', targetTitle: 'Dedicated target' }
      ]) {
        const localized = await renderToString(
          createSSRApp(() =>
            h(ConfigProvider, { locale: zhTW }, () =>
              h(Transfer, { dataSource, locale: zhCN, labels, ...titleProps })
            )
          )
        )
        expect(localized).toContain(`${titleProps.sourceTitle ?? labels.sourceTitle} (0/5)`)
        expect(localized).toContain(`${titleProps.targetTitle ?? labels.targetTitle} (0/0)`)
      }

      const partial = await renderToString(
        createSSRApp(() =>
          h(ConfigProvider, { locale: zhTW }, () =>
            h(Transfer, { dataSource, locale: zhCN, labels: { sourceTitle: labels.sourceTitle } })
          )
        )
      )
      expect(partial).toContain('Labels source (0/5)')
      expect(partial).toContain('目标列表 (0/0)')
    })

    it('counts equivalent selected keys once in SSR titles', async () => {
      for (const selectionProp of ['selectedKeys', 'defaultSelectedKeys'] as const) {
        const html = await renderToString(
          createSSRApp(Transfer, {
            dataSource: [{ key: 1, label: 'One' }],
            [selectionProp]: { source: [1, '1'], target: [] }
          })
        )
        expect(html).toContain('Source (1/1)')
        expect(html).not.toContain('Source (2/1)')
      }
    })

    it('should render items in source panel', () => {
      const { getByText } = render(Transfer, {
        props: { dataSource }
      })

      expect(getByText('Item 1')).toBeInTheDocument()
      expect(getByText('Item 2')).toBeInTheDocument()
    })

    it('reads FormItem target keys when modelValue is omitted', () => {
      const { getByLabelText } = render({
        components: { Form, FormItem, Transfer },
        setup: () => ({ dataSource }),
        template: `<Form :model-value="{ keys: ['2'] }">
          <FormItem name="keys" label="Move">
            <Transfer :data-source="dataSource" />
          </FormItem>
        </Form>`
      })
      expect(getByLabelText('Target').textContent).toContain('Item 2')
    })
  })

  describe('Transfer operations', () => {
    it('selects all source items and emits update:modelValue once on move-right', async () => {
      const { getByRole, getByLabelText, emitted } = render(Transfer, {
        props: { dataSource }
      })

      const sourcePanel = getByRole('group', { name: 'Source' })
      const targetPanel = getByRole('group', { name: 'Target' })
      const sourceItems = getByRole('group', { name: 'Source items' })
      const targetItems = getByRole('group', { name: 'Target items' })
      const selectAllSource = within(sourcePanel).getByRole('checkbox', {
        name: 'Select all in Source'
      })
      await fireEvent.update(selectAllSource, true)

      await fireEvent.click(getByLabelText('Move selected to target'))

      const modelValue = emitted()['update:modelValue']
      expect(modelValue).toEqual([[['1', '2', '3', '4']]])
      expect(modelValue).toHaveLength(1)
      expect(emitted()['update:targetKeys']).toBeUndefined()

      expect(targetPanel.textContent).toContain('Target (0/4)')
      expect(sourcePanel.textContent).toContain('Source (0/1)')
      for (const label of ['Item 1', 'Item 2', 'Item 3', 'Item 4']) {
        expect(within(targetItems).getByText(label)).toBeInTheDocument()
        expect(within(sourceItems).queryByText(label)).not.toBeInTheDocument()
      }
      expect(within(targetItems).queryByText('Item 5')).not.toBeInTheDocument()
      expect(within(sourceItems).getByText('Item 5')).toBeInTheDocument()
    })

    it('should move items back to the source', async () => {
      const { getByText, getByLabelText, emitted } = render(Transfer, {
        props: { dataSource, modelValue: ['1'] }
      })

      const checkbox = getByText('Item 1')
        .closest('label')!
        .querySelector('input[type="checkbox"]')!
      await fireEvent.update(checkbox, true)

      await fireEvent.click(getByLabelText('Move selected to source'))

      const modelValue = emitted()['update:modelValue']
      expect(modelValue).toBeTruthy()
      expect(emitted()['update:targetKeys']).toBeUndefined()
    })

    it('should show seeded value in the target panel', () => {
      const pagesData = [
        { key: 'design', label: '设计' },
        { key: 'frontend', label: '前端' },
        { key: 'backend', label: '后端' },
        { key: 'qa', label: '测试' }
      ]
      const { container } = render(Transfer, {
        props: {
          dataSource: pagesData,
          modelValue: ['frontend'],
          sourceTitle: '可选团队',
          targetTitle: '已选团队'
        }
      })

      const target = container.querySelector('[aria-label="已选团队"]')
      const source = container.querySelector('[aria-label="可选团队"]')
      expect(target?.textContent).toContain('已选团队 (0/1)')
      expect(target?.textContent).toContain('前端')
      expect(source?.textContent).not.toContain('前端')
    })

    it('should disable move buttons when no items selected', () => {
      const { getByLabelText } = render(Transfer, {
        props: { dataSource }
      })

      const moveRight = getByLabelText('Move selected to target')
      const moveLeft = getByLabelText('Move selected to source')

      expect(moveRight).toBeDisabled()
      expect(moveLeft).toBeDisabled()
    })
  })

  describe('Search', () => {
    it('should show search inputs when searchable is true', () => {
      const { container } = render(Transfer, {
        props: { dataSource, searchable: true }
      })

      const searchInputs = container.querySelectorAll('input[type="search"]')
      expect(searchInputs.length).toBe(2)
    })

    it('should filter items by search query', async () => {
      const { container, queryByText } = render(Transfer, {
        props: { dataSource, searchable: true }
      })

      const searchInput = container.querySelector('input[type="search"]')!
      await fireEvent.update(searchInput, 'Item 1')
      expect(queryByText('Item 1')).toBeInTheDocument()
      expect(queryByText('Item 2')).not.toBeInTheDocument()
    })
  })

  describe('Disabled', () => {
    it('should disable all checkboxes when disabled', () => {
      const { container } = render(Transfer, {
        props: { dataSource, disabled: true }
      })

      const checkboxes = container.querySelectorAll('input[type="checkbox"]')
      checkboxes.forEach((cb) => {
        expect(cb).toBeDisabled()
      })
    })

    it('should not allow selecting disabled items', async () => {
      const { getByText } = render(Transfer, {
        props: { dataSource }
      })

      // Item 5 is disabled
      const item5Label = getByText('Item 5').closest('label')!
      const checkbox = item5Label.querySelector('input[type="checkbox"]')!
      expect(checkbox).toBeDisabled()
    })
  })

  describe('Accessibility', () => {
    it('uses custom select-all and items ARIA templates on both panels', () => {
      const { getByRole } = render(Transfer, {
        props: {
          dataSource,
          labels: {
            selectAllAriaLabel: 'Select all custom {title}',
            itemsAriaLabel: 'Custom items {title}'
          }
        }
      })
      for (const title of ['Source', 'Target']) {
        expect(getByRole('checkbox', { name: `Select all custom ${title}` })).toBeInTheDocument()
        expect(getByRole('group', { name: `Custom items ${title}` })).toBeInTheDocument()
      }
    })

    it('uses allowed ARIA in a required FormItem', async () => {
      const { container, getByRole } = render({
        components: { Form, FormItem, Transfer },
        setup: () => ({ dataSource }),
        template: `<Form>
          <FormItem name="keys" label="Move" required>
            <Transfer :data-source="dataSource" />
          </FormItem>
        </Form>`
      })
      expect(getByRole('group', { name: 'Move' })).toBeInTheDocument()
      const results = await axe(container, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('should have correct ARIA structure', () => {
      const { container, getByLabelText } = render(Transfer, {
        props: { dataSource }
      })

      expect(container.querySelector('[aria-label="Source"]')).toBeInTheDocument()
      expect(container.querySelectorAll('[role="listbox"]').length).toBe(0)
      expect(getByLabelText('Move selected to target')).toBeInTheDocument()
      expect(getByLabelText('Move selected to source')).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(Transfer, { props: { dataSource } })
      await expectNoA11yViolations(container)
    })

    it('reuses per-panel virtual window strategies across 30 source scrolls and rebuilds on invalidation', async () => {
      const data = Array.from({ length: 30000 }, (_, index) => ({
        key: String(index),
        label: 'Row ' + index,
        description: index % 3 === 0 ? 'Detail ' + index : ''
      }))
      const initialValue = Array.from({ length: 15000 }, (_, index) => String(index + 15000))
      const Host = defineComponent({
        setup() {
          const tick = ref(0)
          const size = ref<'sm' | 'lg'>('sm')
          return () =>
            h('div', [
              h('button', { onClick: () => tick.value++ }, 'tick ' + tick.value),
              h(
                'button',
                { onClick: () => (size.value = size.value === 'sm' ? 'lg' : 'sm') },
                'size ' + size.value
              ),
              h(Transfer, { dataSource: data, modelValue: initialValue, size: size.value })
            ])
        }
      })
      windowBuilds.count = 0
      const { container, getByRole } = render(Host)
      expect(windowBuilds.count).toBe(2)
      const source = getByRole('group', { name: 'Source items' })
      const target = getByRole('group', { name: 'Target items' })
      windowBuilds.count = 0
      for (let index = 0; index < 30; index++) {
        source.scrollTop = Math.floor((20000000 * index) / 29)
        await fireEvent.scroll(source)
      }
      expect(windowBuilds.count).toBe(0)
      for (let index = 0; index < 30; index++) {
        target.scrollTop = Math.floor((20000000 * index) / 29)
        await fireEvent.scroll(target)
      }
      expect(windowBuilds.count).toBe(0)
      await fireEvent.click(getByRole('button', { name: /tick/ }))
      expect(windowBuilds.count).toBe(0)
      windowBuilds.count = 0
      await fireEvent.click(getByRole('button', { name: /size/ }))
      expect(windowBuilds.count).toBe(2)
      expect(container).toBeTruthy()
    }, 20_000)

    it('updates the virtual window after mutating descriptions in place on the same array', async () => {
      const data = Array.from({ length: 200 }, (_, index) => ({
        key: String(index),
        label: 'Row ' + index,
        description: index === 0 ? 'initial description' : ''
      }))
      const tick = ref(0)
      const { container } = render(
        defineComponent({
          setup() {
            return () =>
              h('div', [
                h('button', { onClick: () => tick.value++ }, 'tick'),
                h(Transfer, { dataSource: data, 'data-tick': tick.value })
              ])
          }
        })
      )
      const source = container.querySelector('[aria-label="Source items"]') as HTMLElement
      source.scrollTop = 5000
      await fireEvent.scroll(source)
      const spacer = source.firstElementChild as HTMLElement
      const initialHeight = spacer.style.height
      const initialTransform = spacer.firstElementChild?.style.transform

      data[0].description = ''
      await fireEvent.click(container.querySelector('button')!)
      expect(spacer.style.height).not.toBe(initialHeight)
      expect(spacer.firstElementChild?.style.transform).not.toBe(initialTransform)
      const clearedHeight = spacer.style.height

      data[10].description = 'new description'
      await fireEvent.click(container.querySelector('button')!)
      expect(spacer.style.height).not.toBe(clearedHeight)

      windowBuilds.count = 0
      for (let index = 0; index < 10; index++) {
        source.scrollTop = 1000 + index * 500
        await fireEvent.scroll(source)
      }
      expect(windowBuilds.count).toBe(0)
    })
  })

  it('does not partition selections during 30 source scrolls or 9 unrelated parent updates', async () => {
    const data = Array.from({ length: 2000 }, (_, index) => ({
      key: String(index),
      label: 'Row ' + index
    }))
    const tick = ref(0)
    const selectedKeys = { source: ['999'], target: ['1999'] }
    const modelValue = Array.from({ length: 1000 }, (_, i) => String(i + 1000))
    const { container } = render(
      defineComponent({
        setup() {
          return () =>
            h('div', [
              h('button', { onClick: () => tick.value++ }, 'tick ' + tick.value),
              h(Transfer, {
                dataSource: data,
                modelValue,
                selectedKeys,
                'data-tick': tick.value
              })
            ])
        }
      })
    )
    const source = container.querySelector('[aria-label="Source items"]') as HTMLElement
    partitionCalls.count = 0
    for (let index = 1; index <= 30; index++) {
      source.scrollTop = Math.floor((20000000 * index) / 31)
      await fireEvent.scroll(source)
    }
    expect(partitionCalls.count).toBe(0)

    const tickButton = container.querySelector('button')!
    for (let index = 0; index < 9; index++) {
      await fireEvent.click(tickButton)
    }
    expect(partitionCalls.count).toBe(0)
  })

  it('keeps full-list titles, hidden hints and in-place selected key edits consistent', async () => {
    const selectedKeys: { source: (string | number)[]; target: (string | number)[] } = {
      source: ['1', '3'],
      target: []
    }
    const searchValueRef = ref({ source: 'Item 1', target: '' })
    const tick = ref(0)
    const { container } = render(
      defineComponent({
        setup() {
          return () =>
            h('div', [
              h('button', { onClick: () => tick.value++ }, 'tick'),
              h(Transfer, {
                dataSource,
                selectedKeys,
                searchValue: searchValueRef.value,
                'data-tick': tick.value
              })
            ])
        }
      })
    )
    const sourcePanel = () => container.querySelector('[aria-label="Source"]') as HTMLElement
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (2/5)')
    expect(sourcePanel().querySelector('[role="status"]')?.textContent).toBe(
      '1 selected hidden by search'
    )

    selectedKeys.source.push('2')
    await fireEvent.click(container.querySelector('button')!)
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (3/5)')
    expect(sourcePanel().querySelector('[role="status"]')?.textContent).toBe(
      '2 selected hidden by search'
    )

    searchValueRef.value = { source: '', target: '' }
    await fireEvent.click(container.querySelector('button')!)
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (3/5)')
    expect(sourcePanel().querySelector('[role="status"]')).toBeNull()
  })

  it('keeps row checked state, select-all and move behavior with mixed selections', async () => {
    const items = [
      { key: 1, label: 'Alpha' },
      { key: '2', label: 'Beta' },
      { key: 3, label: 'Gamma', disabled: true },
      { key: '4', label: 'Delta' }
    ]
    const { container, getByLabelText, rerender, emitted } = render(Transfer, {
      props: {
        dataSource: items,
        modelValue: [],
        selectedKeys: { source: ['1'], target: [] },
        searchValue: { source: '', target: '' },
        searchable: true
      }
    })
    const rowCheckbox = (label: string) =>
      getByLabelText(label, { selector: 'input[type="checkbox"]' }) as HTMLInputElement
    const headerCheckbox = () =>
      container.querySelector('[aria-label="Source"] input[type="checkbox"]') as HTMLInputElement

    hasKeyCalls.count = 0
    await rerender({ selectedKeys: { source: ['1'], target: [] } })
    expect(rowCheckbox('Alpha').checked).toBe(true)
    expect(rowCheckbox('Beta').checked).toBe(false)
    expect(headerCheckbox().indeterminate).toBe(true)
    expect(headerCheckbox().checked).toBe(false)
    expect(hasKeyCalls.count).toBe(0)

    await fireEvent.update(rowCheckbox('Beta'), true)
    expect(emitted()['update:selectedKeys']?.at(-1)).toEqual([{ source: ['1', '2'], target: [] }])
    await rerender({ selectedKeys: { source: ['1', 2, '4'], target: [] } })
    expect(headerCheckbox().checked).toBe(true)
    expect(rowCheckbox('Gamma').checked).toBe(false)

    // Search narrows visibleItems to Delta ('4'); select-all keeps hidden '1'.
    await rerender({
      searchValue: { source: 'Delta', target: '' },
      selectedKeys: { source: [1], target: [] }
    })
    expect(headerCheckbox().checked).toBe(false)
    expect(headerCheckbox().indeterminate).toBe(false)
    await fireEvent.update(headerCheckbox(), true)
    expect(emitted()['update:selectedKeys']?.at(-1)).toEqual([{ source: [1, '4'], target: [] }])

    await rerender({
      selectedKeys: { source: ['1', '4'], target: [] },
      searchValue: { source: '', target: '' }
    })
    await fireEvent.click(getByLabelText('Move selected to target'))
    expect(emitted()['update:modelValue']?.at(-1)).toEqual([[1, '4']])
  })
})
