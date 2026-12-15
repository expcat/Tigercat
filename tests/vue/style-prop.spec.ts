/**
 * @vitest-environment node
 */
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it } from 'vitest'
import { styleProp } from '../../packages/vue/src/utils/style-prop'
import { Dropdown } from '@expcat/tigercat-vue/Dropdown'

describe('styleProp', () => {
  it.each([
    ['undefined', undefined],
    ['an empty object', {}],
    ['an empty array', []],
    ['an array holding only an empty object', [{}]],
    ['an object whose declarations are all undefined', { color: undefined }]
  ])('omits the style key for %s', (_label, value) => {
    expect(styleProp(value)).toBeUndefined()
  })

  it('keeps a non-empty object or string as the style prop', () => {
    expect(styleProp({ color: 'red' })).toEqual({ style: { color: 'red' } })
    expect(styleProp('color: red')).toEqual({ style: 'color: red' })
    expect(styleProp([{}, { color: 'red' }])).toEqual({ style: [{}, { color: 'red' }] })
  })

  it('renders the Dropdown trigger without a style attribute when no style is given', async () => {
    const html = await renderToString(
      createSSRApp(() => h(Dropdown, { entries: [{ key: 'a', label: 'a' }] }, () => 'Trigger'))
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
