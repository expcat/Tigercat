/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, fireEvent } from '@testing-library/vue'
import { nextTick, ref } from 'vue'
import { Slider } from '@expcat/tigercat-vue/Slider'
import { Form } from '@expcat/tigercat-vue/Form'
import { FormItem } from '@expcat/tigercat-vue/FormItem'
import { expectNoA11yViolationsIsolated, setThemeVariables, clearThemeVariables } from '../utils'

const getThumb = (container: HTMLElement) =>
  container.querySelector('[role="slider"]') as HTMLElement
const getThumbs = (container: HTMLElement) => container.querySelectorAll('[role="slider"]')

// Stub the track's getBoundingClientRect so track-click computations are deterministic.
const stubTrackRect = (container: HTMLElement, width = 200) => {
  const track = getThumb(container).parentElement as HTMLElement
  track.getBoundingClientRect = () =>
    ({
      left: 0,
      top: 0,
      right: width,
      bottom: 8,
      width,
      height: 8,
      x: 0,
      y: 0,
      toJSON: () => ({})
    }) as DOMRect
  return track
}

describe('Slider', () => {
  describe('Rendering', () => {
    it('should render a slider thumb by default', () => {
      const { container } = render(Slider)
      expect(getThumb(container)).toBeInTheDocument()
    })

    it('should apply custom className', () => {
      const { container } = render(Slider, { props: { className: 'custom-slider' } })
      expect(container.querySelector('.custom-slider')).toBeInTheDocument()
    })

    it('should keep the painted fill by default and drop it when showRange is false', () => {
      const filled = render(Slider, { props: { modelValue: 40 } }).container
      expect(filled.querySelector('.absolute.inset-y-0')).not.toBeNull()
      const empty = render(Slider, { props: { modelValue: 40, showRange: false } }).container
      expect(empty.querySelector('.absolute.inset-y-0')).toBeNull()
    })
  })

  describe('Value and ARIA', () => {
    it('should reflect value, min and max as aria attributes', () => {
      const { container } = render(Slider, { props: { modelValue: 15, min: 10, max: 20 } })
      const slider = getThumb(container)
      expect(slider).toHaveAttribute('role', 'slider')
      expect(slider).toHaveAttribute('aria-valuenow', '15')
      expect(slider).toHaveAttribute('aria-valuemin', '10')
      expect(slider).toHaveAttribute('aria-valuemax', '20')
    })

    it('should support negative values', () => {
      const { container } = render(Slider, { props: { modelValue: -5, min: -10, max: 0 } })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '-5')
    })

    it('should mark the disabled state with aria-disabled', () => {
      const { container } = render(Slider, { props: { disabled: true } })
      expect(getThumb(container)).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('Events', () => {
    it('should restore the committed value on Escape and allow a keyboard commit', async () => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: { defaultValue: 30, 'onUpdate:modelValue': onUpdate }
      })
      stubTrackRect(container, 200)
      const thumb = getThumb(container)

      await fireEvent.pointerDown(thumb, { clientX: 60, pointerId: 1, button: 0 })
      await fireEvent.pointerMove(document, { clientX: 140, pointerId: 1 })
      expect(thumb).toHaveAttribute('aria-valuenow', '70')
      expect(onUpdate).not.toHaveBeenCalled()

      await fireEvent.keyDown(thumb, { key: 'Escape' })
      await fireEvent.pointerUp(document, { clientX: 140, pointerId: 1 })
      expect(thumb).toHaveAttribute('aria-valuenow', '30')
      expect(onUpdate).not.toHaveBeenCalled()

      await fireEvent.keyDown(thumb, { key: 'ArrowRight' })
      expect(onUpdate.mock.calls).toEqual([[31]])
      expect(thumb).toHaveAttribute('aria-valuenow', '31')
    })

    it('emits update:modelValue on arrow key', async () => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: { modelValue: 50, 'onUpdate:modelValue': onUpdate }
      })
      await fireEvent.keyDown(getThumb(container), { key: 'ArrowRight' })
      expect(onUpdate).toHaveBeenCalled()
    })

    it('should not emit events when disabled', async () => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: { disabled: true, 'onUpdate:modelValue': onUpdate }
      })
      await fireEvent.keyDown(getThumb(container), { key: 'ArrowRight' })
      expect(onUpdate).not.toHaveBeenCalled()
    })
  })

  describe('Keyboard', () => {
    it.each([
      ['ArrowRight', 100],
      ['ArrowLeft', 0]
    ])('should not emit %s at the boundary', async (key, value) => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: { modelValue: value as number, min: 0, max: 100, 'onUpdate:modelValue': onUpdate }
      })
      await fireEvent.keyDown(getThumb(container), { key: key as string })
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('should be focusable', () => {
      const { container } = render(Slider)
      const slider = getThumb(container)
      slider.focus()
      expect(slider).toHaveFocus()
    })
  })

  describe('Controlled and uncontrolled', () => {
    it('should update aria-valuenow when the value prop changes', async () => {
      const { container, rerender } = render(Slider, { props: { modelValue: 30 } })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '30')
      await rerender({ modelValue: 70 })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '70')
    })

    it('should use defaultValue when value is not provided', () => {
      const { container } = render(Slider, { props: { defaultValue: 75 } })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '75')
    })

    it('initializes and submits a numeric string default without snapping it to the step', async () => {
      const onUpdate = vi.fn()
      const { container, rerender } = render(Slider, {
        props: {
          defaultValue: ' 42.5 ',
          min: 10,
          max: 70,
          step: 5,
          name: 'volume',
          'onUpdate:modelValue': onUpdate
        }
      })
      const thumb = getThumb(container)
      const hidden = container.querySelector('input[name="volume"]')
      expect(thumb).toHaveAttribute('aria-valuenow', '42.5')
      expect(hidden).toHaveValue('42.5')

      await rerender({ defaultValue: '55' })
      expect(thumb).toHaveAttribute('aria-valuenow', '42.5')
      expect(onUpdate).not.toHaveBeenCalled()

      await fireEvent.keyDown(thumb, { key: 'ArrowRight' })
      expect(onUpdate.mock.calls).toEqual([[45]])
      expect(thumb).toHaveAttribute('aria-valuenow', '45')
      expect(hidden).toHaveValue('45')
    })

    it('uses the default bounds for unparseable strings and strings passed in range mode', async () => {
      const onUpdate = vi.fn()
      for (const defaultValue of ['', ' \t', '42px', 'Infinity']) {
        const { container, unmount } = render(Slider, {
          props: { defaultValue, min: -10, max: 20, 'onUpdate:modelValue': onUpdate }
        })
        const thumb = getThumb(container)
        expect(thumb).toHaveAttribute('aria-valuenow', '-10')
        await fireEvent.keyDown(thumb, { key: 'Home' })
        unmount()
      }
      expect(onUpdate).not.toHaveBeenCalled()

      const { container } = render(Slider, {
        props: { defaultValue: '25,75', range: true, min: 10, max: 90 }
      })
      expect(
        Array.from(getThumbs(container), (thumb) => thumb.getAttribute('aria-valuenow'))
      ).toEqual(['10', '90'])
    })

    it('should initialize aria-valuenow from modelValue (default v-model)', () => {
      const { container } = render(Slider, { props: { modelValue: 40 } })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '40')
    })

    it('keeps the last displayed value after unbinding and ignores rejected requests', async () => {
      const onUpdate = vi.fn()
      const { container, rerender } = render(Slider, {
        props: { modelValue: 30, 'onUpdate:modelValue': onUpdate }
      })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '30')
      await rerender({ modelValue: 70 })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '70')
      await fireEvent.keyDown(getThumb(container), { key: 'ArrowLeft' })
      expect(onUpdate.mock.calls).toEqual([[69]])
      await rerender({ modelValue: undefined })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '70')

      await rerender({ modelValue: 120 })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '100')
      await rerender({ modelValue: undefined, max: 150 })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '100')
      expect(onUpdate.mock.calls).toEqual([[69]])
    })
  })

  describe('Range mode', () => {
    it('should give unnamed range instances unique thumb IDs and existing label references', async () => {
      const { container } = render({
        components: { Slider },
        template: `
          <span id="volume-label">Volume</span>
          <Slider range :default-value="[20, 80]" aria-labelledby="volume-label" />
          <Slider range :default-value="[30, 70]" aria-labelledby="volume-label" />
        `
      })
      const thumbs = Array.from(getThumbs(container))
      const ids = thumbs.map((thumb) => thumb.id)
      expect(thumbs).toHaveLength(4)
      for (const thumb of thumbs) {
        expect(thumb.id).not.toBe('')
        const references = thumb.getAttribute('aria-labelledby')?.split(/\s+/) ?? []
        expect(references).toContain('volume-label')
        expect(references).toContain(`${thumb.id}-suffix`)
        for (const reference of references) {
          expect(document.getElementById(reference)).toBeInTheDocument()
        }
      }
      expect(new Set(ids).size).toBe(4)
      await fireEvent.keyDown(thumbs[0], { key: 'ArrowRight' })
      expect(Array.from(getThumbs(container), (thumb) => thumb.id)).toEqual(ids)
    })

    it('should render two thumbs with correct aria values', () => {
      const { container } = render(Slider, {
        props: { modelValue: [30, 70], range: true, min: 0, max: 100 }
      })
      const thumbs = getThumbs(container)
      expect(thumbs.length).toBe(2)
      expect(thumbs[0]).toHaveAttribute('aria-valuenow', '30')
      expect(thumbs[1]).toHaveAttribute('aria-valuenow', '70')
    })

    it('should support defaultValue in range mode', () => {
      const { container } = render(Slider, { props: { defaultValue: [25, 75], range: true } })
      const thumbs = getThumbs(container)
      expect(thumbs[0]).toHaveAttribute('aria-valuenow', '25')
      expect(thumbs[1]).toHaveAttribute('aria-valuenow', '75')
    })

    it('keeps the sorted and clamped range after releasing the parent array', async () => {
      const modelValue: [number, number] = [110, 40]
      const { container, rerender } = render(Slider, {
        props: { modelValue, range: true, min: 0, max: 100, name: 'range' }
      })
      const thumbs = getThumbs(container)
      expect(thumbs[0]).toHaveAttribute('aria-valuenow', '40')
      expect(thumbs[1]).toHaveAttribute('aria-valuenow', '100')
      await rerender({ modelValue: undefined, max: 120 })
      modelValue[0] = 90
      await rerender({ max: 130 })
      expect(thumbs[0]).toHaveAttribute('aria-valuenow', '40')
      expect(thumbs[1]).toHaveAttribute('aria-valuenow', '100')
      expect(container.querySelector('input[name="range"]')).toHaveValue('40,100')
    })

    it('should emit an array value in range mode', async () => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: { modelValue: [20, 80], range: true, 'onUpdate:modelValue': onUpdate }
      })
      await fireEvent.keyDown(getThumbs(container)[0], { key: 'ArrowRight' })
      expect(Array.isArray(onUpdate.mock.calls[0][0])).toBe(true)
    })
    it('should label range thumbs with min/max', () => {
      const { container } = render(Slider, { props: { modelValue: [20, 80], range: true } })
      const thumbs = getThumbs(container)
      expect(thumbs[0].getAttribute('aria-label')).toContain('Minimum')
      expect(thumbs[1].getAttribute('aria-label')).toContain('Maximum')
    })

    it('should push the other thumb one step away when pushApart is set', async () => {
      const onUpdate = vi.fn()
      const { container } = render(Slider, {
        props: {
          defaultValue: [40, 50],
          range: true,
          pushApart: true,
          step: 10,
          'onUpdate:modelValue': onUpdate
        }
      })
      await fireEvent.keyDown(getThumbs(container)[0], { key: 'ArrowRight' })
      expect(onUpdate).toHaveBeenCalledWith([50, 60])
    })
  })

  describe('Track click', () => {
    it('should notify on every track press and update only when an enabled slider changes', async () => {
      const onUpdate = vi.fn()
      const onPointerdown = vi.fn()
      const { container } = render(Slider, {
        props: {
          modelValue: 0,
          min: 0,
          max: 100,
          step: 1,
          'onUpdate:modelValue': onUpdate,
          onPointerdown
        }
      })
      const track = stubTrackRect(container, 200)
      await fireEvent.pointerDown(track, { clientX: 0, pointerId: 1, button: 0 })
      await fireEvent.pointerUp(document, { clientX: 0, pointerId: 1 })
      expect(onPointerdown).toHaveBeenCalledTimes(1)
      expect(onUpdate).not.toHaveBeenCalled()

      await fireEvent.pointerDown(track, {
        clientX: 80,
        pointerId: 2,
        button: 0
      })
      expect(onPointerdown).toHaveBeenCalledTimes(2)
      await fireEvent.pointerUp(document, { clientX: 80, pointerId: 2 })
      expect(onUpdate).toHaveBeenCalledTimes(1)
      expect(onUpdate).toHaveBeenCalledWith(40)
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '0')

      const off = vi.fn()
      const { container: disabled } = render(Slider, {
        props: { modelValue: 0, disabled: true, 'onUpdate:modelValue': off, onPointerdown }
      })
      await fireEvent.pointerDown(stubTrackRect(disabled, 200), {
        clientX: 80,
        pointerId: 3,
        button: 0
      })
      expect(onPointerdown).toHaveBeenCalledTimes(3)
      expect(off).not.toHaveBeenCalled()
    })

    it('should notify once on track, hit area and thumb when the pointerdown is canceled', async () => {
      // Vue's native listeners use the clock to ignore events that predate their attachment.
      let now = Date.now()
      using clock = vi.spyOn(Date, 'now').mockImplementation(() => ++now)
      const onUpdate = vi.fn()
      const received: Array<[EventTarget | null, boolean]> = []
      const { container } = render(Slider, {
        props: {
          defaultValue: 0,
          'onUpdate:modelValue': onUpdate,
          onPointerdown: (event: PointerEvent) => {
            received.push([event.currentTarget, event.defaultPrevented])
            event.preventDefault()
          }
        }
      })
      const track = stubTrackRect(container)
      const area = track.parentElement!
      const thumb = getThumb(container)
      const event = new PointerEvent('pointerdown', {
        bubbles: true,
        cancelable: true,
        clientX: 80,
        pointerId: 1
      })

      await fireEvent(track, event)
      await fireEvent(area, event)
      await fireEvent(thumb, event)
      expect(received).toEqual([
        [track, false],
        [area, true],
        [thumb, true]
      ])
      expect(thumb).toHaveAttribute('aria-valuenow', '0')
      await fireEvent.pointerUp(document, { clientX: 80, pointerId: 1 })
      expect(onUpdate).not.toHaveBeenCalled()
    })

    it('should skip an equal range and move the nearer thumb for a different value', async () => {
      const onUpdate = vi.fn()
      const { container, rerender } = render(Slider, {
        props: {
          modelValue: [20, 80],
          range: true,
          min: 0,
          max: 100,
          step: 1,
          'onUpdate:modelValue': onUpdate
        }
      })
      const track = stubTrackRect(container, 200)
      await fireEvent.pointerDown(track, { clientX: 40, pointerId: 1, button: 0 })
      await fireEvent.pointerUp(document, { clientX: 40, pointerId: 1 })
      expect(onUpdate).not.toHaveBeenCalled()

      await rerender({ modelValue: [21, 80] })
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '21')
      await fireEvent.pointerDown(track, {
        clientX: 60,
        pointerId: 2,
        button: 0
      })
      await fireEvent.pointerUp(document, { clientX: 60, pointerId: 2 })
      expect(onUpdate.mock.calls).toEqual([[[30, 80]]])
    })
  })

  describe('Tooltip', () => {
    it('should show the value in a tooltip on hover when enabled', async () => {
      const { container } = render(Slider, { props: { modelValue: 50, tooltip: true } })
      await fireEvent.mouseEnter(getThumb(container))
      expect(container.textContent).toContain('50')
    })
  })

  describe('Marks', () => {
    it('should clamp an outside mark before committing its value', async () => {
      const onUpdate = vi.fn()
      const { container, getByRole } = render(Slider, {
        props: {
          defaultValue: 0,
          min: 0,
          max: 100,
          step: 10,
          marks: { 105: 'outside' },
          'onUpdate:modelValue': onUpdate
        }
      })
      await fireEvent.click(getByRole('button', { name: 'outside' }))
      expect(onUpdate.mock.calls).toEqual([[100]])
      expect(getThumb(container)).toHaveAttribute('aria-valuenow', '100')
    })

    it('should render custom mark labels', () => {
      const { container } = render(Slider, {
        props: { marks: { 0: '0°C', 50: '50°C', 100: '100°C' } }
      })
      expect(container.textContent).toContain('0°C')
      expect(container.textContent).toContain('50°C')
      expect(container.textContent).toContain('100°C')
    })
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = render(Slider, { props: { modelValue: 50, 'aria-label': 'Volume' } })
      await expectNoA11yViolationsIsolated(container)
    })

    it('sets aria-invalid when status is error', () => {
      const { container } = render(Slider, {
        props: { status: 'error', modelValue: 10, 'aria-label': 'Volume' }
      })
      expect(getThumb(container)).toHaveAttribute('aria-invalid', 'true')
    })
  })

  it('reads FormItem when value is omitted and validates only after a change', async () => {
    const validator = vi.fn((value: unknown) => (value === 50 ? 'Choose another volume' : null))
    const onFormUpdate = vi.fn()
    const fieldName = ref<string | undefined>('volume')
    const { container, findByText } = render({
      components: { Form, FormItem, Slider },
      setup() {
        const model = ref({ volume: 42 })
        return {
          fieldName,
          model,
          rules: { trigger: 'change', validator },
          updateModel(next: { volume: number }) {
            model.value = next
            onFormUpdate(next)
          }
        }
      },
      template: `
        <Form :model-value="model" @update:model-value="updateModel">
          <FormItem :name="fieldName" label="Volume" :rules="rules"><Slider /></FormItem>
        </Form>
      `
    })
    const thumb = getThumb(container)
    const track = stubTrackRect(container, 200)
    expect(thumb).toHaveAttribute('aria-valuenow', '42')

    await fireEvent.pointerDown(track, { clientX: 84, pointerId: 1, button: 0 })
    await fireEvent.pointerUp(document, { clientX: 84, pointerId: 1 })
    expect(onFormUpdate).not.toHaveBeenCalled()
    expect(validator).not.toHaveBeenCalled()

    await fireEvent.pointerDown(track, { clientX: 100, pointerId: 2, button: 0 })
    await fireEvent.pointerUp(document, { clientX: 100, pointerId: 2 })
    expect(onFormUpdate.mock.calls).toEqual([[{ volume: 50 }]])
    expect(await findByText('Choose another volume')).toBeVisible()
    expect(validator).toHaveBeenCalledTimes(1)
    expect(validator.mock.calls[0][0]).toBe(50)
    expect(thumb).toHaveAttribute('aria-valuenow', '50')

    fieldName.value = undefined
    await nextTick()
    expect(thumb).toHaveAttribute('aria-valuenow', '50')
    fieldName.value = 'volume'
    await nextTick()
    await fireEvent.reset(container.querySelector('form')!)
    expect(thumb).toHaveAttribute('aria-valuenow', '42')
  })
})
