/**
 * @vitest-environment happy-dom
 */

import { setImmediate as nextTurn } from 'node:timers/promises'
import { describe, expect, it, vi } from 'vitest'
import {
  buildPrintLayoutCss,
  getPrintLayoutClasses,
  getPrintLayoutPageKey,
  mountPrintInstanceStyle,
  printPrintLayoutRoot,
  printLayoutHeaderClasses,
  printLayoutPageBreakClasses,
  resolvePrintPageBox
} from '@expcat/tigercat-core'

describe('print-layout-utils', () => {
  it('resolves named paper into width, height, and @page size', () => {
    const a4 = resolvePrintPageBox('A4', 'portrait')
    expect(a4.width).toBe('210mm')
    expect(a4.height).toBe('297mm')
    expect(a4.pageSize).toContain('A4')
    const letter = resolvePrintPageBox('Letter', 'landscape')
    expect(letter.pageSize).toContain('Letter')
    expect(letter.pageSize).toContain('landscape')
  })

  it('accepts custom width and height', () => {
    const box = resolvePrintPageBox('A4', 'portrait', 100, 150)
    expect(box.width).toBe('100mm')
    expect(box.height).toBe('150mm')
    expect(buildPrintLayoutCss()).toContain('@page')
    expect(buildPrintLayoutCss()).toContain('size: A4 portrait')
    expect(getPrintLayoutPageKey(box).length).toBeGreaterThan(0)
  })

  it('uses A4 for an unknown preset and removes the instance page rule on dispose', () => {
    const box = resolvePrintPageBox('Tabloid', 'portrait')
    expect(box.pageSize).toContain('A4')
    expect(box.width).toBe('210mm')
    const root = document.createElement('div')
    document.body.appendChild(root)
    const detach = mountPrintInstanceStyle(document, 'sheet-test', box)
    const node = document.head.querySelector('[data-tiger-print-page="sheet-test"]')
    expect(node?.textContent).toContain('A4 portrait')
    expect(node?.textContent).not.toContain('body')
    detach()
    expect(document.head.querySelector('[data-tiger-print-page="sheet-test"]')).toBeNull()
    root.remove()
  })

  it('does not hide the page-break box in print', () => {
    expect(printLayoutPageBreakClasses).not.toContain('print:hidden')
    expect(printLayoutHeaderClasses).not.toContain('hidden')
    expect(getPrintLayoutClasses()).toContain('tiger-print-layout')
    expect(getPrintLayoutClasses()).not.toContain('--tiger-print-ink')
  })

  function stubFramePrint(doc: Document, print: () => void): void {
    const append = doc.body.appendChild.bind(doc.body)
    doc.body.appendChild = (node) => {
      const result = append(node)
      const win = doc.querySelector('iframe')?.contentWindow
      if (win) win.print = print
      return result
    }
  }

  it('waits only for loadable stylesheets when printing from a same-origin iframe', async () => {
    const source = document.body.appendChild(document.createElement('iframe'))
    try {
      const doc = source.contentDocument!
      const root = doc.body.appendChild(doc.createElement('div'))
      // happy-dom leaves alternate stylesheets pending so we can control their events.
      doc.head.innerHTML = `
        <link rel="alternate stylesheet" title="A" href="data:text/css,a{}">
        <link rel="alternate stylesheet" title="B" href="data:text/css,b{}" type="TEXT/CSS; charset=utf-8">
        <link rel="alternate stylesheet" title="C" href="data:text/css,c{}" disabled>
        <link rel="stylesheet">
        <link rel="stylesheet" href="http://[">
        <link rel="alternate stylesheet" title="D" type="text/less" href="data:text/less,d{}">`
      // happy-dom shares constructors across windows. Give only the caller a different one.
      vi.stubGlobal('HTMLLinkElement', class extends HTMLLinkElement {})
      const print = vi.fn()
      stubFramePrint(doc, print)

      printPrintLayoutRoot(root)
      expect(print).not.toHaveBeenCalled()
      const frame = doc.querySelector('iframe')!
      const links = frame.contentDocument!.querySelectorAll('link')
      expect(links[2].hasAttribute('disabled')).toBe(true)
      links[0].dispatchEvent(new Event('load'))
      await nextTurn()
      expect(print).not.toHaveBeenCalled()
      links[1].dispatchEvent(new Event('error'))
      await nextTurn()
      expect(print).toHaveBeenCalledOnce()
      frame.contentWindow!.dispatchEvent(new Event('afterprint'))
      expect(frame.isConnected).toBe(false)
    } finally {
      vi.unstubAllGlobals()
      source.remove()
    }
  })

  it('prints synchronously and cleans up on failure with only a disabled stylesheet', () => {
    const source = document.body.appendChild(document.createElement('iframe'))
    try {
      const doc = source.contentDocument!
      doc.head.innerHTML = '<link rel="stylesheet" href="data:text/css,body{}" disabled>'
      const print = vi.fn(() => {
        throw new Error('Print failed')
      })
      stubFramePrint(doc, print)
      printPrintLayoutRoot(doc.body.appendChild(doc.createElement('div')))
      expect(print).toHaveBeenCalledOnce()
      expect(doc.querySelector('[data-tiger-print-frame]')).toBeNull()
    } finally {
      source.remove()
    }
  })

  it('printPrintLayoutRoot copies consuming styles and root match state into the frame', () => {
    document.documentElement.className = 'dark'
    const consumer = document.createElement('style')
    consumer.textContent = '.proof { font-size: 31px }'
    document.head.appendChild(consumer)
    const root = document.createElement('div')
    root.className = 'tiger-print-layout'
    root.innerHTML = '<p class="proof">Styled</p>'
    document.body.appendChild(root)

    let captured: { styles: (string | null)[]; htmlClass: string; proof: string | null } | null =
      null
    const originalAppend = Node.prototype.appendChild
    Node.prototype.appendChild = function <T extends Node>(this: Node, node: T): T {
      const result = originalAppend.call(this, node)
      if (node instanceof HTMLIFrameElement && node.hasAttribute('data-tiger-print-frame')) {
        const win = node.contentDocument?.defaultView
        if (win) {
          win.print = () => {
            const frame = node.contentDocument
            captured = frame
              ? {
                  styles: Array.from(frame.querySelectorAll('style')).map((s) => s.textContent),
                  htmlClass: frame.documentElement.className,
                  proof: frame.querySelector('.proof')?.textContent ?? null
                }
              : null
            win.dispatchEvent(new win.Event('afterprint'))
          }
        }
      }
      return result as T
    }
    try {
      printPrintLayoutRoot(root)
      expect(captured).not.toBeNull()
      const shot = captured as unknown as {
        styles: (string | null)[]
        htmlClass: string
        proof: string | null
      }
      expect(shot.styles.some((text) => text?.includes('.proof'))).toBe(true)
      expect(shot.htmlClass).toBe('dark')
      expect(shot.proof).toBe('Styled')
      // afterprint (fired by the stub above) removes the frame
      expect(document.body.querySelector('[data-tiger-print-frame]')).toBeNull()
    } finally {
      Node.prototype.appendChild = originalAppend
      document.documentElement.className = ''
      consumer.remove()
      root.remove()
    }
  })
})
