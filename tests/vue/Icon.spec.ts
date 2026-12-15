/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render } from '@testing-library/vue'
import { renderToString } from '@vue/server-renderer'
import { Icon } from '@expcat/tigercat-vue/Icon'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import type { IconDefinition } from '@expcat/tigercat-core'
import { createIconRegistry, resetDevWarnCache } from '@expcat/tigercat-core'
import { h } from 'vue'
import { renderWithProps, renderWithSlots, expectNoA11yViolationsIsolated } from '../utils'

describe('Icon (Vue)', () => {
  const SimpleSVG = () =>
    h('svg', { xmlns: 'http://www.w3.org/2000/svg', viewBox: '0 0 24 24' }, [
      h('path', { d: 'M5 12h14', stroke: 'currentColor', 'stroke-width': '2' })
    ])

  it('sets wrapper color via color prop', () => {
    const { container } = renderWithProps(
      Icon,
      { color: '#ff0000' },
      { slots: { default: SimpleSVG } }
    )
    const wrapper = container.querySelector('span')
    const svg = container.querySelector('svg')
    expect(wrapper).toHaveStyle({ color: '#ff0000' })
    expect(svg).toHaveAttribute('stroke', 'currentColor')
  })

  it('applies SVG default attributes to bare SVG', () => {
    const BareSVG = () => h('svg', {}, [h('path', { d: 'M5 12h14' })])
    const { container } = renderWithSlots(Icon, { default: BareSVG })
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('xmlns', 'http://www.w3.org/2000/svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveAttribute('fill', 'none')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg).toHaveAttribute('stroke-width', '1.5')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('focusable', 'false')
    expect(svg).toHaveAttribute('stroke-linecap', 'round')
    expect(svg).toHaveAttribute('stroke-linejoin', 'round')
  })

  it('preserves custom SVG attributes', () => {
    const CustomSVG = () =>
      h('svg', { viewBox: '0 0 20 20', fill: 'currentColor', stroke: 'none' }, [
        h('path', { d: 'M10 10z' })
      ])
    const { container } = renderWithSlots(Icon, { default: CustomSVG })
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 20 20')
    expect(svg).toHaveAttribute('fill', 'currentColor')
    expect(svg).toHaveAttribute('stroke', 'none')
  })

  it('forwards attrs to wrapper', () => {
    const { container } = render(Icon, {
      attrs: { 'data-testid': 'icon' },
      slots: { default: SimpleSVG }
    })
    expect(container.querySelector('[data-testid="icon"]')).toBeInTheDocument()
  })

  it('is aria-hidden by default (decorative)', () => {
    const { container } = renderWithSlots(Icon, { default: SimpleSVG })
    const wrapper = container.querySelector('span')
    expect(wrapper).toHaveAttribute('aria-hidden', 'true')
    expect(wrapper).not.toHaveAttribute('role')
  })

  it('uses role="img" when aria-label is provided', () => {
    const { container } = render(Icon, {
      attrs: { 'aria-label': 'Search' },
      slots: { default: SimpleSVG }
    })
    const wrapper = container.querySelector('span')
    expect(wrapper).toHaveAttribute('role', 'img')
    expect(wrapper).toHaveAttribute('aria-label', 'Search')
    expect(wrapper).not.toHaveAttribute('aria-hidden')
  })

  it('uses role="img" when aria-labelledby is provided', () => {
    const { container } = render(Icon, {
      attrs: { 'aria-labelledby': 'label-id' },
      slots: { default: SimpleSVG }
    })
    const wrapper = container.querySelector('span')
    expect(wrapper).toHaveAttribute('role', 'img')
    expect(wrapper).toHaveAttribute('aria-labelledby', 'label-id')
    expect(wrapper).not.toHaveAttribute('aria-hidden')
  })

  it('respects custom role', () => {
    const { container } = render(Icon, {
      attrs: { role: 'button' },
      slots: { default: SimpleSVG }
    })
    const wrapper = container.querySelector('span')
    expect(wrapper).toHaveAttribute('role', 'button')
    expect(wrapper).not.toHaveAttribute('aria-hidden')
  })

  it('passes through non-SVG children unchanged', () => {
    const TextChild = () => h('span', { class: 'label' }, 'Hello')
    const { container } = renderWithSlots(Icon, { default: TextChild })
    expect(container.querySelector('.label')).toBeInTheDocument()
    expect(container.querySelector('.label')?.textContent).toBe('Hello')
  })

  it('handles missing children gracefully', () => {
    const { container } = render(Icon)
    expect(container.querySelector('svg')).toBeFalsy()
    expect(container.querySelector('span')).toBeInTheDocument()
  })

  it('centers a built-in glyph when the wrapper is sized smaller than the svg', () => {
    const { container } = render(Icon, {
      props: { name: 'settings' },
      attrs: { class: 'w-3.5 h-3.5' }
    })
    const wrapper = container.querySelector('span')!
    const svg = container.querySelector('svg')!
    expect(wrapper.className).toContain('items-center')
    expect(wrapper.className).toContain('justify-center')
    expect(wrapper.className).toContain('w-3.5')
    expect(svg.className).toContain('max-w-full')
    expect(svg.className).toContain('max-h-full')
    expect(svg.className).toContain('min-w-0')
    expect(svg.className).toContain('min-h-0')
  })

  it('renders a built-in icon by name', () => {
    const { container } = renderWithProps(Icon, { name: 'check' })
    const svg = container.querySelector('svg')
    expect(svg).toBeInTheDocument()
    expect(svg).toHaveAttribute('viewBox', '0 0 24 24')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg?.querySelector('path')).toHaveAttribute('d', 'm4.5 12.75 6 6 9-13.5')
  })

  it('renders nothing for an unknown built-in name', () => {
    resetDevWarnCache()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { container } = renderWithProps(Icon, { name: 'not-a-real-icon' as 'check' })
    expect(container.querySelector('svg')).toBeFalsy()
    expect(container.querySelector('span')).toHaveAttribute('aria-hidden', 'true')
    expect(warnSpy).toHaveBeenCalledWith(
      '[Tigercat] Icon name "not-a-real-icon" is not registered.'
    )
    warnSpy.mockRestore()
  })

  it('renders an empty span for inherited icon names', () => {
    resetDevWarnCache()
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    for (const name of ['toString', 'constructor', '__proto__'] as const) {
      const { container } = renderWithProps(Icon, { name: name as 'check' })
      expect(container.querySelector('svg')).toBeFalsy()
      const span = container.querySelector('span')
      expect(span).toHaveAttribute('aria-hidden', 'true')
      expect(span?.textContent).toBe('')
      expect(warnSpy).toHaveBeenCalledWith('[Tigercat] Icon name "' + name + '" is not registered.')
    }
    warnSpy.mockRestore()
  })

  it('prefers custom children over the name prop', () => {
    const { container } = renderWithProps(
      Icon,
      { name: 'check' },
      { slots: { default: SimpleSVG } }
    )
    const path = container.querySelector('svg path')
    expect(path).toHaveAttribute('d', 'M5 12h14')
  })

  const logo: IconDefinition = { viewBox: '0 0 32 32', paths: ['M16 2 2 30h28Z'], mode: 'fill' }

  it('renders a custom definition via the icon prop, preferring it over name', () => {
    const { container } = renderWithProps(Icon, { icon: logo, name: 'check' })
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('viewBox', '0 0 32 32')
    expect(svg).toHaveAttribute('fill', 'currentColor')
    expect(svg).toHaveAttribute('stroke', 'none')
    expect(svg).not.toHaveAttribute('stroke-width')
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('focusable', 'false')
    expect(svg?.querySelector('path')).toHaveAttribute('d', 'M16 2 2 30h28Z')
  })

  it('treats a definition without mode as a stroke icon', () => {
    const outline = { viewBox: '0 0 24 24', paths: ['M5 12h14'] } as IconDefinition
    const { container } = renderWithProps(Icon, { icon: outline })
    const svg = container.querySelector('svg')
    expect(svg).toHaveAttribute('fill', 'none')
    expect(svg).toHaveAttribute('stroke', 'currentColor')
    expect(svg).toHaveAttribute('stroke-width', '1.5')
  })

  it('keeps style.color when color is omitted', () => {
    const { container } = render(Icon, {
      props: { name: 'check' },
      attrs: { style: { color: 'red' } }
    })
    expect(container.querySelector('span')).toHaveStyle({ color: 'red' })
  })

  it.each([
    { color: undefined, expectedColor: 'red' },
    { color: 'blue', expectedColor: 'blue' }
  ])('preserves string styles during SSR with color=$color', async ({ color, expectedColor }) => {
    const html = await renderToString(
      h(Icon, { name: 'search', style: 'color:red;width:31px;height:31px', color })
    )
    expect(html).toContain(`<span style="color:${expectedColor};width:31px;height:31px;" class=`)
  })

  it('omits the style attribute during SSR without color or style declarations', async () => {
    const html = await renderToString(h(Icon, { name: 'search' }))
    expect(html).toContain('<span')
    expect(html).not.toContain('style=')

    const emptyStyle = await renderToString(
      h(Icon, { name: 'search', style: {}, 'data-icon-test': 'kept' })
    )
    expect(emptyStyle).toContain('data-icon-test="kept"')
    expect(emptyStyle).not.toContain('style=')

    const colored = await renderToString(h(Icon, { name: 'search', color: 'blue' }))
    expect(colored).toContain('style="color:blue;"')
  })

  it('prefers custom children over the icon prop', () => {
    const { container } = renderWithProps(Icon, { icon: logo }, { slots: { default: SimpleSVG } })
    expect(container.querySelector('svg path')).toHaveAttribute('d', 'M5 12h14')
  })

  describe('Accessibility', () => {
    it('should have no accessibility violations', async () => {
      const { container } = renderWithSlots(Icon, { default: SimpleSVG })
      await expectNoA11yViolationsIsolated(container)
    })
  })
  it('sets role="img" when both aria-label and aria-labelledby are provided', () => {
    const { container } = render(Icon, {
      attrs: { 'aria-label': 'Search', 'aria-labelledby': 'label-id' },
      slots: { default: SimpleSVG }
    })
    const wrapper = container.querySelector('span')
    expect(wrapper).toHaveAttribute('role', 'img')
    expect(wrapper).toHaveAttribute('aria-label', 'Search')
    expect(wrapper).toHaveAttribute('aria-labelledby', 'label-id')
    expect(wrapper).not.toHaveAttribute('aria-hidden')
  })

  describe('iconRegistry from ConfigProvider', () => {
    const reviewIcon: IconDefinition = {
      viewBox: '0 0 24 24',
      paths: ['M2 2h20v20H2z'],
      mode: 'fill'
    }

    it('follows registry swaps and keeps app registries alive after unmount', async () => {
      const first = createIconRegistry()
      const second = createIconRegistry()
      first.register('review-only', reviewIcon)
      second.register('review-only', { ...reviewIcon, paths: ['M4 4h16v16H4z'] })
      const { container, rerender, unmount } = render(ConfigProvider, {
        props: { iconRegistry: first },
        slots: { default: () => h(Icon, { name: 'review-only' }) }
      })
      expect(container.querySelector('svg path')).toHaveAttribute('d', 'M2 2h20v20H2z')

      await rerender({ iconRegistry: second })
      expect(container.querySelector('svg path')).toHaveAttribute('d', 'M4 4h16v16H4z')

      unmount()
      expect(first.get('review-only')).toEqual(reviewIcon)
      expect(second.get('review-only')?.paths).toEqual(['M4 4h16v16H4z'])
    })
  })
})
