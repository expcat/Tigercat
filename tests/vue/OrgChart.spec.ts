/**
 * @vitest-environment happy-dom
 */

import { fireEvent, render } from '@testing-library/vue'
import { describe, expect, it } from 'vitest'
import { h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { OrgChart } from '@expcat/tigercat-vue/OrgChart'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { getOrgChartNodeMarkerGeometry, type OrgChartNode } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils'
import OrgChartAvatarDemo from '../../examples/example/vue3/src/examples/org-chart/02/App.vue'

const data: OrgChartNode = {
  id: 'ceo',
  label: 'Ada',
  title: 'CEO',
  subtitle: 'Platform',
  children: [
    { id: 'eng', label: 'Lin', title: 'Engineering' },
    { id: 'ops', label: 'Mira', title: 'Operations' }
  ]
}

describe('OrgChart', () => {
  it('renders allowed avatar URLs in the demo DOM and SSR', async () => {
    const { container } = render(OrgChartAvatarDemo)
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(h(OrgChartAvatarDemo))

    for (const root of [container, ssr]) {
      const images = root.querySelectorAll('[data-org-chart-nodes] image')
      expect(images).toHaveLength(5)
      for (const image of images) {
        expect(image.getAttribute('href')).toMatch(/^(https:\/\/|\/(?!\/))/)
      }
    }
  })

  it('renders svg nodes and links', () => {
    const { container } = render(OrgChart, { props: { data } })

    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(container.querySelectorAll('[data-org-chart-nodes="true"] > g')).toHaveLength(3)
    expect(container.querySelectorAll('[data-org-chart-links="true"] path')).toHaveLength(2)
  })

  it('renders title, subtitle, svg title and desc', () => {
    const { container, getByText } = render(OrgChart, {
      props: { data, title: 'Org', desc: 'Company structure' }
    })

    expect(container.querySelector('title')?.textContent).toBe('Org')
    expect(container.querySelector('desc')?.textContent).toBe('Company structure')
    expect(getByText('Ada')).toBeInTheDocument()
    expect(getByText('Platform')).toBeInTheDocument()
  })

  it('selects nodes when selectable', async () => {
    const { getByRole, emitted } = render(OrgChart, { props: { data, selectable: true } })

    await fireEvent.click(getByRole('button', { name: 'Ada, CEO, Platform' }))

    expect(emitted()['update:selectedId']).toEqual([['ceo']])
    expect(emitted()['node-click']).toEqual([[data]])
  })

  it('emits hover events when hoverable', async () => {
    const { getByRole, emitted } = render(OrgChart, { props: { data, hoverable: true } })

    await fireEvent.mouseEnter(getByRole('button', { name: 'Lin, Engineering' }))
    await fireEvent.mouseLeave(getByRole('button', { name: 'Lin, Engineering' }))

    expect(emitted()['node-hover']).toEqual([[data.children?.[0]], [null]])
  })

  it('supports keyboard selection', async () => {
    const { getByRole, emitted } = render(OrgChart, { props: { data, selectable: true } })

    await fireEvent.keyDown(getByRole('button', { name: 'Mira, Operations' }), { key: 'Enter' })

    expect(emitted()['update:selectedId']).toEqual([['ops']])
  })

  it('moves focus to the geometric neighbor with a roving tabindex', async () => {
    const { getByRole } = render(OrgChart, { props: { data, selectable: true } })
    const root = getByRole('button', { name: 'Ada, CEO, Platform' })
    const child = getByRole('button', { name: 'Lin, Engineering' })
    const sibling = getByRole('button', { name: 'Mira, Operations' })

    root.focus()
    await fireEvent.keyDown(root, { key: 'ArrowDown' })

    expect(document.activeElement).toBe(child)
    expect(root).toHaveAttribute('tabindex', '-1')
    expect(child).toHaveAttribute('tabindex', '0')
    expect(sibling).toHaveAttribute('tabindex', '-1')
  })

  it('moves focus past a disabled first child when moving down', async () => {
    const disabledData: OrgChartNode = {
      ...data,
      children: data.children?.map((node, index) => ({ ...node, disabled: index === 0 }))
    }
    const { getByRole } = render(OrgChart, { props: { data: disabledData, selectable: true } })
    const root = getByRole('button', { name: 'Ada, CEO, Platform' })
    const disabledChild = getByRole('group', { name: 'Lin, Engineering' })
    const availableChild = getByRole('button', { name: 'Mira, Operations' })

    root.focus()
    await fireEvent.keyDown(root, { key: 'ArrowDown' })

    expect(document.activeElement).toBe(availableChild)
    expect(root).toHaveAttribute('tabindex', '-1')
    expect(disabledChild).not.toHaveAttribute('tabindex')
    expect(availableChild).toHaveAttribute('tabindex', '0')
  })

  it('resolves the tab stop once per render when leading nodes are disabled', async () => {
    const totalNodes = 1000
    let disabledReads = 0
    const makeNode = (
      id: string,
      label: string,
      isDisabled: boolean,
      children?: OrgChartNode[]
    ): OrgChartNode => {
      const node: OrgChartNode = { id, label, children }
      Object.defineProperty(node, 'disabled', {
        enumerable: true,
        get: () => {
          disabledReads++
          return isDisabled
        }
      })
      return node
    }
    const buildData = (firstAvailableOffset: number) =>
      makeNode(
        'root',
        'Root',
        firstAvailableOffset > 0,
        Array.from({ length: totalNodes - 1 }, (_, index) =>
          makeNode('m' + index, 'Member ' + index, index < firstAvailableOffset - 1)
        )
      )

    const initialData = buildData(500)
    disabledReads = 0
    const ssr = await renderToString(h(OrgChart, { data: initialData, selectable: true }))
    expect(ssr.match(/tabindex="0"/g)).toHaveLength(1)
    expect(disabledReads).toBeLessThan(totalNodes * 5)

    const { container, getByRole, rerender } = render(OrgChart, {
      props: { data: initialData, selectable: true }
    })
    const tabStops = () => container.querySelectorAll('[tabindex="0"]')
    expect(tabStops()).toHaveLength(1)
    expect(tabStops()[0]).toHaveAttribute('aria-label', 'Member 499')
    expect(disabledReads).toBeLessThan(totalNodes * 5)

    disabledReads = 0
    await fireEvent.focus(getByRole('button', { name: 'Member 499' }))
    expect(tabStops()[0]).toHaveAttribute('aria-label', 'Member 499')
    expect(disabledReads).toBeLessThan(totalNodes * 5)

    disabledReads = 0
    await rerender({ data: buildData(600), selectable: true })
    expect(tabStops()).toHaveLength(1)
    expect(tabStops()[0]).toHaveAttribute('aria-label', 'Member 599')
    expect(disabledReads).toBeLessThan(totalNodes * 5)
  })

  it('lays horizontal nodes from right to left when ConfigProvider is rtl', () => {
    const nodeX = (container: HTMLElement, name: string) => {
      const node = [...container.querySelectorAll('[data-org-chart-nodes="true"] > g')].find(
        (item) => item.getAttribute('aria-label') === name
      )
      const match = /translate\(\s*(-?\d+(?:\.\d+)?)/.exec(node?.getAttribute('transform') ?? '')
      return Number(match?.[1])
    }
    const ltr = render(OrgChart, { props: { data, orientation: 'horizontal' } })
    const rtl = render({
      render: () =>
        h(ConfigProvider, { dir: 'rtl' }, () => h(OrgChart, { data, orientation: 'horizontal' }))
    })

    expect(nodeX(ltr.container as HTMLElement, 'Ada, CEO, Platform')).toBeLessThan(
      nodeX(ltr.container as HTMLElement, 'Lin, Engineering')
    )
    expect(nodeX(rtl.container as HTMLElement, 'Ada, CEO, Platform')).toBeGreaterThan(
      nodeX(rtl.container as HTMLElement, 'Lin, Engineering')
    )
    expect(nodeX(rtl.container as HTMLElement, 'Ada, CEO, Platform')).toBeGreaterThan(
      nodeX(rtl.container as HTMLElement, 'Mira, Operations')
    )
  })

  it.each([
    { orientation: 'vertical' as const, nodeWidth: 160, nodeHeight: 72 },
    { orientation: 'horizontal' as const, nodeWidth: 180, nodeHeight: 48 }
  ])(
    'keeps every left accent inside the $orientation card',
    ({ orientation, nodeWidth, nodeHeight }) => {
      const { container } = render(OrgChart, {
        props: { data, orientation, nodeWidth, nodeHeight }
      })
      const nodes = [...container.querySelectorAll('[data-org-chart-nodes="true"] > g')]
      expect(nodes.length).toBeGreaterThan(1)
      const markerBoxes = nodes.map((node) => {
        const card = node.querySelector('[data-org-node-part="card"]')
        const marker = node.querySelector('[data-org-node-part="marker"]')
        const stroke = node.querySelector('[data-org-node-part="stroke"]')
        const geometry = getOrgChartNodeMarkerGeometry(nodeWidth, nodeHeight)
        expect(card).toHaveAttribute('width', String(nodeWidth))
        expect(card).toHaveAttribute('height', String(nodeHeight))
        expect(card).toHaveAttribute('rx', String(geometry.radius))
        expect(marker).toHaveAttribute('x', String(geometry.marker.x))
        expect(marker).toHaveAttribute('y', String(geometry.marker.y))
        expect(marker).toHaveAttribute('width', String(geometry.marker.width))
        expect(marker).toHaveAttribute('height', String(geometry.marker.height))
        expect(marker).not.toHaveAttribute('rx')
        expect(marker).toHaveAttribute('stroke', 'none')
        const clipRef = marker?.getAttribute('clip-path') ?? ''
        expect(clipRef).toMatch(/^url\(#tiger-org-node-.+\)$/)
        const svg = node.closest('svg')
        const clip = svg?.querySelector(`[id="${clipRef.slice(5, -1)}"] rect`)
        expect(clip).toHaveAttribute('rx', String(geometry.clip.rx))
        expect(clip).toHaveAttribute('x', String(geometry.clip.x))
        expect(clip).toHaveAttribute('width', String(geometry.clip.width))
        expect(clip).toHaveAttribute('height', String(geometry.clip.height))
        expect(stroke).toHaveAttribute('fill', 'none')
        expect(stroke).toHaveAttribute('stroke-width', String(geometry.strokeWidth))
        expect(
          [...node.querySelectorAll('[data-org-node-part]')].map((el) =>
            el.getAttribute('data-org-node-part')
          )
        ).toEqual(['card', 'marker', 'stroke'])
        return ['x', 'y', 'width', 'height'].map((attr) => marker?.getAttribute(attr)).join(',')
      })
      expect(new Set(markerBoxes).size).toBe(1)
    }
  )

  it('paints a thicker border on the selected node only', () => {
    const { container } = render(OrgChart, {
      props: { data, selectable: true, selectedId: 'eng' }
    })
    const strokes = [...container.querySelectorAll('[data-org-node-part="stroke"]')]
    const selected = strokes.filter((node) => node.getAttribute('stroke-width') === '2')
    expect(selected).toHaveLength(1)
    expect(selected[0]?.getAttribute('style')).toContain('stroke')
    expect(strokes.filter((node) => node.getAttribute('stroke-width') === '1')).toHaveLength(2)
  })

  it('supports horizontal direction', () => {
    const { container } = render(OrgChart, { props: { data, orientation: 'horizontal' } })

    expect(container.querySelector('[data-series-type="org-chart"]')).toBeInTheDocument()
    const nodeRect = container.querySelector('[data-org-chart-nodes="true"] > g > rect')
    expect(nodeRect).toHaveAttribute('width', '160')
    expect(nodeRect).toHaveAttribute('height', '72')
  })
  it('hides subtitles when disabled', () => {
    const { queryByText } = render(OrgChart, { props: { data, showSubtitles: false } })

    expect(queryByText('Platform')).not.toBeInTheDocument()
  })

  it('has no accessibility violations', async () => {
    const { container } = render(OrgChart, { props: { data, title: 'Org chart' } })
    await expectNoA11yViolationsIsolated(container)
  })

  it('keeps every text baseline inside a 48px node', () => {
    const { container } = render(OrgChart, {
      props: {
        data: { id: 'ceo', label: 'Ada', title: 'CEO', subtitle: 'Platform' },
        nodeHeight: 48
      }
    })
    const texts = [...container.querySelectorAll('[data-org-chart-nodes="true"] text')]
    expect(texts.length).toBeGreaterThan(0)
    for (const text of texts) {
      expect(Number(text.getAttribute('y'))).toBeLessThan(48)
    }
  })

  describe('Edge Cases and Boundary', () => {
    it('prevents disabled nodes from becoming selectable', async () => {
      const disabledData: OrgChartNode = { ...data, disabled: true }
      const { getByRole, emitted } = render(OrgChart, {
        props: { data: disabledData, selectable: true }
      })

      await fireEvent.click(getByRole('group', { name: 'Ada, CEO, Platform' }))

      expect(emitted()['update:selectedId']).toBeUndefined()
      expect(emitted()['node-click']).toBeUndefined()
    })

    it('applies custom aria label to the chart image', () => {
      const { getByRole } = render(OrgChart, { props: { data, ariaLabel: 'Leadership chart' } })

      expect(getByRole('group', { name: 'Leadership chart' })).toBeInTheDocument()
    })
  })
})
