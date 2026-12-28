import React from 'react'
import { fireEvent, render } from '@testing-library/react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import { SankeyChart } from '@expcat/tigercat-react/SankeyChart'
import type { SankeyChartProps } from '@expcat/tigercat-core'
import { expectNoA11yViolationsIsolated } from '../utils/react'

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
    const chart = <SankeyChart {...props} />
    const { container } = render(chart)
    const ssr = document.createElement('div')
    ssr.innerHTML = renderToStaticMarkup(chart)

    for (const root of [container, ssr]) {
      expect(root.querySelector('[data-sankey-node="source"]')).toHaveAccessibleName('来源')
      expect(root.querySelector('[data-sankey-node="left"]')).toHaveAccessibleName('左支')
    }
    await expectNoA11yViolationsIsolated(container)
  })

  it('passes padding and desc to the canvas in the DOM and SSR', () => {
    const desc = '来源分流到左支'
    const chart = <SankeyChart {...props} padding={40} desc={desc} />
    const { container } = render(chart)
    const ssr = document.createElement('div')
    ssr.innerHTML = renderToStaticMarkup(chart)

    for (const root of [container, ssr]) {
      expect(root.querySelector('svg > g')).toHaveAttribute('transform', 'translate(40, 40)')
      expect(root.querySelector('svg > desc')).toHaveTextContent(desc)
    }
  })

  it('follows the container width when responsive is omitted', () => {
    const { container } = render(<SankeyChart nodes={props.nodes} links={props.links} />)
    expect(container.firstElementChild).toHaveClass('w-full')
  })

  it('forwards native attributes and events to the root', () => {
    const onClick = vi.fn()
    const { container } = render(
      <SankeyChart
        {...props}
        id="flow"
        data-source="sales"
        style={{ opacity: 0.8 }}
        onClick={onClick}
      />
    )
    const root = container.firstElementChild!
    expect(root).toHaveAttribute('id', 'flow')
    expect(root).toHaveAttribute('data-source', 'sales')
    expect(root).toHaveStyle({ opacity: '0.8' })
    fireEvent.click(root)
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('keeps Sankey layout across title changes and recomputes on data, size, or direction', () => {
    document.documentElement.setAttribute('dir', 'ltr')
    try {
      const { container, rerender } = render(<SankeyChart {...props} />)
      sankeyLayoutCalls.count = 0
      const pathBefore = container.querySelector('[data-sankey-link]')?.getAttribute('d')
      const nodesBefore = container.querySelectorAll('[data-sankey-node]').length

      rerender(<SankeyChart {...props} title="After title" />)
      rerender(<SankeyChart {...props} title="After title again" />)

      expect(sankeyLayoutCalls.count).toBe(0)
      expect(container.querySelector('svg title')).toHaveTextContent('After title again')
      expect(container.querySelector('[data-sankey-link]')?.getAttribute('d')).toBe(pathBefore)
      expect(container.querySelectorAll('[data-sankey-node]')).toHaveLength(nodesBefore)

      sankeyLayoutCalls.count = 0
      rerender(
        <SankeyChart
          {...props}
          title="After title again"
          nodes={props.nodes.map((n) => ({ ...n }))}
        />
      )
      expect(sankeyLayoutCalls.count).toBe(1)

      sankeyLayoutCalls.count = 0
      rerender(<SankeyChart {...props} title="After title again" width={640} />)
      expect(sankeyLayoutCalls.count).toBe(1)

      document.documentElement.setAttribute('dir', 'rtl')
      sankeyLayoutCalls.count = 0
      rerender(<SankeyChart {...props} title="After title again" width={640} />)
      expect(sankeyLayoutCalls.count).toBe(1)
      expect(container.querySelector('[data-sankey-link]')?.getAttribute('d')).not.toBe(pathBefore)
    } finally {
      document.documentElement.removeAttribute('dir')
    }
  })
})
