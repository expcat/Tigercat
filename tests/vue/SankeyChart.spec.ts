import { render } from '@testing-library/vue'
import { h, nextTick, reactive } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { describe, expect, it, vi } from 'vitest'
import { SankeyChart } from '@expcat/tigercat-vue/SankeyChart'
import type { SankeyChartProps } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils'

const sankeyLayoutCalls = vi.hoisted(() => ({ count: 0 }))
vi.mock('@expcat/tigercat-core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@expcat/tigercat-core')>()
  return {
    ...actual,
    layoutSankey: (...args: Parameters<typeof actual.layoutSankey>) => {
      sankeyLayoutCalls.count += 1
      return actual.layoutSankey(...args)
    }
  }
})

const props: SankeyChartProps = {
  nodes: [
    { id: 'source', label: '来源' },
    { id: 'left', label: '左支' }
  ],
  links: [{ source: 'source', target: 'left', value: 8 }],
  responsive: false,
  title: '流向'
}

describe('SankeyChart', () => {
  it('names nodes from layout labels in the DOM and SSR', async () => {
    const { container } = render(SankeyChart, { props })
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(h(SankeyChart, props))

    for (const root of [container, ssr]) {
      expect(root.querySelector('[data-sankey-node="source"]')).toHaveAccessibleName('来源')
      expect(root.querySelector('[data-sankey-node="left"]')).toHaveAccessibleName('左支')
    }
    await expectNoA11yViolationsIsolated(container)
  })

  it('passes padding and desc to the canvas in the DOM and SSR', async () => {
    const desc = '来源分流到左支'
    const chartProps = { ...props, padding: 40, desc }
    const { container } = render(SankeyChart, { props: chartProps })
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(h(SankeyChart, chartProps))

    for (const root of [container, ssr]) {
      expect(root.querySelector('svg > g')).toHaveAttribute('transform', 'translate(40, 40)')
      expect(root.querySelector('svg > desc')).toHaveTextContent(desc)
    }
  })

  it('follows the container width when responsive is omitted', () => {
    const { container } = render(SankeyChart, {
      props: { nodes: props.nodes, links: props.links }
    })
    expect(container.firstElementChild).toHaveClass('w-full')
  })

  it('merges className with the attrs class', () => {
    const { container } = render(SankeyChart, {
      props: { ...props, className: 'prop-class' },
      attrs: { class: 'attr-class' }
    })
    const root = container.firstElementChild as HTMLElement
    expect(root).toHaveClass('prop-class')
    expect(root).toHaveClass('attr-class')
  })

  it('keeps Sankey layout across title changes and recomputes on data, size, or direction', async () => {
    document.documentElement.setAttribute('dir', 'ltr')
    try {
      const nodes = reactive(props.nodes.map((n) => ({ ...n })))
      const links = reactive(props.links.map((l) => ({ ...l })))
      const { container, rerender } = render(SankeyChart, { props })
      sankeyLayoutCalls.count = 0
      const pathBefore = container.querySelector('[data-sankey-link]')?.getAttribute('d')

      await rerender({ ...props, title: 'After title' })
      await rerender({ ...props, title: 'After title again' })

      expect(sankeyLayoutCalls.count).toBe(0)
      expect(container.querySelector('svg title')).toHaveTextContent('After title again')
      expect(container.querySelector('[data-sankey-link]')?.getAttribute('d')).toBe(pathBefore)

      sankeyLayoutCalls.count = 0
      await rerender({
        ...props,
        nodes: props.nodes.map((n) => ({ ...n })),
        title: 'After title again'
      })
      expect(sankeyLayoutCalls.count).toBe(1)

      sankeyLayoutCalls.count = 0
      await rerender({ ...props, width: 640, title: 'After title again' })
      expect(sankeyLayoutCalls.count).toBe(1)

      document.documentElement.setAttribute('dir', 'rtl')
      sankeyLayoutCalls.count = 0
      await rerender({ ...props, width: 640, title: 'RTL title' })
      expect(sankeyLayoutCalls.count).toBe(1)
      expect(container.querySelector('[data-sankey-link]')?.getAttribute('d')).not.toBe(pathBefore)

      // In-place reactive field updates inside arrays still recompute for Vue
      await rerender({ ...props, nodes, links })
      sankeyLayoutCalls.count = 0
      nodes[0].label = '来源已改'
      links[0].value = 32
      await vi.waitFor(() =>
        expect(container.querySelector('[data-sankey-node="source"]')).toHaveAccessibleName(
          '来源已改'
        )
      )
      expect(sankeyLayoutCalls.count).toBe(1)
    } finally {
      document.documentElement.removeAttribute('dir')
    }
  })
})
