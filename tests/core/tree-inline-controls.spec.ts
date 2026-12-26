/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from 'vitest'
import {
  TREE_INLINE_CONTROL_SELECTOR,
  hasTreeInlineDescendantFocus
} from '../../packages/core/src/internal/tree-inline-controls'

describe('TREE_INLINE_CONTROL_SELECTOR', () => {
  it('matches custom interactive roles and contenteditable and rejects non-controls', () => {
    const host = document.createElement('div')
    host.innerHTML = [
      '<div role="treeitem" data-row></div>',
      '<span data-tiger-tree-check></span>',
      '<div contenteditable="false" data-ce-false></div>',
      ...[
        'button',
        'checkbox',
        'switch',
        'link',
        'menuitem',
        'menuitemcheckbox',
        'menuitemradio',
        'option',
        'tab',
        'slider',
        'spinbutton',
        'textbox',
        'combobox'
      ].map((role) => `<i role="${role}"></i>`),
      '<input><button><select></select><textarea></textarea><summary></summary><a href="#x"></a>',
      '<div contenteditable="true" data-ce></div>'
    ].join('')
    document.body.appendChild(host)
    expect(host.querySelectorAll(TREE_INLINE_CONTROL_SELECTOR)).toHaveLength(20)
    expect(host.querySelector('[data-row]')?.matches(TREE_INLINE_CONTROL_SELECTOR)).toBe(false)
    expect(
      host.querySelector('[data-tiger-tree-check]')?.matches(TREE_INLINE_CONTROL_SELECTOR)
    ).toBe(false)
    expect(host.querySelector('[data-ce-false]')?.matches(TREE_INLINE_CONTROL_SELECTOR)).toBe(false)
    expect(host.querySelector('[data-ce]')?.matches(TREE_INLINE_CONTROL_SELECTOR)).toBe(true)
    host.remove()
  })

  it('detects inline focus ownership without trapping built-in expand or row-root focus', () => {
    const host = document.createElement('div')
    host.setAttribute('data-tiger-tree-root', '')
    host.innerHTML = [
      '<div role="treeitem" data-tiger-treeitem-key="s:r1" id="row1">',
      '<button id="expand" aria-hidden="true"><svg id="icon"></svg></button>',
      '<input id="input"><div id="row2" role="treeitem" data-tiger-treeitem-key="s:r2"></div>',
      '</div>'
    ].join('')
    document.body.appendChild(host)
    try {
      const row1 = host.querySelector('#row1') as HTMLElement
      const row2 = host.querySelector('#row2') as HTMLElement
      expect(hasTreeInlineDescendantFocus(row1)).toBe(false)

      const input = host.querySelector('#input') as HTMLInputElement
      input.focus()
      expect(hasTreeInlineDescendantFocus(row1)).toBe(true)
      expect(hasTreeInlineDescendantFocus(null)).toBe(false)

      row2.focus()
      expect(hasTreeInlineDescendantFocus(row1)).toBe(false)

      const expand = host.querySelector('#expand') as HTMLElement
      expand.focus()
      expect(hasTreeInlineDescendantFocus(row1)).toBe(false)

      input.focus()
      input.remove()
      expect(hasTreeInlineDescendantFocus(row1)).toBe(false)
    } finally {
      host.remove()
    }
  })
})
