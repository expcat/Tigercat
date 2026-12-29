/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useState } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Transfer } from '@expcat/tigercat-react/Transfer'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { axe, expectNoA11yViolations } from '../utils/react'

const windowBuilds = vi.hoisted(() => ({ count: 0 }))
const hasKeyCalls = vi.hoisted(() => ({ count: 0 }))
const selectionCalls = vi.hoisted(() => ({ partition: 0, canMove: 0 }))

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
      selectionCalls.partition++
      return actual.partitionTransferSelection(...args)
    },
    canMoveTransferItems: (...args: Parameters<typeof actual.canMoveTransferItems>) => {
      selectionCalls.canMove++
      return actual.canMoveTransferItems(...args)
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
      render(<Transfer dataSource={dataSource} />)
      expect(screen.getByRole('group', { name: 'Source' })).toBeInTheDocument()
      expect(screen.getByRole('group', { name: 'Target' })).toBeInTheDocument()
    })

    it('resolves SSR titles from labels before locales and after dedicated props', () => {
      const labels = { sourceTitle: 'Labels source', targetTitle: 'Labels target' }
      const html = renderToStaticMarkup(<Transfer dataSource={dataSource} labels={labels} />)
      expect(html).toContain('Labels source (0/5)')
      expect(html).toContain('Labels target (0/0)')

      for (const titleProps of [
        {},
        { sourceTitle: 'Dedicated source', targetTitle: 'Dedicated target' }
      ]) {
        const localized = renderToStaticMarkup(
          <ConfigProvider locale={zhTW}>
            <Transfer dataSource={dataSource} locale={zhCN} labels={labels} {...titleProps} />
          </ConfigProvider>
        )
        expect(localized).toContain(`${titleProps.sourceTitle ?? labels.sourceTitle} (0/5)`)
        expect(localized).toContain(`${titleProps.targetTitle ?? labels.targetTitle} (0/0)`)
      }

      const partial = renderToStaticMarkup(
        <ConfigProvider locale={zhTW}>
          <Transfer
            dataSource={dataSource}
            locale={zhCN}
            labels={{ sourceTitle: labels.sourceTitle }}
          />
        </ConfigProvider>
      )
      expect(partial).toContain('Labels source (0/5)')
      expect(partial).toContain('目标列表 (0/0)')
    })

    it('counts equivalent selected keys once in SSR titles', () => {
      for (const selectionProp of ['selectedKeys', 'defaultSelectedKeys'] as const) {
        const html = renderToStaticMarkup(
          <Transfer
            dataSource={[{ key: 1, label: 'One' }]}
            {...{ [selectionProp]: { source: [1, '1'], target: [] } }}
          />
        )
        expect(html).toContain('Source (1/1)')
        expect(html).not.toContain('Source (2/1)')
      }
    })

    it('should apply custom className', () => {
      const { container } = render(<Transfer dataSource={dataSource} className="custom-transfer" />)
      expect(container.querySelector('.custom-transfer')).toBeInTheDocument()
    })

    it('reads FormItem target keys when value is omitted', () => {
      render(
        <Form value={{ keys: ['2'] }}>
          <FormItem name="keys" label="Move">
            <Transfer dataSource={dataSource} />
          </FormItem>
        </Form>
      )
      expect(screen.getByRole('group', { name: 'Target' })).toHaveTextContent('Item 2')
    })
  })

  describe('Transfer operations', () => {
    it('moves a checked item into the target panel when uncontrolled', async () => {
      const user = userEvent.setup()
      const onChange = vi.fn()
      render(<Transfer dataSource={dataSource} onChange={onChange} />)

      await user.click(screen.getByText('Item 1'))
      await user.click(screen.getByLabelText('Move selected to target'))

      expect(onChange).toHaveBeenCalled()
      expect(onChange.mock.calls[0][1]).toBe('right')
      const target = screen.getByRole('group', { name: 'Target' })
      expect(target).toHaveTextContent('Item 1')
    })

    it('keeps target order from value', () => {
      render(
        <Transfer
          dataSource={[
            { key: 'design', label: 'design' },
            { key: 'qa', label: 'qa' }
          ]}
          value={['qa', 'design']}
        />
      )
      const target = screen.getByRole('group', { name: 'Target' })
      const labels = Array.from(target.querySelectorAll('span.block.truncate')).map(
        (node) => node.textContent
      )
      expect(labels).toEqual(['qa', 'design'])
    })

    it('should disable move buttons when nothing selected', () => {
      render(<Transfer dataSource={dataSource} />)
      expect(screen.getByLabelText('Move selected to target')).toBeDisabled()
      expect(screen.getByLabelText('Move selected to source')).toBeDisabled()
    })
  })

  describe('Search', () => {
    it('should show search inputs when searchable', () => {
      const { container } = render(<Transfer dataSource={dataSource} searchable />)
      expect(container.querySelectorAll('input[type="search"]').length).toBe(2)
    })

    it('filters by description by default', async () => {
      const user = userEvent.setup()
      render(
        <Transfer
          dataSource={[{ key: 'auth', label: '鉴权', description: '核心权限' }]}
          searchable
        />
      )
      const search = document.querySelector('input[type="search"]') as HTMLInputElement
      await user.type(search, '核心')
      expect(screen.getByText('鉴权')).toBeInTheDocument()
      expect(screen.getByText('核心权限')).toBeInTheDocument()
    })
  })

  describe('Disabled', () => {
    it('should disable all checkboxes when disabled', () => {
      const { container } = render(<Transfer dataSource={dataSource} disabled />)
      container.querySelectorAll('input[type="checkbox"]').forEach((cb) => {
        expect(cb).toBeDisabled()
      })
    })

    it('should not allow selecting disabled items', () => {
      const { getByText } = render(<Transfer dataSource={dataSource} />)
      const checkbox = getByText('Item 5')
        .closest('label')!
        .querySelector('input[type="checkbox"]')!
      expect(checkbox).toBeDisabled()
    })
  })

  describe('Accessibility', () => {
    it('uses custom select-all and items ARIA templates on both panels', () => {
      render(
        <Transfer
          dataSource={dataSource}
          labels={{
            selectAllAriaLabel: 'Select all custom {title}',
            itemsAriaLabel: 'Custom items {title}'
          }}
        />
      )
      for (const title of ['Source', 'Target']) {
        expect(
          screen.getByRole('checkbox', { name: `Select all custom ${title}` })
        ).toBeInTheDocument()
        expect(screen.getByRole('group', { name: `Custom items ${title}` })).toBeInTheDocument()
      }
    })

    it('uses allowed ARIA in a required FormItem', async () => {
      const { container } = render(
        <Form>
          <FormItem name="keys" label="Move" required>
            <Transfer dataSource={dataSource} />
          </FormItem>
        </Form>
      )
      expect(screen.getByRole('group', { name: 'Move' })).toBeInTheDocument()
      const results = await axe(container, { runOnly: ['aria-allowed-attr'] })
      expect(results.violations).toEqual([])
    })

    it('should have correct ARIA structure', () => {
      render(<Transfer dataSource={dataSource} />)
      expect(screen.getByRole('group', { name: 'Source' })).toBeInTheDocument()
      expect(screen.queryAllByRole('listbox')).toHaveLength(0)
      expect(screen.getByLabelText('Move selected to target')).toBeInTheDocument()
    })

    it('should have no accessibility violations', async () => {
      const { container } = render(<Transfer dataSource={dataSource} searchable />)
      await expectNoA11yViolations(container)
    })

    it('uses official zhTW labels', () => {
      render(
        <ConfigProvider locale={zhTW}>
          <Transfer dataSource={dataSource} />
        </ConfigProvider>
      )
      expect(screen.getByRole('group', { name: '來源清單' })).toBeInTheDocument()
    })

    it('reuses the virtual window strategy across 30 source scrolls and rebuilds on invalidation', () => {
      const data = Array.from({ length: 20000 }, (_, index) => ({
        key: String(index),
        label: 'Row ' + index,
        description: index % 3 === 0 ? 'Detail ' + index : ''
      }))
      function Host() {
        const [tick, setTick] = useState(0)
        const [size, setSize] = useState<'sm' | 'md' | 'lg'>('md')
        return (
          <>
            <button onClick={() => setTick(tick + 1)}>tick {tick}</button>
            <button onClick={() => setSize(size === 'sm' ? 'lg' : 'sm')}>size {size}</button>
            <Transfer dataSource={data} size={size} />
          </>
        )
      }
      windowBuilds.count = 0
      render(<Host />)
      expect(windowBuilds.count).toBe(1)
      const source = screen.getByRole('group', { name: 'Source items' })
      windowBuilds.count = 0
      for (let index = 0; index < 30; index++) {
        source.scrollTop = Math.floor((20000000 * index) / 29)
        fireEvent.scroll(source)
      }
      expect(windowBuilds.count).toBe(0)
      fireEvent.click(screen.getByRole('button', { name: /tick/ }))
      expect(windowBuilds.count).toBe(0)
      windowBuilds.count = 0
      fireEvent.click(screen.getByRole('button', { name: /size/ }))
      expect(windowBuilds.count).toBe(1)
    }, 20_000)

    it('updates the virtual window after mutating a description in place on the same array', () => {
      const data = Array.from({ length: 200 }, (_, index) => ({
        key: String(index),
        label: 'Row ' + index,
        description: index === 0 ? 'initial description' : ''
      }))
      const { rerender } = render(<Transfer dataSource={data} />)
      const source = screen.getByRole('group', { name: 'Source items' }) as HTMLElement
      source.scrollTop = 5000
      fireEvent.scroll(source)
      const spacer = source.firstElementChild as HTMLElement
      const initialHeight = spacer.style.height
      const initialTransform = spacer.firstElementChild?.style.transform

      data[0].description = ''
      rerender(<Transfer dataSource={data} />)
      expect(spacer.style.height).not.toBe(initialHeight)
      expect(spacer.firstElementChild?.style.transform).not.toBe(initialTransform)
      const clearedHeight = spacer.style.height

      data[10].description = 'new description'
      rerender(<Transfer dataSource={data} />)
      expect(spacer.style.height).not.toBe(clearedHeight)

      windowBuilds.count = 0
      for (let index = 0; index < 10; index++) {
        source.scrollTop = 1000 + index * 500
        fireEvent.scroll(source)
      }
      expect(windowBuilds.count).toBe(0)
    })
  })

  it('does not repartition selections or recheck moveability on scrolls and unrelated updates', () => {
    const data = Array.from({ length: 2000 }, (_, index) => ({
      key: String(index),
      label: 'Row ' + index
    }))
    const targetValue = Array.from({ length: 1000 }, (_, i) => String(i + 1000))
    const selectedKeys = { source: ['999'], target: ['1999'] }
    function Host() {
      const [tick, setTick] = useState(0)
      return (
        <>
          <button onClick={() => setTick(tick + 1)}>tick {tick}</button>
          <Transfer
            dataSource={data}
            value={targetValue}
            selectedKeys={selectedKeys}
            data-tick={tick}
          />
        </>
      )
    }
    render(<Host />)
    const source = screen.getByRole('group', { name: 'Source items' })
    selectionCalls.partition = 0
    selectionCalls.canMove = 0
    for (let index = 1; index <= 30; index++) {
      source.scrollTop = Math.floor((source.scrollHeight * index) / 31)
      fireEvent.scroll(source)
    }
    for (let index = 0; index < 9; index++) {
      fireEvent.click(screen.getByRole('button', { name: /^tick/ }))
    }
    expect(selectionCalls.partition).toBe(0)
    expect(selectionCalls.canMove).toBe(0)
  })

  it('keeps full-list titles, hidden selection hints and in-place selected key edits consistent', () => {
    const selectedKeys: { source: (string | number)[]; target: (string | number)[] } = {
      source: ['1', '3'],
      target: []
    }
    const searchValue = { source: 'Item 1', target: '' }
    const view = render(
      <Transfer
        dataSource={dataSource}
        searchable
        selectedKeys={selectedKeys}
        searchValue={searchValue}
      />
    )
    const sourcePanel = () => screen.getByRole('group', { name: 'Source' })
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (2/5)')
    expect(sourcePanel().querySelector('[role="status"]')?.textContent).toBe(
      '1 selected hidden by search'
    )

    selectedKeys.source.push('2')
    view.rerender(
      <Transfer
        dataSource={dataSource}
        selectedKeys={selectedKeys}
        searchValue={searchValue}
        data-tick="1"
      />
    )
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (3/5)')
    expect(sourcePanel().querySelector('[role="status"]')?.textContent).toBe(
      '2 selected hidden by search'
    )

    view.rerender(
      <Transfer
        dataSource={dataSource}
        selectedKeys={selectedKeys}
        searchValue={{ source: '', target: '' }}
      />
    )
    expect(sourcePanel().querySelector('.font-medium')?.textContent).toBe('Source (3/5)')
    expect(sourcePanel().querySelector('[role="status"]')).toBeNull()
  })

  it('keeps row checked state, select-all and move behavior with mixed selections', () => {
    const items = [
      { key: 1, label: 'Alpha' },
      { key: '2', label: 'Beta' },
      { key: 3, label: 'Gamma', disabled: true },
      { key: '4', label: 'Delta' }
    ]
    const onChange = vi.fn()
    const onSelectChange = vi.fn()
    const view = render(
      <Transfer
        dataSource={items}
        value={[]}
        selectedKeys={{ source: ['1'], target: [] }}
        searchValue={{ source: '', target: '' }}
        searchable
        onChange={onChange}
        onSelectChange={onSelectChange}
      />
    )
    const rowCheckbox = (label: string) => screen.getByLabelText(label) as HTMLInputElement
    const headerCheckbox = () =>
      screen.getByRole('checkbox', { name: 'Select all in Source' }) as HTMLInputElement

    expect(rowCheckbox('Alpha').checked).toBe(true)
    expect(rowCheckbox('Beta').checked).toBe(false)
    expect(headerCheckbox().checked).toBe(false)
    expect(headerCheckbox().indeterminate).toBe(true)

    fireEvent.click(rowCheckbox('Beta'))
    expect(onSelectChange).toHaveBeenLastCalledWith({ source: ['1', '2'], target: [] })

    hasKeyCalls.count = 0
    view.rerender(
      <Transfer
        dataSource={items}
        value={[]}
        selectedKeys={{ source: ['1', 2, '4'], target: [] }}
        searchValue={{ source: '', target: '' }}
        searchable
        onChange={onChange}
        onSelectChange={onSelectChange}
      />
    )
    expect(hasKeyCalls.count).toBe(0)
    expect(headerCheckbox().checked).toBe(true)
    expect(headerCheckbox().indeterminate).toBe(false)

    // Search narrows visibleItems to Delta ('4'); select-all keeps hidden '1'.
    view.rerender(
      <Transfer
        dataSource={items}
        value={[]}
        selectedKeys={{ source: [1], target: [] }}
        searchValue={{ source: 'Delta', target: '' }}
        searchable
        onChange={onChange}
        onSelectChange={onSelectChange}
      />
    )
    expect(headerCheckbox().checked).toBe(false)
    expect(headerCheckbox().indeterminate).toBe(false)
    fireEvent.click(headerCheckbox())
    expect(onSelectChange).toHaveBeenLastCalledWith({ source: [1, '4'], target: [] })

    view.rerender(
      <Transfer
        dataSource={items}
        value={[]}
        selectedKeys={{ source: [1, '4'], target: [] }}
        searchValue={{ source: '', target: '' }}
        searchable
        onChange={onChange}
        onSelectChange={onSelectChange}
      />
    )
    fireEvent.click(screen.getByLabelText('Move selected to target'))
    expect(onChange).toHaveBeenLastCalledWith([1, '4'], 'right', [1, '4'])
  })
})
