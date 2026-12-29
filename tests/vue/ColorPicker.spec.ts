/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h } from 'vue'
import { renderToString } from '@vue/server-renderer'
import { render, screen, fireEvent, waitFor } from '@testing-library/vue'
import { ColorPicker } from '@expcat/tigercat-vue/ColorPicker'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { zhTW } from '@expcat/tigercat-core/locales/zh-TW'
import { jaJP } from '@expcat/tigercat-core/locales/ja-JP'
import { renderWithProps, axe, expectNoA11yViolations } from '../utils'

function trigger(container: HTMLElement) {
  return container.querySelector('[data-tiger-colorpicker-trigger]') as HTMLButtonElement
}

async function startSv(s = 80, v = 80) {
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
  await fireEvent.pointerDown(plane, { clientX: s, clientY: 100 - v, pointerId: 1 })
  return plane
}

async function clickSv(s = 80, v = 80) {
  const plane = await startSv(s, v)
  return fireEvent.pointerUp(plane, { clientX: s, clientY: 100 - v, pointerId: 1 })
}

describe('ColorPicker', () => {
  it('preserves root style and native attributes during SSR', async () => {
    const html = await renderToString(
      h(ColorPicker, { style: { margin: '13px' }, 'data-probe': 'c056' })
    )
    const container = document.createElement('div')
    container.innerHTML = html
    expect(container.firstElementChild).toHaveAttribute('data-probe', 'c056')
    expect((container.firstElementChild as HTMLElement).style.margin).toBe('13px')
  })

  it('applies className without dropping the wrapper', () => {
    const { container } = renderWithProps(ColorPicker, { className: 'my-picker' })
    const root = container.querySelector('.my-picker') as HTMLElement
    expect(root).toBeInTheDocument()
    expect(root.className).toMatch(/inline-block/)
  })

  it('opens a modal dialog from a native button trigger', async () => {
    const { container } = renderWithProps(ColorPicker, { modelValue: '#2563eb' })
    const button = trigger(container)
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('aria-haspopup')).toBe('dialog')
    await fireEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })

  it('does not open when disabled', async () => {
    const { container } = renderWithProps(ColorPicker, { disabled: true })
    await fireEvent.click(trigger(container))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('renders presets as a ColorSwatch radiogroup', async () => {
    const { container } = renderWithProps(ColorPicker, {
      modelValue: '#000000',
      presets: ['#ff0000', '#00ff00', '#0000ff']
    })
    await fireEvent.click(trigger(container))
    expect(screen.getByRole('radiogroup')).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(3)
  })

  it('commits typed input', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: { modelValue: '#2563eb', 'onUpdate:modelValue': onChange }
    })
    await fireEvent.click(trigger(container))
    const input = document.body.querySelector('input[type="text"]') as HTMLInputElement
    await fireEvent.update(input, '#fff')
    expect(onChange).not.toHaveBeenCalled()
    expect(input).toHaveValue('#fff')
    await fireEvent.update(input, '#ff00aa')
    expect(onChange).not.toHaveBeenCalled()
    expect(input).toHaveValue('#ff00aa')
    await fireEvent.blur(input)
    expect(onChange).toHaveBeenCalledWith('#ff00aa')
  })

  it.each(['foo', 'hsl(1..2 100% 50%)', 'rgba(255, 0, 0, 1..2)'])(
    'does not paint or submit an unparseable color: %s',
    async (value) => {
      const { container } = renderWithProps(ColorPicker, { modelValue: value, name: 'color' })
      const swatch = trigger(container).firstElementChild as HTMLElement
      expect(swatch.style.boxShadow).toBe('')
      expect(container.querySelector('input[name="color"]')).toHaveValue('')
      await fireEvent.click(trigger(container))
      const input = document.body.querySelector('input[type="text"]') as HTMLInputElement
      expect(input).toHaveValue(value)
      expect(input).toHaveAttribute('aria-invalid', 'true')
    }
  )

  it('opens read-only colors without unsupported button ARIA or value changes', async () => {
    const onChange = vi.fn()
    const { container } = renderWithProps(ColorPicker, {
      readOnly: true,
      modelValue: '#2563eb',
      name: 'color',
      presets: ['#ff0000'],
      'onUpdate:modelValue': onChange
    })
    const button = trigger(container)
    expect(button).not.toHaveAttribute('aria-readonly')
    expect(button).not.toBeDisabled()
    await fireEvent.click(button)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: 'Color value' })).toHaveAttribute('readonly')
    await fireEvent.click(screen.getByRole('radio', { name: '#ff0000' }))
    expect(onChange).not.toHaveBeenCalled()
    expect(container.querySelector('input[name="color"]')).toHaveValue('#2563eb')
    const results = await axe(document.body, { runOnly: ['aria-allowed-attr'] })
    expect(results.violations).toEqual([])
  })

  it('emits rgb after an SV change when format is rgb', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: { modelValue: '#808080', format: 'rgb', 'onUpdate:modelValue': onChange }
    })
    await fireEvent.click(trigger(container))
    await clickSv(90, 90)
    expect(onChange).toHaveBeenCalled()
    const emitted = String(onChange.mock.calls.at(-1)?.[0])
    expect(emitted.startsWith('rgb')).toBe(true)
  })

  it('restores the committed color when an SV drag is cancelled', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: { defaultValue: '#ff0000', name: 'color', 'onUpdate:modelValue': onChange }
    })
    await fireEvent.click(trigger(container))
    const plane = await startSv()
    expect(screen.getByText('#cc2929')).toBeInTheDocument()

    await fireEvent.pointerCancel(plane, { pointerId: 1 })
    await fireEvent.pointerUp(plane, { pointerId: 1 })

    expect(screen.getByText('#ff0000')).toBeInTheDocument()
    expect(plane).toHaveAttribute('aria-valuenow', '100')
    expect(container.querySelector('input[name="color"]')).toHaveValue('#ff0000')
    expect(onChange).not.toHaveBeenCalled()

    await startSv()
    await fireEvent.keyDown(plane, { key: 'Escape' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(container.querySelector('input[name="color"]')).toHaveValue('#ff0000')
    expect(onChange).not.toHaveBeenCalled()
  })

  it('selects a preset through ColorSwatch', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: { modelValue: '#000000', presets: ['#ff0000'], 'onUpdate:modelValue': onChange }
    })
    await fireEvent.click(trigger(container))
    await fireEvent.click(screen.getByRole('radio', { name: '#ff0000' }))
    expect(onChange).toHaveBeenCalledWith('#ff0000')
  })

  it('keeps the controlled color when the parent rejects a preset', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: {
        modelValue: '#ff0000',
        name: 'color',
        presets: ['#00ff00'],
        closeOnSelect: false,
        'onUpdate:modelValue': onChange
      }
    })
    await fireEvent.click(trigger(container))
    await fireEvent.click(screen.getByRole('radio', { name: '#00ff00' }))
    expect(onChange).toHaveBeenCalledWith('#00ff00')
    const swatch = trigger(container).firstElementChild as HTMLElement
    expect(swatch.style.boxShadow).toMatch(/rgb\(255,\s*0,\s*0\)/)
    expect(screen.getByRole('textbox', { name: 'Color value' })).toHaveValue('#ff0000')
    expect(container.querySelector('input[type="hidden"]')).toHaveValue('#ff0000')
  })

  it('paints the trigger from rgba instead of falling back to black', () => {
    const { container } = renderWithProps(ColorPicker, {
      modelValue: 'rgba(37, 99, 235, 0.8)',
      showAlpha: true
    })
    const swatch = trigger(container).firstElementChild as HTMLElement
    const painted = `${swatch.style.boxShadow} ${swatch.style.backgroundColor}`
    expect(painted).toMatch(/37/)
    expect(painted).toMatch(/99/)
    expect(painted).toMatch(/235/)
  })

  it('emits rgba when the alpha slider moves under format=rgb', async () => {
    const onUpdate = vi.fn()
    const { container } = render(ColorPicker, {
      props: {
        modelValue: 'rgba(37, 99, 235, 0.8)',
        showAlpha: true,
        format: 'rgb',
        'onUpdate:modelValue': onUpdate
      }
    })
    await fireEvent.click(trigger(container))
    const slider = document.body.querySelector('input[aria-label="Alpha"]') as HTMLInputElement
    await fireEvent.pointerDown(slider, { pointerId: 1 })
    await fireEvent.update(slider, '50')
    await fireEvent.pointerCancel(slider, { pointerId: 1 })
    await fireEvent.update(slider, '60')
    await fireEvent.change(slider)
    expect(slider).toHaveValue('80')
    expect(onUpdate).not.toHaveBeenCalled()

    await fireEvent.pointerDown(slider, { pointerId: 1 })
    await fireEvent.update(slider, '50')
    expect(onUpdate).not.toHaveBeenCalled()
    await fireEvent.change(slider)
    const emitted = String(onUpdate.mock.calls[0][0])
    expect(emitted).toMatch(/rgba\(/)
  })

  it('uses ConfigProvider zh-CN for trigger / panel / clear', async () => {
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhCN }, () => h(ColorPicker, { modelValue: '#2563eb' }))
      }
    })
    const { container } = render(Wrapper)
    expect(trigger(container).getAttribute('aria-label')).toBe('选择颜色')
    await fireEvent.click(trigger(container))
    expect(screen.getByRole('dialog', { name: '颜色' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '清空' })).toBeInTheDocument()
  })

  it('uses official zhTW and jaJP objects', () => {
    const Tw = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: zhTW }, () => h(ColorPicker, { modelValue: '#2563eb' }))
      }
    })
    const { container, unmount } = render(Tw)
    expect(trigger(container).getAttribute('aria-label')).toBe('選擇顏色')
    unmount()
    const Ja = defineComponent({
      setup() {
        return () =>
          h(ConfigProvider, { locale: jaJP }, () => h(ColorPicker, { modelValue: '#2563eb' }))
      }
    })
    const ja = render(Ja)
    expect(trigger(ja.container).getAttribute('aria-label')).toBe('色を選択')
  })

  it('emits null when Clear is clicked', async () => {
    const onChange = vi.fn()
    const { container } = render(ColorPicker, {
      props: { modelValue: '#2563eb', 'onUpdate:modelValue': onChange }
    })
    await fireEvent.click(trigger(container))
    await fireEvent.click(document.body.querySelector('[data-tiger-colorpicker-clear]')!)
    expect(onChange).toHaveBeenCalledWith(null)
  })

  it('does not treat opening the panel as a field blur', async () => {
    const validator = vi.fn(() => undefined)
    const Wrapper = defineComponent({
      setup() {
        return () =>
          h(Form, null, () =>
            h(FormItem, { name: 'color', label: 'Theme', rules: [{ validator }] }, () =>
              h(ColorPicker)
            )
          )
      }
    })
    const { container } = render(Wrapper)
    expect(trigger(container).id).toBeTruthy()
    await fireEvent.click(trigger(container))
    expect(validator).not.toHaveBeenCalled()
    await clickSv(70, 70)
    await waitFor(() => expect(validator).toHaveBeenCalled())
  })

  it('has no accessibility violations when open', async () => {
    renderWithProps(ColorPicker, { defaultOpen: true, modelValue: '#2563eb', presets: ['#ff0000'] })
    await expectNoA11yViolations(document.body)
  })
})
