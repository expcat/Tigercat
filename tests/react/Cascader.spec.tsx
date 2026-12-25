/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, fireEvent, render, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import React, { useRef } from 'react'
import { Cascader, type CascaderRef } from '@expcat/tigercat-react/Cascader'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import * as TigercatCore from '@expcat/tigercat-core'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils/react'

const simpleOptions = [
  {
    label: 'Zhejiang',
    value: 'zhejiang',
    children: [
      {
        label: 'Hangzhou',
        value: 'hangzhou',
        children: [{ label: 'West Lake', value: 'westlake' }]
      },
      { label: 'Ningbo', value: 'ningbo' }
    ]
  },
  {
    label: 'Jiangsu',
    value: 'jiangsu',
    children: [{ label: 'Nanjing', value: 'nanjing' }]
  }
]

describe('Cascader', () => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(20, 20, 240, 32)
    )
  })
  afterEach(() => vi.restoreAllMocks())

  it.each(['empty options', 'no search matches'])('omits aria-controls for %s', (emptyState) => {
    const { getByRole, queryByRole } = render(
      <Cascader options={emptyState === 'empty options' ? [] : simpleOptions} searchable />
    )
    fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    if (emptyState === 'no search matches') {
      fireEvent.change(input, { target: { value: 'missing' } })
    }
    expect(input).toHaveAttribute('aria-expanded', 'true')
    expect(queryByRole('listbox')).not.toBeInTheDocument()
    expect(input).not.toHaveAttribute('aria-controls')
    expect(input).not.toHaveAttribute('aria-activedescendant')
  })

  it('forwards native root attributes and combobox focus attributes', () => {
    const { getByRole, getByTestId } = render(
      <Cascader
        options={simpleOptions}
        searchable
        title="Region picker"
        data-probe="cascader-native"
        aria-details="region-details"
        tabIndex={-1}
      />
    )
    const root = getByTestId('cascader')
    expect.soft(root).toHaveAttribute('title', 'Region picker')
    expect.soft(root).toHaveAttribute('data-probe', 'cascader-native')
    expect.soft(getByRole('combobox')).toHaveAttribute('aria-details', 'region-details')
    expect.soft(getByRole('combobox')).toHaveAttribute('tabindex', '-1')
    fireEvent.click(getByRole('combobox'))
    expect(getByRole('combobox').tagName).toBe('INPUT')
    expect.soft(getByRole('combobox')).toHaveAttribute('aria-details', 'region-details')
    expect(getByRole('combobox')).toHaveAttribute('tabindex', '-1')
  })

  it('ignores Enter while composing a search query', () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <Cascader options={[{ label: 'Alpha', value: 'a' }]} searchable onChange={onChange} />
    )
    fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Alpha' } })
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('option', { name: 'Alpha' }).id
    )
    fireEvent.keyDown(input, { key: 'Enter', isComposing: true, keyCode: 229 })
    expect.soft(onChange).not.toHaveBeenCalled()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'true')
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['a'])
  })

  it.each(['click', 'Enter'])('commits an explicit leaf with children via %s', async (action) => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <Cascader
        options={[
          {
            label: 'Leaf',
            value: 'leaf',
            isLeaf: true,
            children: [{ label: 'Hidden child', value: 'hidden' }]
          }
        ]}
        onChange={onChange}
      />
    )
    fireEvent.keyDown(getByRole('combobox'), { key: 'ArrowDown' })
    if (action === 'click') fireEvent.click(getByRole('option', { name: 'Leaf' }))
    else fireEvent.keyDown(getByRole('combobox'), { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['leaf'])
    expect(getByRole('combobox')).toHaveTextContent('Leaf')
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps an active search result after narrowing the query', () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <Cascader
        options={[
          { label: 'Alpha', value: 'a' },
          { label: 'Beta', value: 'b' },
          { label: 'Gamma', value: 'g' }
        ]}
        searchable
        onChange={onChange}
      />
    )
    fireEvent.click(getByRole('combobox'))
    const input = getByRole('combobox')
    fireEvent.change(input, { target: { value: 'a' } })
    fireEvent.keyDown(input, { key: 'End' })
    expect(input).toHaveAttribute(
      'aria-activedescendant',
      getByRole('option', { name: 'Gamma' }).id
    )
    fireEvent.change(input, { target: { value: 'Alpha' } })
    expect
      .soft(input)
      .toHaveAttribute('aria-activedescendant', getByRole('option', { name: 'Alpha' }).id)
    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(['a'])
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('keeps an uncontrolled selection after choosing a leaf', async () => {
    const user = userEvent.setup()
    const { getByRole, rerender } = render(<Cascader options={simpleOptions} aria-label="Region" />)
    const trigger = getByRole('combobox')
    expect(trigger).toHaveTextContent('Select an option')
    await user.click(trigger)
    await user.click(getByRole('option', { name: 'Zhejiang' }))
    await user.click(getByRole('option', { name: 'Hangzhou' }))
    await user.click(getByRole('option', { name: 'West Lake' }))
    expect(getByRole('combobox')).toHaveTextContent('Zhejiang / Hangzhou / West Lake')
    rerender(<Cascader options={simpleOptions} aria-label="Region" />)
    expect(getByRole('combobox')).toHaveTextContent('Zhejiang / Hangzhou / West Lake')
  })

  it('opens from a closed trigger with ArrowDown', async () => {
    const { getByRole } = render(<Cascader options={simpleOptions} aria-label="Keys" />)
    const trigger = getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(getByRole('option', { name: 'Zhejiang' })).toBeInTheDocument()
  })

  it('selects with keyboard without moving focus onto options', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <Cascader options={simpleOptions} aria-label="Keys" onChange={onChange} />
    )
    const trigger = getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'ArrowRight' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    expect(trigger).toHaveFocus()
    expect(onChange).toHaveBeenCalled()
  })

  it('expands on hover when expandTrigger is hover and ignores isLeaf true', async () => {
    const user = userEvent.setup()
    const { getByRole, queryByRole } = render(
      <Cascader
        options={[
          {
            label: 'Parent',
            value: 'p',
            children: [{ label: 'Child', value: 'c' }]
          },
          {
            label: 'Fake',
            value: 'f',
            isLeaf: true,
            children: [{ label: 'Hidden', value: 'h' }]
          }
        ]}
        expandTrigger="hover"
        aria-label="Hover"
      />
    )
    await user.click(getByRole('combobox'))
    fireEvent.mouseEnter(getByRole('option', { name: 'Parent' }))
    expect(getByRole('option', { name: 'Child' })).toBeInTheDocument()
    fireEvent.mouseEnter(getByRole('option', { name: 'Fake' }))
    expect(queryByRole('option', { name: 'Hidden' })).not.toBeInTheDocument()
  })

  it('keeps defaultSearchValue after open', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <Cascader options={simpleOptions} searchable defaultSearchValue="West" aria-label="Search" />
    )
    await user.click(getByRole('combobox'))
    expect(getByRole('combobox')).toHaveValue('West')
    expect(getByRole('option', { name: 'Zhejiang / Hangzhou / West Lake' })).toBeInTheDocument()
  })

  it('flattens lazily and rebuilds only when index inputs change', () => {
    using flattenSpy = vi.spyOn(TigercatCore, 'flattenCascaderOptions')
    const options = [
      {
        label: 'Alpha',
        value: 'a',
        children: [
          { label: 'Child One', value: 'a1' },
          { label: 'Child Two', value: 'a2' }
        ]
      },
      { label: 'Beta', value: 'b' }
    ]
    const { getByRole, getAllByRole, rerender } = render(
      <Cascader options={options} searchable={{ limit: 50 }} aria-label="Lazy search" />
    )
    fireEvent.click(getByRole('combobox'))
    expect(flattenSpy).toHaveBeenCalledTimes(0)

    const input = getByRole('combobox')
    fireEvent.change(input, { target: { value: 'Child' } })
    expect(flattenSpy).toHaveBeenCalledTimes(1)
    expect(getAllByRole('option')).toHaveLength(2)

    rerender(<Cascader options={options} searchable={{ limit: 50 }} aria-label="Lazy search" />)
    fireEvent.change(input, { target: { value: '' } })
    fireEvent.change(input, { target: { value: 'Child Two' } })
    expect(flattenSpy).toHaveBeenCalledTimes(1)
    expect(getByRole('option', { name: 'Alpha / Child Two' })).toBeInTheDocument()

    fireEvent.change(input, { target: { value: 'Child' } })
    rerender(
      <Cascader
        options={options}
        searchable={{ limit: 50 }}
        separator=" > "
        aria-label="Lazy search"
      />
    )
    expect(flattenSpy).toHaveBeenCalledTimes(2)
    expect(getByRole('option', { name: 'Alpha > Child One' })).toBeInTheDocument()

    rerender(
      <Cascader
        options={options}
        searchable={{ limit: 50 }}
        separator=" > "
        changeOnSelect
        aria-label="Lazy search"
      />
    )
    expect(flattenSpy).toHaveBeenCalledTimes(3)
    fireEvent.change(input, { target: { value: 'Beta' } })
    expect(flattenSpy).toHaveBeenCalledTimes(3)
    expect(getByRole('option', { name: 'Beta' })).toBeInTheDocument()
  })

  it('applies filter, limit and render to refreshed search data', () => {
    const filter = (_input: string, path: { label: string }[]) =>
      path[path.length - 1].label.startsWith('Child')
    const renderLabel = (input: string, path: { label: string }[]) =>
      input + ':' + path.map((item) => item.label).join('/')
    const initial = [{ label: 'Root', value: 'r', children: [{ label: 'Child A', value: 'ca' }] }]
    const { getByRole, getAllByRole, rerender } = render(
      <Cascader
        options={initial}
        searchable={{ filter, limit: 1, render: renderLabel }}
        aria-label="Custom search"
      />
    )
    fireEvent.click(getByRole('combobox'))
    fireEvent.change(getByRole('combobox'), { target: { value: 'c' } })
    expect(getAllByRole('option')).toHaveLength(1)
    expect(getByRole('option', { name: 'c:Root/Child A' })).toBeInTheDocument()

    const next = [
      {
        label: 'Root',
        value: 'r',
        children: [
          { label: 'Child A', value: 'ca' },
          { label: 'Child B', value: 'cb' }
        ]
      }
    ]
    rerender(
      <Cascader
        options={next}
        searchable={{ filter, limit: 2, render: renderLabel }}
        aria-label="Custom search"
      />
    )
    expect(getAllByRole('option')).toHaveLength(2)
    expect(getByRole('option', { name: 'c:Root/Child B' })).toBeInTheDocument()
  })

  it('reads FormItem and validates the committed path', async () => {
    const validator = vi.fn().mockResolvedValue(undefined)
    const user = userEvent.setup()
    const { getByRole, getByText, queryByText } = render(
      <Form value={{ region: undefined }} rules={{ region: [{ validator, trigger: 'change' }] }}>
        <FormItem name="region" label="Region">
          <Cascader options={simpleOptions} />
        </FormItem>
      </Form>
    )
    const trigger = getByRole('combobox')
    expect(trigger).toHaveAttribute('id')
    await user.click(trigger)
    expect(queryByText(/required/i)).not.toBeInTheDocument()
    await user.click(getByRole('option', { name: 'Jiangsu' }))
    await user.click(getByRole('option', { name: 'Nanjing' }))
    await waitFor(() => {
      expect(validator).toHaveBeenCalled()
    })
  })

  it('uses zh-TW labels from the official locale object', async () => {
    const { getByRole, getByText } = render(
      <ConfigProvider locale={zhTW}>
        <Cascader options={[]} aria-label="TW" />
      </ConfigProvider>
    )
    expect(getByText('請選擇')).toBeInTheDocument()
    fireEvent.click(getByRole('combobox'))
    expect(getByText('暫無結果')).toBeInTheDocument()
  })

  it('swaps column keys in RTL', async () => {
    const onChange = vi.fn()
    const { getByRole } = render(
      <ConfigProvider locale={arSA}>
        <Cascader options={simpleOptions} aria-label="RTL" onChange={onChange} />
      </ConfigProvider>
    )
    const trigger = getByRole('combobox')
    trigger.focus()
    fireEvent.keyDown(trigger, { key: 'ArrowDown' })
    fireEvent.keyDown(trigger, { key: 'Enter' })
    fireEvent.keyDown(trigger, { key: 'ArrowLeft' })
    expect(getByRole('option', { name: 'Hangzhou' })).toBeInTheDocument()
  })

  it('closes from Done without selecting a leaf', async () => {
    const user = userEvent.setup()
    const { getByRole, queryByRole } = render(
      <Cascader options={simpleOptions} aria-label="Done" />
    )
    await user.click(getByRole('combobox'))
    await user.click(getByRole('option', { name: 'Zhejiang' }))
    await user.click(getByRole('button', { name: 'Done' }))
    expect(queryByRole('option', { name: 'Hangzhou' })).not.toBeInTheDocument()
    expect(getByRole('combobox')).toHaveAttribute('aria-expanded', 'false')
  })

  it('focuses through ref.current.focus()', () => {
    function Probe() {
      const ref = useRef<CascaderRef>(null)
      return (
        <>
          <button type="button" onClick={() => ref.current?.focus()}>
            Focus
          </button>
          <Cascader ref={ref} options={simpleOptions} aria-label="Ref" />
        </>
      )
    }
    const { getByRole } = render(<Probe />)
    fireEvent.click(getByRole('button', { name: 'Focus' }))
    expect(getByRole('combobox')).toHaveFocus()
  })

  it('serializes the current path through a hidden input', () => {
    const { container } = render(
      <Cascader
        options={simpleOptions}
        name="region"
        value={['jiangsu', 'nanjing']}
        aria-label="Named"
      />
    )
    expect(container.querySelector('input[type="hidden"]')).toHaveValue(
      JSON.stringify(['jiangsu', 'nanjing'])
    )
  })

  it('has no accessibility violations when open with a label', async () => {
    const { container, getByRole } = render(
      <FormItem label="Region">
        <Cascader options={simpleOptions} />
      </FormItem>
    )
    fireEvent.click(getByRole('combobox'))
    await expectNoA11yViolations(container)
  })

  it('gives each parent option its own chevron', async () => {
    const user = userEvent.setup()
    const { getByRole, getAllByRole } = render(
      <Cascader options={simpleOptions} aria-label="Chevrons" />
    )
    await user.click(getByRole('combobox'))
    const parents = getAllByRole('option').filter((node) => node.querySelector('svg'))
    expect(parents.length).toBeGreaterThanOrEqual(2)
  })

  it('keeps search input in the trigger so scrolling the list does not hide it', async () => {
    const user = userEvent.setup()
    const { getByRole } = render(
      <Cascader options={simpleOptions} searchable aria-label="Scroll" />
    )
    await user.click(getByRole('combobox'))
    expect(getByRole('combobox').tagName).toBe('INPUT')
    const panel = getByRole('listbox').closest('[data-tiger-cascader-dropdown]')
    expect(panel).toBeInTheDocument()
    expect(panel?.querySelector('input')).toBeNull()
  })

  it('drops an in-flight lazy load when options are replaced', async () => {
    let resolveLoad!: (children: { label: string; value: string; isLeaf?: boolean }[]) => void
    const loadData = () =>
      new Promise<{ label: string; value: string; isLeaf?: boolean }[]>((resolve) => {
        resolveLoad = resolve
      })
    const onChange = vi.fn()
    const { getByRole, rerender } = render(
      <Cascader
        options={[{ label: 'Parent', value: 'p', isLeaf: false }]}
        defaultOpen
        loadData={loadData}
        onChange={onChange}
        aria-label="Lazy"
      />
    )
    fireEvent.click(getByRole('option', { name: 'Parent' }))
    rerender(
      <Cascader
        options={[{ label: 'Replacement', value: 'p', isLeaf: true }]}
        defaultOpen
        loadData={loadData}
        onChange={onChange}
        aria-label="Lazy"
      />
    )
    await act(async () => {
      resolveLoad([])
    })
    expect(onChange).not.toHaveBeenCalled()
  })
  it('deduplicates same-task lazy loads across click, hover and search', async () => {
    const pending = new Map<
      string,
      (children: Array<{ label: string; value: string; isLeaf?: boolean }>) => void
    >()
    const loadData = vi.fn(
      (option: { value: string | number }) =>
        new Promise<Array<{ label: string; value: string; isLeaf?: boolean }>>((resolve) => {
          pending.set(String(option.value), resolve)
        })
    )
    const { getByRole, getByText, queryByText } = render(
      <Cascader
        options={[
          { label: 'Click branch', value: 'a', isLeaf: false },
          { label: 'Hover branch', value: 'b', isLeaf: false },
          { label: 'Search branch', value: 's', isLeaf: false }
        ]}
        defaultOpen
        searchable
        changeOnSelect
        expandTrigger="hover"
        loadData={loadData}
      />
    )
    const clickOpt = getByRole('option', { name: 'Click branch' })
    const hoverOpt = getByRole('option', { name: 'Hover branch' })

    act(() => {
      fireEvent.click(clickOpt)
      fireEvent.click(clickOpt)
      fireEvent.mouseEnter(clickOpt)
      fireEvent.keyDown(getByRole('combobox'), { key: 'ArrowRight' })
    })
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(clickOpt.textContent).toContain('Loading...')

    await act(async () => {
      pending.get('a')?.([{ label: 'Child A', value: 'a1', isLeaf: true }])
    })
    expect(getByRole('option', { name: 'Child A' })).toBeInTheDocument()
    expect(clickOpt.textContent).not.toContain('Loading...')
    expect(queryByText('Loading...')).toBeNull()

    act(() => {
      fireEvent.mouseEnter(hoverOpt)
      fireEvent.click(hoverOpt)
      fireEvent.mouseEnter(hoverOpt)
    })
    expect(loadData).toHaveBeenCalledTimes(2)
    expect(hoverOpt.textContent).toContain('Loading...')

    await act(async () => {
      pending.get('b')?.([])
    })
    expect(queryByText('Loading...')).toBeNull()

    fireEvent.change(getByRole('combobox'), { target: { value: 'Search' } })
    const searchItem = getByRole('option', { name: 'Search branch' })
    act(() => {
      fireEvent.click(searchItem)
      fireEvent.click(searchItem)
    })
    expect(loadData).toHaveBeenCalledTimes(3)
    expect(searchItem.textContent).toContain('Loading...')

    await act(async () => {
      pending.get('s')?.([{ label: 'Search child', value: 's1', isLeaf: true }])
    })
    expect(queryByText('Loading...')).toBeNull()
    expect(getByText('Search branch / Search child')).toBeInTheDocument()
  })

  it('clears rejected in-flight loads and ignores stale results after options replacement or unmount', async () => {
    const pending: Array<{
      resolve: (children: Array<{ label: string; value: string; isLeaf?: boolean }>) => void
      reject: (reason?: unknown) => void
    }> = []
    const loadData = vi.fn(
      () =>
        new Promise<Array<{ label: string; value: string; isLeaf?: boolean }>>(
          (resolve, reject) => {
            pending.push({ resolve, reject })
          }
        )
    )
    const { getByRole, rerender, queryByRole, unmount } = render(
      <Cascader
        options={[{ label: 'Lazy root', value: 'p', isLeaf: false }]}
        defaultOpen
        loadData={loadData}
      />
    )
    const opt = getByRole('option', { name: 'Lazy root' })
    act(() => {
      fireEvent.click(opt)
      fireEvent.click(opt)
    })
    expect(loadData).toHaveBeenCalledTimes(1)
    expect(opt.textContent).toContain('Loading...')

    await act(async () => pending[0].reject(new Error('network')))
    expect(opt.textContent).not.toContain('Loading...')

    fireEvent.click(opt)
    expect(loadData).toHaveBeenCalledTimes(2)
    expect(opt.textContent).toContain('Loading...')

    rerender(
      <Cascader
        options={[{ label: 'Fresh root', value: 'p', isLeaf: false }]}
        defaultOpen
        loadData={loadData}
      />
    )
    const freshOpt = getByRole('option', { name: 'Fresh root' })
    expect(freshOpt.textContent).not.toContain('Loading...')
    fireEvent.click(freshOpt)
    expect(loadData).toHaveBeenCalledTimes(3)
    expect(freshOpt.textContent).toContain('Loading...')

    await act(async () => pending[1].resolve([{ label: 'Stale city', value: 'stale' }]))
    expect(queryByRole('option', { name: 'Stale city' })).toBeNull()
    expect(freshOpt.textContent).toContain('Loading...')

    await act(async () =>
      pending[2].resolve([{ label: 'Fresh city', value: 'fresh', isLeaf: true }])
    )
    expect(getByRole('option', { name: 'Fresh city' })).toBeInTheDocument()
    expect(freshOpt.textContent).not.toContain('Loading...')

    fireEvent.click(getByRole('option', { name: 'Fresh root' }))
    expect(loadData).toHaveBeenCalledTimes(3)

    unmount()
    await act(async () => pending[1].reject(new Error('after unmount')))
    expect(loadData).toHaveBeenCalledTimes(3)
  })
})
