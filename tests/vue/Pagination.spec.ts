/**
 * @vitest-environment happy-dom
 */

import { nextTick, h, ref } from 'vue'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import userEvent from '@testing-library/user-event'
import { Pagination } from '@expcat/tigercat-vue/Pagination'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { expectNoA11yViolations } from '../utils'

describe('Pagination', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders navigation with default aria-label', () => {
    const { container } = render(Pagination, { props: { total: 100 } })
    const nav = container.querySelector('nav')
    expect(nav).toBeInTheDocument()
    expect(nav).not.toHaveAttribute('role')
    expect(nav).toHaveAttribute('aria-label', 'Pagination')
  })

  it('allows overriding aria-label via attrs', () => {
    const { container } = render(Pagination, {
      props: { total: 100 },
      attrs: { 'aria-label': 'My pagination' }
    })
    expect(container.querySelector('nav')).toHaveAttribute('aria-label', 'My pagination')
  })

  it('merges attrs.class with className prop', () => {
    const { container } = render(Pagination, {
      props: { total: 100, className: 'from-prop' },
      attrs: { class: 'from-attrs' }
    })
    expect(container.querySelector('nav')).toHaveClass('from-prop')
    expect(container.querySelector('nav')).toHaveClass('from-attrs')
  })

  it('emits change when a page button is clicked', async () => {
    const onChange = vi.fn()
    render(Pagination, {
      props: { total: 100, pageSize: 10 },
      attrs: { onChange }
    })
    await fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(onChange).toHaveBeenCalledWith(2, 10)
  })

  it('sets aria-current on the active page', () => {
    render(Pagination, { props: { total: 100, pageSize: 10, current: 3 } })
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  })

  it('updates a polite page status in regular mode', async () => {
    const { container } = render(Pagination, { props: { total: 100, pageSize: 10 } })
    const nav = container.querySelector('nav')
    const status = nav?.querySelector('span.sr-only[aria-live="polite"]')

    expect(status).toBeInTheDocument()
    expect(nav?.firstElementChild).toBe(status)
    expect(nav?.querySelectorAll('[aria-live]')).toHaveLength(1)
    expect(status).toHaveTextContent('Page 1 of 10')

    await fireEvent.click(screen.getByRole('button', { name: 'Page 10' }))
    expect(status).toHaveTextContent('Page 10 of 10')
  })

  it('does not add a live page status in simple mode or when hidden', () => {
    const simple = render(Pagination, { props: { total: 100, pageSize: 10, simple: true } })
    expect(simple.container.querySelector('[aria-live]')).not.toBeInTheDocument()
    expect(screen.getByText('Page 1 of 10')).toBeInTheDocument()
    simple.unmount()

    const hidden = render(Pagination, {
      props: { total: 5, pageSize: 10, hideOnSinglePage: true }
    })
    expect(hidden.container.querySelector('nav')).not.toBeInTheDocument()
    expect(hidden.container.querySelector('[aria-live]')).not.toBeInTheDocument()
  })

  it('emits update:current and change together, and never emits NaN', async () => {
    const onChange = vi.fn()
    const onUpdateCurrent = vi.fn()
    render(Pagination, {
      props: { total: 100, pageSize: 10, current: Number.NaN },
      attrs: { onChange, 'onUpdate:current': onUpdateCurrent }
    })
    await fireEvent.click(screen.getByLabelText('Previous page'))
    expect(onChange).not.toHaveBeenCalled()
    await fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(onChange).toHaveBeenCalledWith(2, 10)
    expect(onUpdateCurrent).toHaveBeenCalledWith(2)
  })

  it('notifies the parent once when a controlled page is out of range', async () => {
    const onChange = vi.fn()
    const onUpdateCurrent = vi.fn()
    const { rerender } = render(Pagination, {
      props: { total: 50, pageSize: 10, current: 999 },
      attrs: { onChange, 'onUpdate:current': onUpdateCurrent }
    })

    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page')
    expect(onUpdateCurrent).toHaveBeenCalledTimes(1)
    expect(onUpdateCurrent).toHaveBeenCalledWith(5)
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(5, 10)

    await rerender({ total: 50, pageSize: 10, current: 5 })
    await rerender({ total: 50, pageSize: 10, current: 5, className: 'again' })
    expect(onUpdateCurrent).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('uses locale page indicator text in simple mode', () => {
    render({
      render: () =>
        h(ConfigProvider, { locale: zhCN }, () =>
          h(Pagination, { simple: true, total: 100, pageSize: 10, current: 1 })
        )
    })
    expect(screen.getByText('第 1 页，共 10 页')).toBeInTheDocument()
  })

  it('names the landmark from an official zhTW locale object', () => {
    render({
      render: () => h(ConfigProvider, { locale: zhTW }, () => h(Pagination, { total: 100 }))
    })
    expect(screen.getByRole('navigation', { name: '分頁' })).toBeInTheDocument()
  })

  it('disables prev/next on boundaries', () => {
    const { unmount } = render(Pagination, {
      props: { total: 100, pageSize: 10, current: 1 }
    })
    expect(screen.getByLabelText('Previous page')).toBeDisabled()

    unmount()
    render(Pagination, { props: { total: 100, pageSize: 10, current: 10 } })
    expect(screen.getByLabelText('Next page')).toBeDisabled()
  })

  it('disables all page buttons when disabled', () => {
    render(Pagination, { props: { total: 100, pageSize: 10, disabled: true } })
    screen.getAllByRole('button').forEach((btn) => expect(btn).toBeDisabled())
  })

  it('disables ellipsis jump controls when disabled', () => {
    render(Pagination, {
      props: { total: 200, pageSize: 10, current: 10, ellipsisJump: true, disabled: true }
    })
    const jumpControls = screen.getAllByLabelText('Go to page')
    expect(jumpControls.length).toBeGreaterThan(0)
    jumpControls.forEach((control) => expect(control).toBeDisabled())
  })

  it('uses text numeric ellipsis inputs with consistent prefix and non-numeric parsing', async () => {
    const cases = [
      { input: '1e', next: 1 },
      { input: '0x10', next: 1 },
      { input: '１２', next: null }
    ]
    for (const item of cases) {
      const onChange = vi.fn()
      const view = render(Pagination, {
        props: {
          current: 10,
          total: 200,
          pageSize: 10,
          ellipsisJump: true,
          showQuickJumper: true
        },
        attrs: { onChange }
      })
      const textboxes = screen.getAllByRole('textbox', { name: 'Go to page' })
      expect(textboxes).toHaveLength(2)
      const input = textboxes[0] as HTMLInputElement
      expect(input).toHaveAttribute('type', 'text')
      expect(input).toHaveAttribute('inputmode', 'numeric')

      await fireEvent.click(screen.getAllByRole('button', { name: 'Go to page' })[0])
      expect(input).toHaveFocus()
      await fireEvent.update(input, item.input)
      expect(onChange).not.toHaveBeenCalled()
      await fireEvent.keyDown(input, { key: 'Enter' })

      if (item.next === null) {
        expect(onChange).not.toHaveBeenCalled()
        expect(input.value).toBe(item.input)
      } else {
        expect(onChange).toHaveBeenCalledTimes(1)
        expect(onChange).toHaveBeenCalledWith(item.next, 10)
        expect(input.value).toBe('')
      }

      const quickJumper = screen.getByLabelText('Go to') as HTMLInputElement
      expect(quickJumper).toHaveAttribute('type', 'text')
      expect(quickJumper).toHaveAttribute('inputmode', 'numeric')
      view.unmount()
    }
  })

  it('clears ellipsis jump input after valid jumps and keeps invalid input', async () => {
    const onChange = vi.fn()
    render(Pagination, {
      props: { defaultCurrent: 8, total: 200, pageSize: 10, ellipsisJump: true },
      attrs: { onChange }
    })
    const rightInput = screen.getAllByRole('textbox', { name: 'Go to page' })[1] as HTMLInputElement

    // Page 8 and page 12 both keep the right ellipsis at token index 7.
    await fireEvent.update(rightInput, '12')
    await fireEvent.keyDown(rightInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(12, 10)
    expect(screen.getAllByRole('textbox', { name: 'Go to page' })[1]).toBe(rightInput)
    expect(rightInput.value).toBe('')

    await fireEvent.update(rightInput, '999')
    await fireEvent.keyDown(rightInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith(20, 10)
    expect(rightInput.value).toBe('')
    for (const el of screen.getAllByRole('textbox', { name: 'Go to page' })) {
      expect(el).toHaveValue('')
    }

    const lastInput = screen.getAllByRole('textbox', { name: 'Go to page' })[0] as HTMLInputElement
    await fireEvent.update(lastInput, 'abc')
    await fireEvent.keyDown(lastInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(lastInput.value).toBe('abc')
  })

  it('hides on single page when hideOnSinglePage is true', () => {
    const { container } = render(Pagination, {
      props: { total: 5, pageSize: 10, hideOnSinglePage: true }
    })
    expect(container.querySelector('nav')).not.toBeInTheDocument()
  })

  it('jumps to page on Enter when showQuickJumper', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(Pagination, {
      props: { total: 100, pageSize: 10, showQuickJumper: true },
      attrs: { onChange }
    })

    const input = screen.getByLabelText('Go to') as HTMLInputElement
    await user.type(input, '5')
    await user.keyboard('{Enter}')

    expect(onChange).toHaveBeenCalledWith(5, 10)
    expect(input.value).toBe('')
  })

  it('leaves the quick jumper unscheduled until submit by default', async () => {
    vi.useFakeTimers()
    const { emitted } = render(Pagination, {
      props: { total: 100, pageSize: 10, showQuickJumper: true }
    })
    const input = screen.getByLabelText('Go to')
    const timers = vi.getTimerCount()
    await fireEvent.update(input, '99')
    expect(vi.getTimerCount()).toBe(timers)
    await vi.advanceTimersByTimeAsync(450)
    expect(input).toHaveValue('99')
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute('aria-current', 'page')
    expect(emitted().change).toBeUndefined()

    await fireEvent.blur(input)
    expect(input).toHaveValue('')
    expect(emitted()['update:current']).toEqual([[10]])
    expect(emitted().change).toEqual([[10, 10]])
  })

  it('normalizes quick jumper input after idle validation with empty options', async () => {
    vi.useFakeTimers()
    const { emitted } = render(Pagination, {
      props: { total: 100, pageSize: 10, showQuickJumper: true, quickJumperValidation: {} }
    })

    const input = screen.getByLabelText('Go to') as HTMLInputElement
    await fireEvent.update(input, '99')

    expect(input.value).toBe('99')

    vi.advanceTimersByTime(120)
    await nextTick()

    expect(input.value).toBe('10')
    expect(emitted().change).toBeUndefined()
  })

  it('cancels pending validation when options change or the jumper unmounts', async () => {
    vi.useFakeTimers()
    const { rerender, unmount } = render(Pagination, {
      props: { total: 100, showQuickJumper: true, quickJumperValidation: { delay: 50 } }
    })
    const input = screen.getByLabelText('Go to')
    await fireEvent.update(input, '99')
    await rerender({ quickJumperValidation: { delay: 80 } })
    await vi.advanceTimersByTimeAsync(100)
    expect(input).toHaveValue('99')

    await fireEvent.update(input, '98')
    await rerender({ quickJumperValidation: undefined })
    await vi.advanceTimersByTimeAsync(100)
    expect(input).toHaveValue('98')
    await fireEvent.update(input, '97')
    await vi.advanceTimersByTimeAsync(450)
    expect(input).toHaveValue('97')

    await rerender({ quickJumperValidation: {} })
    await fireEvent.update(input, '96')
    expect(vi.getTimerCount()).toBe(1)
    unmount()
    expect(vi.getTimerCount()).toBe(0)
  })

  it('loads pagination locale lazily', async () => {
    render(Pagination, {
      props: {
        total: 100,
        pageSize: 10,
        showQuickJumper: true,
        locale: () =>
          Promise.resolve({
            zhCN: {
              pagination: {
                jumpToText: '跳至',
                pageText: '页'
              }
            }
          })
      }
    })

    expect(screen.getByLabelText('Go to')).toBeInTheDocument()
    expect(await screen.findByLabelText('跳至')).toBeInTheDocument()
    expect(screen.getByText('页')).toBeInTheDocument()
  })

  it('reports a size change only through page-size-change, never a duplicate change', async () => {
    const onPageSizeChange = vi.fn()
    const onChange = vi.fn()
    render(Pagination, {
      props: {
        total: 100,
        pageSize: 10,
        current: 10,
        showSizeChanger: true,
        pageSizeOptions: [10, 20, 50]
      },
      attrs: { onPageSizeChange, onChange }
    })

    // Use default English label from i18n system
    await fireEvent.update(screen.getByLabelText('Items per page'), '50')

    // current page 10 is clamped to 2 (100/50), carried by page-size-change
    expect(onPageSizeChange).toHaveBeenCalledWith(2, 50)
    // the clamp must not also surface as a page-navigation event
    expect(onChange).not.toHaveBeenCalled()
  })

  it('only skips the controlled page correction already reported by an internal size change', async () => {
    const current = ref(10)
    const total = ref(100)
    const onChange = vi.fn()
    const onUpdateCurrent = vi.fn()
    const onPageSizeChange = vi.fn((_page: number, size: number) => {
      if (size === 50) total.value = 40
    })
    render({
      render: () =>
        h(Pagination, {
          current: current.value,
          total: total.value,
          showSizeChanger: true,
          onChange,
          onPageSizeChange,
          'onUpdate:current': onUpdateCurrent
        })
    })

    const select = screen.getByLabelText('Items per page')
    await fireEvent.update(select, '20')
    expect(onPageSizeChange.mock.calls).toEqual([[5, 20]])
    expect(onUpdateCurrent.mock.calls).toEqual([[5]])
    expect(screen.getByText('5')).toHaveAttribute('aria-current', 'page')
    expect(onChange).not.toHaveBeenCalled()

    current.value = 9
    await nextTick()
    expect(onChange.mock.calls).toEqual([[5, 20]])
    await fireEvent.update(select, '50')
    expect(onPageSizeChange).toHaveBeenLastCalledWith(2, 50)
    expect(onUpdateCurrent.mock.calls).toEqual([[5], [5], [1]])
    expect(onChange.mock.calls).toEqual([
      [5, 20],
      [1, 50]
    ])
  })

  it('applies size classes', () => {
    const { container } = render(Pagination, {
      props: { total: 100, pageSize: 10, size: 'sm' }
    })
    expect(container.querySelector('button')).toHaveClass('h-7')
  })

  it('renders English Total N items by default without ConfigProvider', () => {
    render(Pagination, { props: { total: 240, pageSize: 20 } })
    expect(screen.getByText('Total 240 items')).toBeInTheDocument()
    expect(screen.queryByText('共 240 条')).not.toBeInTheDocument()
  })

  it('renders Chinese total under ConfigProvider zhCN', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(Pagination, { total: 240, pageSize: 20 })
        )
      }
    })
    expect(screen.getByText('共 240 条')).toBeInTheDocument()
  })

  it('renders English total under ConfigProvider enUS', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: enUS }, () =>
          h(Pagination, { total: 240, pageSize: 20 })
        )
      }
    })
    expect(screen.getByText('Total 240 items')).toBeInTheDocument()
  })

  it('lets explicit totalText win under zh-CN', () => {
    render({
      render() {
        return h(ConfigProvider, { locale: zhCN }, () =>
          h(Pagination, {
            total: 240,
            pageSize: 20,
            totalText: (total: number) => `Custom ${total}`
          })
        )
      }
    })
    expect(screen.getByText('Custom 240')).toBeInTheDocument()
    expect(screen.queryByText('共 240 条')).not.toBeInTheDocument()
  })

  it('formats labels.totalText template', () => {
    render(Pagination, {
      props: { total: 240, pageSize: 20, labels: { totalText: 'All {total}' } }
    })
    expect(screen.getByText('All 240')).toBeInTheDocument()
  })
  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(Pagination, {
        props: { total: 80, pageSize: 10, current: 2, showQuickJumper: true, showSizeChanger: true }
      })
      await expectNoA11yViolations(container)
    })
  })
  describe('Edge Cases', () => {
    it('should handle empty or minimal props without errors', () => {
      const { container } = render(Pagination)
      expect(container.firstChild).toBeTruthy()
    })
  })
})
