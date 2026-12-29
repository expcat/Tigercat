/**
 * @vitest-environment happy-dom
 */

import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  createImperativeHost,
  createToastQueue,
  resetDevWarnCache,
  resolveImperativeMountTarget,
  shouldHandleToastSurfaceEvent
} from '@expcat/tigercat-core'
import { createAdoptedElement } from '../utils/foreign-node'

describe('imperative host (dom)', () => {
  afterEach(() => {
    document.body.innerHTML = ''
    resetDevWarnCache()
  })

  it('mounts on the overlay-host chain and remounts when the root is yanked', () => {
    const unmount = vi.fn()
    const host = createImperativeHost({
      mount: (element) => {
        element.setAttribute('data-mounted', 'true')
        return { id: 1 }
      },
      unmount
    })

    const handle = host.ensure()
    expect(handle).toBeTruthy()
    expect(document.querySelector('[data-tiger-imperative-host]')).toBeTruthy()

    document.body.innerHTML = ''
    expect(host.isMounted()).toBe(false)

    host.ensure()
    expect(unmount).toHaveBeenCalled()
    expect(document.querySelector('[data-tiger-imperative-host]')).toBeTruthy()
    host.teardown()
  })

  it('moves to a new container on the next ensure', () => {
    const host = createImperativeHost({
      mount: () => ({ id: 1 }),
      unmount: () => undefined
    })
    const first = document.createElement('div')
    const second = document.createElement('div')
    document.body.append(first, second)

    host.ensure(first)
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeTruthy()

    host.ensure(second)
    expect(first.querySelector('[data-tiger-imperative-host]')).toBeNull()
    expect(second.querySelector('[data-tiger-imperative-host]')).toBeTruthy()
    host.teardown()
  })

  it('does not fall back to body when a selector matches nothing', () => {
    const host = createImperativeHost({
      mount: () => ({ id: 1 }),
      unmount: () => undefined
    })
    expect(host.ensure('#missing-host')).toBeNull()
    expect(document.querySelector('[data-tiger-imperative-host]')).toBeNull()
  })

  it('warns and falls back for an illegal selector', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const target = resolveImperativeMountTarget('[')
    expect(target).toBe(document.body)
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('creates the host with the target document ownerDocument across documents', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument
    expect(iframeDoc).toBeTruthy()
    expect(iframeDoc).not.toBe(document)

    const doc = iframeDoc as Document
    const createElementSpy = vi.spyOn(doc, 'createElement')
    const unmount = vi.fn()
    const host = createImperativeHost({
      mount: (element) => ({ tag: element.tagName }),
      unmount
    })

    try {
      const section = doc.createElement('section')
      doc.body.appendChild(section)
      const nextSection = doc.createElement('section')
      createElementSpy.mockClear()

      expect(host.ensure(section)).toEqual({ tag: 'DIV' })
      const firstHost = host.getElement()
      expect(firstHost?.parentElement).toBe(section)
      expect(firstHost?.ownerDocument).toBe(doc)
      expect(createElementSpy).toHaveBeenCalledTimes(1)
      expect(createElementSpy).toHaveBeenCalledWith('div')

      section.remove()
      expect(host.isMounted()).toBe(false)
      doc.body.appendChild(nextSection)
      expect(host.ensure(nextSection)).toEqual({ tag: 'DIV' })
      expect(firstHost?.isConnected).toBe(false)
      expect(section.childNodes).toHaveLength(0)
      expect(host.getElement()?.parentElement).toBe(nextSection)
      expect(host.getElement()?.ownerDocument).toBe(doc)
      expect(createElementSpy).toHaveBeenCalledTimes(2)

      host.teardown()
      expect(unmount).toHaveBeenCalledTimes(2)
      expect(doc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
    } finally {
      host.teardown()
      createElementSpy.mockRestore()
      iframe.remove()
    }
  })

  it('resolves a cross-realm HTMLElement into an iframe container and mounts with its document', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument!
    const createElementSpy = vi.spyOn(iframeDoc, 'createElement')
    const host = createImperativeHost({
      mount: (element) => ({ tag: element.tagName }),
      unmount: () => undefined
    })

    try {
      const foreignSection = createAdoptedElement('section')
      iframeDoc.body.appendChild(foreignSection)
      expect(foreignSection instanceof HTMLElement).toBe(false)
      expect(foreignSection.ownerDocument).toBe(iframeDoc)
      expect(resolveImperativeMountTarget(foreignSection)).toBe(foreignSection)
      createElementSpy.mockClear()

      expect(host.ensure(foreignSection)).toEqual({ tag: 'DIV' })
      expect(foreignSection.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
      expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(createElementSpy).toHaveBeenCalledTimes(1)

      foreignSection.remove()
      expect(host.isMounted()).toBe(false)
      iframeDoc.body.appendChild(foreignSection)
      expect(host.ensure(foreignSection)).toEqual({ tag: 'DIV' })
      expect(foreignSection.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
    } finally {
      host.teardown()
      createElementSpy.mockRestore()
      iframe.remove()
    }
  })

  it('creates hosts in each target document when switching containers across documents', () => {
    const iframe = document.createElement('iframe')
    document.body.appendChild(iframe)
    const iframeDoc = iframe.contentDocument!
    const iframeCreateSpy = vi.spyOn(iframeDoc, 'createElement')
    const mainCreateSpy = vi.spyOn(document, 'createElement')
    const host = createImperativeHost({
      mount: (element) => ({ tag: element.tagName }),
      unmount: () => undefined
    })

    try {
      const firstIframeSection = iframeDoc.createElement('section')
      iframeDoc.body.appendChild(firstIframeSection)
      const mainSection = document.createElement('section')
      document.body.appendChild(mainSection)
      const secondIframeSection = iframeDoc.createElement('section')
      iframeDoc.body.appendChild(secondIframeSection)
      iframeCreateSpy.mockClear()
      mainCreateSpy.mockClear()

      host.ensure(firstIframeSection)
      expect(iframeCreateSpy).toHaveBeenCalledTimes(1)
      expect(mainCreateSpy).not.toHaveBeenCalled()

      host.ensure(mainSection)
      expect(mainCreateSpy).toHaveBeenCalledTimes(1)
      expect(mainCreateSpy).toHaveBeenCalledWith('div')
      expect(iframeDoc.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(firstIframeSection.childNodes).toHaveLength(0)
      expect(mainSection.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)

      host.ensure(secondIframeSection)
      expect(iframeCreateSpy).toHaveBeenCalledTimes(2)
      expect(mainCreateSpy).toHaveBeenCalledTimes(1)
      expect(document.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(0)
      expect(mainSection.childNodes).toHaveLength(0)
      expect(secondIframeSection.querySelectorAll('[data-tiger-imperative-host]')).toHaveLength(1)
    } finally {
      host.teardown()
      iframeCreateSpy.mockRestore()
      mainCreateSpy.mockRestore()
      iframe.remove()
    }
  })
})

describe('toast queue (dom)', () => {
  it('stores duration timers and only fires onClose once after a manual close', () => {
    vi.useFakeTimers()
    const onClose = vi.fn()
    const queue = createToastQueue()
    const item = queue.add({ duration: 3000, onClose })
    expect(item).toBeTruthy()
    expect(queue.getSnapshot()).toHaveLength(1)

    queue.remove(item!.id)
    expect(onClose).toHaveBeenCalledTimes(1)

    vi.advanceTimersByTime(3000)
    expect(onClose).toHaveBeenCalledTimes(1)
    expect(queue.getSnapshot()).toHaveLength(0)
    vi.useRealTimers()
  })

  it('keeps every add in the snapshot in the same turn', () => {
    const queue = createToastQueue()
    queue.add({ duration: 0 })
    queue.add({ duration: 0 })
    queue.add({ duration: 0 })
    expect(queue.getSnapshot()).toHaveLength(3)
    queue.clear()
  })

  it('ignores clicks that start on inner buttons', () => {
    const button = document.createElement('button')
    const toast = document.createElement('div')
    toast.append(button)
    expect(shouldHandleToastSurfaceEvent({ target: button, currentTarget: toast })).toBe(false)
    expect(shouldHandleToastSurfaceEvent({ target: toast, currentTarget: toast })).toBe(true)
  })
})
