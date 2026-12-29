/**
 * @vitest-environment happy-dom
 */

import React from 'react'
import { afterEach, describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Pagination } from '@expcat/tigercat-react/Pagination'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { enUS } from '@expcat/tigercat-core/locales/en-US'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { arSA } from '@expcat/tigercat-core/locales/ar-SA'
import { expectNoA11yViolations } from '../utils/react'

describe('Pagination', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('renders navigation with default aria-label', () => {
    const { container } = render(<Pagination total={100} />)
    const nav = container.querySelector('nav')
    expect(nav).toBeInTheDocument()
    expect(nav).not.toHaveAttribute('role')
    expect(nav).toHaveAttribute('aria-label', 'Pagination')
  })

  it('allows overriding aria-label via props', () => {
    const { container } = render(<Pagination total={100} aria-label="My pagination" />)
    expect(container.querySelector('nav')).toHaveAttribute('aria-label', 'My pagination')
  })

  it('calls onChange when a page button is clicked', async () => {
    const onChange = vi.fn()
    render(<Pagination total={100} pageSize={10} onChange={onChange} />)
    await fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(onChange).toHaveBeenCalledWith(2, 10)
  })

  it('does not call onChange when the current uncontrolled page is clicked', () => {
    const onChange = vi.fn()
    render(<Pagination total={100} onChange={onChange} />)
    fireEvent.click(screen.getByRole('button', { name: 'Page 1' }))
    expect(onChange).not.toHaveBeenCalled()
  })

  it('sets aria-current on the active page', () => {
    render(<Pagination total={100} pageSize={10} current={3} />)
    expect(screen.getByRole('button', { name: 'Page 3' })).toHaveAttribute('aria-current', 'page')
  })

  it('does not emit NaN when current is not a finite page', async () => {
    const onChange = vi.fn()
    render(<Pagination total={100} pageSize={10} current={Number.NaN} onChange={onChange} />)
    await fireEvent.click(screen.getByLabelText('Previous page'))
    expect(onChange).not.toHaveBeenCalled()
    await fireEvent.click(screen.getByRole('button', { name: 'Page 2' }))
    expect(onChange).toHaveBeenCalledWith(2, 10)
  })

  it('uses locale page indicator text in simple mode', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <Pagination simple total={100} pageSize={10} current={1} />
      </ConfigProvider>
    )
    expect(screen.getByText('第 1 页，共 10 页')).toBeInTheDocument()
  })

  it('names the landmark from an official zhTW locale object', () => {
    render(
      <ConfigProvider locale={zhTW}>
        <Pagination total={100} />
      </ConfigProvider>
    )
    expect(screen.getByRole('navigation', { name: '分頁' })).toBeInTheDocument()
  })

  it('writes dir from a component-level RTL locale without ConfigProvider', () => {
    const { container } = render(<Pagination total={50} locale={arSA} />)
    expect(container.querySelector('nav')).toHaveAttribute('dir', 'rtl')
  })

  it('disables prev/next on boundaries', () => {
    const { unmount } = render(<Pagination total={100} pageSize={10} current={1} />)
    expect(screen.getByLabelText('Previous page')).toBeDisabled()

    unmount()
    render(<Pagination total={100} pageSize={10} current={10} />)
    expect(screen.getByLabelText('Next page')).toBeDisabled()
  })

  it('disables all page buttons when disabled', () => {
    render(<Pagination total={100} pageSize={10} disabled />)
    screen.getAllByRole('button').forEach((btn) => expect(btn).toBeDisabled())
  })

  it('disables ellipsis jump controls when disabled', () => {
    render(<Pagination total={200} pageSize={10} current={10} ellipsisJump disabled />)
    const jumpControls = screen.getAllByLabelText('Go to page')
    expect(jumpControls.length).toBeGreaterThan(0)
    jumpControls.forEach((control) => expect(control).toBeDisabled())
  })

  it('focuses the adjacent input from each ellipsis jump button without changing page', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(
      <>
        <button type="button">Outside</button>
        <Pagination total={1000} defaultCurrent={50} ellipsisJump onChange={onChange} />
      </>
    )
    const buttons = screen.getAllByRole('button', { name: 'Go to page' })
    const inputs = screen.getAllByRole('textbox', { name: 'Go to page' })
    expect(buttons).toHaveLength(2)
    expect(inputs).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: 'Outside' }))
    await user.click(buttons[0])
    expect(inputs[0]).toHaveFocus()
    await user.click(buttons[1])
    expect(inputs[1]).toHaveFocus()
    buttons[0].focus()
    await user.keyboard('{Enter}')
    expect(inputs[0]).toHaveFocus()
    expect(onChange).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Page 50' })).toHaveAttribute('aria-current', 'page')

    await user.type(inputs[0], '30')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenCalledWith(30, 10)
  })

  it('keeps focus outside when clicking a disabled ellipsis jump button', () => {
    render(
      <>
        <button type="button">Outside</button>
        <Pagination total={1000} defaultCurrent={50} ellipsisJump disabled />
      </>
    )
    const outside = screen.getByRole('button', { name: 'Outside' })
    const ellipsis = screen.getAllByRole('button', { name: 'Go to page' })[0]

    outside.focus()
    fireEvent.click(ellipsis)
    expect(outside).toHaveFocus()
  })

  it('uses text numeric ellipsis inputs with consistent prefix and non-numeric parsing', async () => {
    const cases = [
      { input: '1e', next: 1 },
      { input: '0x10', next: 1 },
      { input: '１２', next: null }
    ]
    for (const item of cases) {
      const onChange = vi.fn()
      const view = render(
        <Pagination
          current={10}
          total={200}
          pageSize={10}
          ellipsisJump
          showQuickJumper
          onChange={onChange}
        />
      )
      const textboxes = screen.getAllByRole('textbox', { name: 'Go to page' })
      expect(textboxes).toHaveLength(2)
      const input = textboxes[0] as HTMLInputElement
      expect(input).toHaveAttribute('type', 'text')
      expect(input).toHaveAttribute('inputmode', 'numeric')

      fireEvent.click(screen.getAllByRole('button', { name: 'Go to page' })[0])
      expect(input).toHaveFocus()
      fireEvent.change(input, { target: { value: item.input } })
      expect(onChange).not.toHaveBeenCalled()
      fireEvent.keyDown(input, { key: 'Enter' })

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
    render(
      <Pagination defaultCurrent={8} total={200} pageSize={10} ellipsisJump onChange={onChange} />
    )
    const rightInput = screen.getAllByRole('textbox', { name: 'Go to page' })[1] as HTMLInputElement

    // Page 8 and page 12 both keep the right ellipsis at token index 7.
    fireEvent.change(rightInput, { target: { value: '12' } })
    fireEvent.keyDown(rightInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange).toHaveBeenLastCalledWith(12, 10)
    expect(screen.getAllByRole('textbox', { name: 'Go to page' })[1]).toBe(rightInput)
    expect(rightInput.value).toBe('')

    fireEvent.change(rightInput, { target: { value: '999' } })
    fireEvent.keyDown(rightInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(onChange).toHaveBeenLastCalledWith(20, 10)
    expect(rightInput.value).toBe('')
    for (const el of screen.getAllByRole('textbox', { name: 'Go to page' })) {
      expect(el).toHaveValue('')
    }

    const lastInput = screen.getAllByRole('textbox', { name: 'Go to page' })[0] as HTMLInputElement
    fireEvent.change(lastInput, { target: { value: 'abc' } })
    fireEvent.keyDown(lastInput, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledTimes(2)
    expect(lastInput.value).toBe('abc')
  })

  it('hides on single page when hideOnSinglePage is true', () => {
    const { container } = render(<Pagination total={5} pageSize={10} hideOnSinglePage />)
    expect(container.querySelector('nav')).not.toBeInTheDocument()
  })

  it('jumps to page on Enter when showQuickJumper', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()

    render(<Pagination total={100} pageSize={10} showQuickJumper onChange={onChange} />)

    const input = screen.getByLabelText('Go to') as HTMLInputElement
    await user.type(input, '5')
    await user.keyboard('{Enter}')

    expect(onChange).toHaveBeenCalledWith(5, 10)
    expect(input.value).toBe('')
  })

  it('clamps the quick jumper only on submit', async () => {
    const user = userEvent.setup()
    const onChange = vi.fn()
    render(<Pagination total={100} pageSize={10} showQuickJumper onChange={onChange} />)

    const input = screen.getByLabelText('Go to') as HTMLInputElement
    await user.type(input, '99')
    expect(input.value).toBe('99')
    expect(onChange).not.toHaveBeenCalled()
    await user.keyboard('{Enter}')
    expect(onChange).toHaveBeenCalledWith(10, 10)
    expect(input.value).toBe('')
  })

  it('clamps quick jumper input after the validation delay, and only when configured', () => {
    vi.useFakeTimers()
    const { unmount } = render(
      <Pagination total={100} pageSize={10} showQuickJumper quickJumperValidation={{ delay: 50 }} />
    )
    const input = screen.getByLabelText('Go to') as HTMLInputElement
    fireEvent.change(input, { target: { value: '99' } })
    expect(input.value).toBe('99')
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(input.value).toBe('10')

    unmount()
    render(<Pagination total={100} pageSize={10} showQuickJumper />)
    const plain = screen.getByLabelText('Go to') as HTMLInputElement
    fireEvent.change(plain, { target: { value: '99' } })
    act(() => {
      vi.advanceTimersByTime(500)
    })
    expect(plain.value).toBe('99')
  })

  it('loads pagination locale lazily', async () => {
    render(
      <Pagination
        total={100}
        pageSize={10}
        showQuickJumper
        locale={() =>
          Promise.resolve({
            zhCN: {
              pagination: {
                jumpToText: '跳至',
                pageText: '页'
              }
            }
          })
        }
      />
    )

    expect(screen.getByLabelText('Go to')).toBeInTheDocument()
    expect(await screen.findByLabelText('跳至')).toBeInTheDocument()
    expect(screen.getByText('页')).toBeInTheDocument()
  })

  it('reports a size change only through onPageSizeChange, never a duplicate onChange', async () => {
    const onPageSizeChange = vi.fn()
    const onChange = vi.fn()
    render(
      <Pagination
        total={100}
        pageSize={10}
        current={10}
        showSizeChanger
        pageSizeOptions={[10, 20, 50]}
        onPageSizeChange={onPageSizeChange}
        onChange={onChange}
      />
    )

    await fireEvent.change(screen.getByLabelText('Items per page'), {
      target: { value: '50' }
    })

    // current page 10 is clamped to 2 (100/50), carried by onPageSizeChange
    expect(onPageSizeChange).toHaveBeenCalledWith(2, 50)
    // the clamp must not also surface as a page-navigation event
    expect(onChange).not.toHaveBeenCalled()
  })

  it('only skips the controlled page correction already reported by an internal size change', () => {
    const onChange = vi.fn()
    const onPageSizeChange = vi.fn()
    function Parent({ current }: { current: number }) {
      const [total, setTotal] = React.useState(100)
      return (
        <Pagination
          current={current}
          total={total}
          showSizeChanger
          onChange={(page, size) => onChange(page, size)}
          onPageSizeChange={(page, size) => {
            onPageSizeChange(page, size)
            if (size === 50) setTotal(40)
          }}
        />
      )
    }

    const { rerender } = render(<Parent current={10} />)
    const select = screen.getByLabelText('Items per page')
    fireEvent.change(select, { target: { value: '20' } })
    rerender(<Parent current={10} />)
    expect(onPageSizeChange.mock.calls).toEqual([[5, 20]])
    expect(screen.getByText('5')).toHaveAttribute('aria-current', 'page')
    expect(onChange).not.toHaveBeenCalled()

    rerender(<Parent current={9} />)
    expect(onChange.mock.calls).toEqual([[5, 20]])
    fireEvent.change(select, { target: { value: '50' } })
    expect(onPageSizeChange).toHaveBeenLastCalledWith(2, 50)
    expect(onChange.mock.calls).toEqual([
      [5, 20],
      [1, 50]
    ])
  })

  it('applies size classes', () => {
    const { container } = render(<Pagination total={100} pageSize={10} size="sm" />)
    expect(container.querySelector('button')).toHaveClass('h-7')
  })

  it('renders English Total N items by default without ConfigProvider', () => {
    render(<Pagination total={240} pageSize={20} />)
    expect(screen.getByText('Total 240 items')).toBeInTheDocument()
    expect(screen.queryByText('共 240 条')).not.toBeInTheDocument()
  })

  it('renders Chinese total under ConfigProvider zhCN', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <Pagination total={240} pageSize={20} />
      </ConfigProvider>
    )
    expect(screen.getByText('共 240 条')).toBeInTheDocument()
  })

  it('renders English total under ConfigProvider enUS', () => {
    render(
      <ConfigProvider locale={enUS}>
        <Pagination total={240} pageSize={20} />
      </ConfigProvider>
    )
    expect(screen.getByText('Total 240 items')).toBeInTheDocument()
  })

  it('lets explicit totalText win under zh-CN', () => {
    render(
      <ConfigProvider locale={zhCN}>
        <Pagination total={240} pageSize={20} totalText={(total) => `Custom ${total}`} />
      </ConfigProvider>
    )
    expect(screen.getByText('Custom 240')).toBeInTheDocument()
    expect(screen.queryByText('共 240 条')).not.toBeInTheDocument()
  })

  it('formats labels.totalText template', () => {
    render(<Pagination total={240} pageSize={20} labels={{ totalText: 'All {total}' }} />)
    expect(screen.getByText('All 240')).toBeInTheDocument()
  })
  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(
        <Pagination total={80} pageSize={10} current={2} showQuickJumper showSizeChanger />
      )
      await expectNoA11yViolations(container)
    })
  })
  it('clamps an out-of-range controlled page on commit', () => {
    const onChange = vi.fn()
    render(<Pagination total={50} pageSize={10} current={999} onChange={onChange} />)
    expect(screen.getByRole('button', { name: 'Page 5' })).toHaveAttribute('aria-current', 'page')
    expect(onChange).toHaveBeenCalledWith(5, 10)
  })

  describe('Edge Cases', () => {
    it('should handle empty or minimal props without errors', () => {
      const { container } = render(<Pagination />)
      expect(container.firstChild).toBeTruthy()
    })
  })
})
