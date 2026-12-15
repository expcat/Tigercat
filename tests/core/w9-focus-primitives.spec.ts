/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import { collectOverlayListenerDocuments } from '../../packages/core/src/utils/anchored-overlay'
import { createRovingFocus } from '../../packages/core/src/utils/roving-focus'
import { createDismissLayer } from '../../packages/core/src/utils/dismiss-layer'

describe('roving focus', () => {
  it('moves with arrows, skips disabled items, and honors Home and End', () => {
    const active = vi.fn()
    const roving = createRovingFocus([{ id: 'a' }, { id: 'b', disabled: true }, { id: 'c' }], {
      orientation: 'horizontal',
      loop: true,
      onActive: active
    })

    expect(roving.getActive()).toBe('a')
    const preventDefault = () => undefined
    roving.onKeyDown({ key: 'ArrowRight', preventDefault })
    expect(roving.getActive()).toBe('c')
    roving.onKeyDown({ key: 'End', preventDefault })
    expect(roving.getActive()).toBe('c')
    roving.onKeyDown({ key: 'Home', preventDefault })
    expect(roving.getActive()).toBe('a')
    roving.onKeyDown({ key: 'ArrowLeft', preventDefault })
    expect(roving.getActive()).toBe('c')
    expect(active).toHaveBeenCalled()
  })
})

describe('dismiss layer', () => {
  afterEach(() => {
    document.body.replaceChildren()
  })

  it('lets only the top layer receive Escape and dismisses outside pointers', () => {
    const outer = document.createElement('div')
    const inner = document.createElement('div')
    const outside = document.createElement('button')
    outer.append(inner)
    document.body.append(outer, outside)

    const onOuter = vi.fn()
    const onInner = vi.fn()
    const outerLayer = createDismissLayer(outer, { onDismiss: onOuter })
    const innerLayer = createDismissLayer(inner, { onDismiss: onInner })
    outerLayer.bind()
    innerLayer.bind()

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onInner).toHaveBeenCalledTimes(1)
    expect(onOuter).not.toHaveBeenCalled()

    innerLayer.unbind()
    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(onOuter).toHaveBeenCalledTimes(1)
    outerLayer.unbind()
  })

  it('hears a pointerdown from the application document when the layer lives in another document', () => {
    const other = document.implementation.createHTMLDocument('frame')
    const layer = other.createElement('div')
    const inside = other.createElement('button')
    layer.append(inside)
    other.body.append(layer)
    const outside = document.createElement('button')
    document.body.append(outside)

    const onDismiss = vi.fn()
    const dismiss = createDismissLayer(layer, { onDismiss })
    dismiss.bind()

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(1)

    inside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(1)

    other.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(2)
    dismiss.unbind()
  })

  it('removes the pointerdown listener from every document on unbind', () => {
    const other = document.implementation.createHTMLDocument('frame')
    const layer = other.createElement('div')
    other.body.append(layer)
    const outside = document.createElement('button')
    document.body.append(outside)

    const onDismiss = vi.fn()
    const dismiss = createDismissLayer(layer, { onDismiss })
    dismiss.bind()
    dismiss.unbind()

    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    other.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    other.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('hears a pointerdown from a sibling same-origin frame but not from a frame inside the layer', () => {
    const iframe = document.createElement('iframe')
    const layer = document.createElement('div')
    const outside = document.createElement('button')
    const embedded = document.createElement('iframe')
    layer.append(embedded)
    document.body.append(iframe, layer, outside)
    const frameDocument = iframe.contentDocument
    const embeddedDocument = embedded.contentDocument
    expect(frameDocument).toBeTruthy()
    expect(embeddedDocument).toBeTruthy()
    const frameOutside = frameDocument?.createElement('button')
    frameDocument?.body.append(frameOutside)
    const embeddedOutside = embeddedDocument?.createElement('button')
    embeddedDocument?.body.append(embeddedOutside)

    const onDismiss = vi.fn()
    const dismiss = createDismissLayer(layer, { onDismiss })
    dismiss.bind()

    const pointerDocuments = collectOverlayListenerDocuments([layer], { includeFrames: true })
    expect(pointerDocuments).toContain(frameDocument)
    expect(pointerDocuments).not.toContain(embeddedDocument)
    const escapeDocuments = collectOverlayListenerDocuments([layer])
    expect(escapeDocuments).not.toContain(frameDocument)
    expect(escapeDocuments).not.toContain(embeddedDocument)

    frameOutside?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(1)

    embeddedOutside?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    frameDocument?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(1)

    frameOutside?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(2)

    frameDocument?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(2)

    dismiss.unbind()
    frameOutside?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    embeddedOutside?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    outside.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))
    expect(onDismiss).toHaveBeenCalledTimes(2)
  })

  it('leaves out frames whose document is not accessible', () => {
    const iframe = document.createElement('iframe')
    const layer = document.createElement('div')
    document.body.append(iframe, layer)
    Object.defineProperty(iframe, 'contentDocument', { value: null, configurable: true })

    expect(collectOverlayListenerDocuments([layer], { includeFrames: true })).toEqual([document])
    expect(collectOverlayListenerDocuments([layer])).toEqual([document])
  })
})
