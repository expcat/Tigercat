/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import React, { act, createRef } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { ColorPicker, type ColorPickerRef } from '@expcat/tigercat-react/ColorPicker'
import { ConfigProvider } from '@expcat/tigercat-react/ConfigProvider'
import { Form } from '@expcat/tigercat-react/Form'
import { FormItem } from '@expcat/tigercat-react/FormItem'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { axe, expectNoA11yViolations } from '../utils/react'

function trigger(container: HTMLElement) {
  return container.querySelector('[data-tiger-colorpicker-trigger]') as HTMLButtonElement
}

function open(container: HTMLElement) {
  fireEvent.click(trigger(container))
}

function startSv(s = 80, v = 80) {
  const plane = document.body.querySelector('[data-tiger-colorpicker-sv]') as HTMLElement
  plane.getBoundingClientRect = () =>
    ({
      x: 0,
      y: 0,
      left: 0,
      top: 0,
      right: 100,
      bottom: 100,
      width: 100,
      height: 100,
      toJSON: () => undefined
    }) as DOMRect
  fireEvent.pointerDown(plane, { clientX: s, clientY: 100 - v, pointerId: 1 })
  return plane
}

function clickSv(s = 80, v = 80) {
  const plane = startSv(s, v)
  fireEvent.pointerUp(plane, { clientX: s, clientY: 100 - v, pointerId: 1 })
}

describe('ColorPicker', () => {
  it('preserves root style and native attributes during SSR', () => {
    const html = renderToStaticMarkup(<ColorPicker style={{ margin: '13px' }} data-probe="c056" />)
    const container = document.createElement('div')
    container.innerHTML = html
    expect(container.firstElementChild).toHaveAttribute('data-probe', 'c056')
    expect((container.firstElementChild as HTMLElement).style.margin).toBe('13px')
  })

  it('applies className without dropping the wrapper', () => {
    const { container } = render(<ColorPicker className="my-picker" />)
    const root = container.querySelector('.my-picker') as HTMLElement
    expect(root).toBeInTheDocument()
    expect(root.className).toMatch(/inline-block/)
  })

  it('opens a modal dialog from a native button trigger', () => {
    const { container } = render(<ColorPicker value="#2563eb" />)
    const button = trigger(container)
    expect(button.tagName).toBe('BUTTON')
    expect(button).toHaveAttribute('aria-haspopup', 'dialog')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(button).toHaveAttribute('aria-controls')
  })

  it('does not open when disabled', () => {
    const { container } = render(<ColorPicker disabled />)
    fireEvent.click(trigger(container))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('opens read-only colors without unsupported button ARIA or value changes', async () => {
    const onChange = vi.fn()
    const { container } = render(
      <ColorPicker
        readOnly
        value="#2563eb"
        name="color"
        presets={['#ff0000']}
        onChange={onChange}
      />
    )
    const button = trigger(container)
    expect(button).not.toHaveAttribute('aria-readonly')
    expect(button).not.toBeDisabled()
    fireEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Color value' })).toHaveAttribute('readonly')
    fireEvent.click(screen.getByRole('radio', { name: '#ff0000' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(container.querySelector('input[name="color"]')).toHaveValue('#2563eb')
    const results = await axe(document.body, { runOnly: ['aria-allowed-attr'] })
    expect(results.violations).toEqual([])
  })

  it('renders presets as a ColorSwatch radiogroup', () => {
    const { container } = render(
      <ColorPicker value="#000000" presets={['#ff0000', '#00ff00', '#0000ff']} />
    )
    open(container)
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
  })

  it('commits typed input in the current format', () => {
    const onChange = vi.fn()
    const { container } = render(<ColorPicker value="#2563eb" onChange={onChange} />)
    open(container)
    const input = document.body.querySelector('input[type="text"]') as HTMLInputElement
    fireEvent.change(input, { target: { value: '#fff' } })
    expect(onChange).not.toHaveBeenCalled()
    expect(input).toHaveValue('#fff')
    fireEvent.change(input, { target: { value: '#ff00aa' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.blur(input)
    expect(onChange).toHaveBeenCalledWith('#ff00aa')
  })

  it.each(['foo', 'hsl(1..2 100% 50%)', 'rgba(255, 0, 0, 1..2)'])(
    'does not paint or submit an unparseable color: %s',
    (value) => {
      const { container } = render(<ColorPicker value={value} name="color" />)
      const swatch = trigger(container).firstElementChild as HTMLElement
      expect(swatch.style.boxShadow).toBe('')
      expect(swatch.style.backgroundColor).toBe('')
      expect(container.querySelector('input[name="color"]')).toHaveValue('')
      open(container)
      const input = document.body.querySelector('input[type="text"]') as HTMLInputElement
      expect(input).toHaveValue(value)
      expect(input).toHaveAttribute('aria-invalid', 'true')
    }
  )

  it('opens with Enter and Space on the trigger', () => {
    const { container } = render(<ColorPicker value="#2563eb" />)
    const button = trigger(container)
    fireEvent.keyDown(button, { key: 'Enter' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.keyDown(button, { key: 'Enter' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    fireEvent.keyDown(button, { key: ' ' })
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('emits rgb after an SV change when format is rgb', () => {
    const onChange = vi.fn()
    const { container } = render(<ColorPicker value="#808080" format="rgb" onChange={onChange} />)
    open(container)
    clickSv(90, 90)
    expect(onChange).toHaveBeenCalled()
    const emitted = String(onChange.mock.calls.at(-1)?.[0])
    expect(emitted.startsWith('rgb')).toBe(true)
    expect(emitted).not.toMatch(/^#/)
  })

  it('restores the committed color when an SV drag is cancelled', () => {
    const onChange = vi.fn()
    const { container } = render(
      <ColorPicker defaultValue="#ff0000" name="color" onChange={onChange} />
    )
    open(container)
    const plane = startSv()
    expect(screen.getByText('#cc2929')).toBeInTheDocument()

    fireEvent.pointerCancel(plane, { pointerId: 1 })
    fireEvent.pointerUp(plane, { pointerId: 1 })

    expect(screen.getByText('#ff0000')).toBeInTheDocument()
    expect(plane).toHaveAttribute('aria-valuenow', '100')
    expect(container.querySelector('input[name="color"]')).toHaveValue('#ff0000')
    expect(onChange).not.toHaveBeenCalled()

    startSv()
    fireEvent.keyDown(plane, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(container.querySelector('input[name="color"]')).toHaveValue('#ff0000')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('keeps hex format when dragging hue of a saturated color', () => {
    const onChange = vi.fn()
    const { container } = render(<ColorPicker value="#ff0000" format="hex" onChange={onChange} />)
    open(container)
    const hue = screen.getByRole('slider', { name: 'Hue' })
    fireEvent.change(hue, { target: { value: '120' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.pointerUp(hue)
    const emitted = String(onChange.mock.calls.at(-1)?.[0])
    expect(emitted).toMatch(/^#[0-9a-f]{6}$/)
  })

  it('selects a preset through ColorSwatch', () => {
    const onChange = vi.fn()
    const { container } = render(
      <ColorPicker value="#000000" presets={['#ff0000']} onChange={onChange} />
    )
    open(container)
    fireEvent.click(screen.getByRole('radio', { name: '#ff0000' }))
    expect(onChange).toHaveBeenCalledWith('#ff0000')
  })

  it('keeps the controlled color when the parent rejects a preset', () => {
    const onChange = vi.fn()
    const { container } = render(
      <ColorPicker
        value="#ff0000"
        name="color"
        presets={['#00ff00']}
        closeOnSelect={false}
        onChange={onChange}
      />
    )
    open(container)
    fireEvent.click(screen.getByRole('radio', { name: '#00ff00' }))
    expect(onChange).toHaveBeenCalledWith('#00ff00')
    const swatch = trigger(container).firstElementChild as HTMLElement
    expect(swatch.style.boxShadow).toMatch(/rgb\(255,\s*0,\s*0\)/)
    expect(screen.getByRole('textbox', { name: 'Color value' })).toHaveValue('#ff0000')
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('#ff0000')
  })

  it('paints the trigger from rgba instead of falling back to black', () => {
    const { container } = render(<ColorPicker value="rgba(37, 99, 235, 0.8)" showAlpha />)
    const swatch = trigger(container).firstElementChild as HTMLElement
    const painted = `${swatch.style.boxShadow} ${swatch.style.backgroundColor}`
    expect(painted).toMatch(/37/)
    expect(painted).toMatch(/99/)
    expect(painted).toMatch(/235/)
  })

  it('emits rgba when the alpha slider moves under format=rgb', () => {
    const onChange = vi.fn()
    const { container } = render(
      <ColorPicker value="rgba(37, 99, 235, 0.8)" showAlpha format="rgb" onChange={onChange} />
    )
    open(container)
    const alpha = screen.getByRole('slider', { name: 'Alpha' })
    fireEvent.pointerDown(alpha, { pointerId: 1 })
    fireEvent.change(alpha, { target: { value: '50' } })
    fireEvent.pointerCancel(alpha, { pointerId: 1 })
    fireEvent.change(alpha, { target: { value: '60' } })
    fireEvent.pointerUp(alpha, { pointerId: 1 })
    expect(alpha).toHaveValue('80')
    expect(onChange).not.toHaveBeenCalled()

    fireEvent.pointerDown(alpha, { pointerId: 1 })
    fireEvent.change(alpha, { target: { value: '50' } })
    expect(onChange).not.toHaveBeenCalled()
    fireEvent.pointerUp(alpha, { pointerId: 1 })
    const emitted = String(onChange.mock.calls[0][0])
    expect(emitted).toMatch(/rgba\(/)
    expect(emitted).not.toMatch(/^#[0-9a-fA-F]{6}$/)
  })

  it('uncontrolled defaultValue survives rerender and updates from a preset', () => {
    const { container, rerender } = render(
      <ColorPicker defaultValue="#111111" presets={['#ff0000']} />
    )
    open(container)
    fireEvent.click(screen.getByRole('radio', { name: '#ff0000' }))
    rerender(<ColorPicker defaultValue="#111111" presets={['#ff0000']} />)
    const swatch = trigger(container).firstElementChild as HTMLElement
    expect(swatch.style.boxShadow).toMatch(/255/)
  })

  it('uses ConfigProvider zh-CN for trigger / panel / clear', () => {
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <ColorPicker value="#2563eb" />
      </ConfigProvider>
    )
    expect(trigger(container)).toHaveAttribute('aria-label', '选择颜色')
    open(container)
    expect(screen.getByRole('dialog', { name: '颜色' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '清空' })).toBeInTheDocument()
  })

  it('uses official zhTW and jaJP objects', () => {
    const { container, rerender } = render(
      <ConfigProvider locale={zhTW}>
        <ColorPicker value="#2563eb" />
      </ConfigProvider>
    )
    expect(trigger(container)).toHaveAttribute('aria-label', '選擇顏色')
    rerender(
      <ConfigProvider locale={jaJP}>
        <ColorPicker value="#2563eb" />
      </ConfigProvider>
    )
    expect(trigger(container)).toHaveAttribute('aria-label', '色を選択')
  })

  it('lets labels.trigger override locale text', () => {
    const { container } = render(
      <ConfigProvider locale={zhCN}>
        <ColorPicker value="#2563eb" labels={{ trigger: '自定义颜色' }} />
      </ConfigProvider>
    )
    expect(trigger(container)).toHaveAttribute('aria-label', '自定义颜色')
  })

  it('emits null when Clear is clicked', () => {
    const onChange = vi.fn()
    const { container } = render(<ColorPicker value="#2563eb" onChange={onChange} />)
    open(container)
    fireEvent.click(document.body.querySelector('[data-tiger-colorpicker-clear]')!)
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('does not treat opening the panel as a field blur', async () => {
    const validator = vi.fn(() => undefined)
    const { container } = render(
      <Form>
        <FormItem name="color" label="Theme" rules={[{ validator }]}>
          <ColorPicker />
        </FormItem>
      </Form>
    )
    expect(trigger(container)).toHaveAttribute('id')
    open(container)
    expect(validator).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('slider', { name: /Saturation/ }))
    clickSv(70, 70)
    await waitFor(() => expect(validator).toHaveBeenCalled())
  })

  it('opens, closes, and focuses through the imperative ref (T26)', () => {
    const ref = createRef<ColorPickerRef>()
    const { container } = render(<ColorPicker ref={ref} />)
    const button = trigger(container)
    expect(typeof ref.current?.open).toBe('function')
    act(() => {
      ref.current?.open()
    })
    expect(button).toHaveAttribute('aria-expanded', 'true')
    act(() => {
      ref.current?.close()
    })
    expect(button).toHaveAttribute('aria-expanded', 'false')
    act(() => {
      ref.current?.focus()
    })
    expect(button).toHaveFocus()
  })

  it('has no accessibility violations when open', async () => {
    render(<ColorPicker defaultOpen value="#2563eb" presets={['#ff0000']} />)
    await expectNoA11yViolations(document.body)
  })
})
