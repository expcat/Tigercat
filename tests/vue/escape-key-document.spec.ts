/**
 * @vitest-environment happy-dom
 *
 * Teleport moves the same layer node into its target, so the layer ref never reports
 * that the document changed. The target can be a same-origin iframe and can change to
 * another frame while the layer stays open, so Escape has to be heard from whichever
 * document currently hosts the layer.
 */

import { fireEvent, render } from '@testing-library/vue'
import { defineComponent, h, nextTick, onBeforeUnmount, ref, type Ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { renderVueOverlayTeleport, useVueEscapeKey } from '../../packages/vue/src/utils/overlay'

function mountProbe(target: Ref<HTMLElement | null>, onEscape: () => void) {
  return render(
    defineComponent({
      setup() {
        const layerRef = ref<HTMLElement | null>(null)
        onBeforeUnmount(
          useVueEscapeKey({ enabled: ref(true), onEscape, layerRef, targetRef: target })
        )
        return () => renderVueOverlayTeleport(h('div', { ref: layerRef }, 'panel'), target.value)
      }
    })
  )
}

describe('useVueEscapeKey across documents', () => {
  it('dismisses from the document hosting the layer and follows it to a new one', async () => {
    const frameB = document.createElement('iframe')
    const frameC = document.createElement('iframe')
    document.body.append(frameB, frameC)
    const targetB = frameB.contentDocument!.body
    const targetC = frameC.contentDocument!.body
    const target = ref<HTMLElement | null>(targetB)
    const onEscape = vi.fn()

    try {
      const view = mountProbe(target, onEscape)
      await nextTick()
      expect(targetB.textContent).toBe('panel')

      fireEvent.keyDown(targetB, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(1)

      target.value = targetC
      await nextTick()
      expect(targetC.textContent).toBe('panel')

      fireEvent.keyDown(targetC, { key: 'Escape' })
      fireEvent.keyDown(targetB, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(2)

      view.unmount()
      fireEvent.keyDown(targetC, { key: 'Escape' })
      fireEvent.keyDown(document.body, { key: 'Escape' })
      expect(onEscape).toHaveBeenCalledTimes(2)
    } finally {
      frameB.remove()
      frameC.remove()
    }
  })
})
