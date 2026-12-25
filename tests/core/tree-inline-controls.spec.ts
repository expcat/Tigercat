/**
 * @vitest-environment happy-dom
 */

import { describe, expect, it } from 'vitest'
import { TREE_INLINE_CONTROL_SELECTOR } from '../../packages/core/src/internal/tree-inline-controls'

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
})
