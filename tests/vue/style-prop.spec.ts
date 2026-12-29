/**
 * @vitest-environment node
 */
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { CopyButton } from '@expcat/tigercat-vue/CopyButton'
import { Dropdown } from '@expcat/tigercat-vue/Dropdown'
import { Select } from '@expcat/tigercat-vue/Select'
import { styleProp } from '../../packages/vue/src/utils/style-prop'

describe('styleProp', () => {
  it.each([
    ['undefined', undefined],
    ['an empty string', ''],
    ['an empty object', {}],
    ['an empty array', []],
    ['an array holding only an empty object', [{}]],
    ['an array holding only empty declarations', ['', { color: undefined }]],
    ['an object whose declarations are all undefined', { color: undefined }]
  ])('omits the style key for %s', (_label, value) => {
    expect(styleProp(value)).toBeUndefined()
  })

  it('keeps a non-empty object or string as the style prop', () => {
    expect(styleProp({ color: 'red' })).toEqual({ style: { color: 'red' } })
    expect(styleProp(' \t\n')).toEqual({ style: ' \t\n' })
    expect(styleProp(' color: red; color: blue; ')).toEqual({ style: ' color: red; color: blue; ' })
    expect(styleProp([{}, { color: 'red' }])).toEqual({ style: [{}, { color: 'red' }] })
    expect(styleProp(['', 'color: red', { color: 'blue' }])).toEqual({
      style: ['', 'color: red', { color: 'blue' }]
    })
  })

  it('renders the Dropdown trigger without a style attribute when no style is given', async () => {
    const html = await renderToString(
      createSSRApp(() => h(Dropdown, { entries: [{ key: 'a', label: 'a' }] }, () => 'Trigger'))
    )
    expect(html).not.toContain('style=')
  })

  it('omits an explicitly empty style string when rendering Select and CopyButton', async () => {
    const html = await renderToString(
      createSSRApp(() =>
        h('div', [
          h(Select, { options: [], style: '' }),
          h(CopyButton, { text: 'Copy me', style: '' })
        ])
      )
    )
    expect(html).not.toContain('style=')
  })

  it('keeps the caller style on the Dropdown trigger', async () => {
    const html = await renderToString(
      createSSRApp(() =>
        h(
          Dropdown,
          { entries: [{ key: 'a', label: 'a' }], style: { color: 'red' } },
          () => 'Trigger'
        )
      )
    )
    expect(html).toContain('style="color:red;"')
    expect(html).not.toContain(' style=""')
  })
})
