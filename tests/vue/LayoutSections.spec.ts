/**
 * @vitest-environment happy-dom
 */

import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/vue'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, Fragment, h, nextTick, ref } from 'vue'
import { expectNoA11yViolationsIsolated } from '../utils/a11y-helpers'
import { Content } from '@expcat/tigercat-vue/Content'
import { Footer } from '@expcat/tigercat-vue/Footer'
import { Header } from '@expcat/tigercat-vue/Header'
import { Layout } from '@expcat/tigercat-vue/Layout'
import { Sidebar } from '@expcat/tigercat-vue/Sidebar'
import { Menu } from '@expcat/tigercat-vue/Menu'
import { Button } from '@expcat/tigercat-vue/Button'
import { ConfigProvider } from '@expcat/tigercat-vue/ConfigProvider'
import { zhCN } from '@expcat/tigercat-core/locales/zh-CN'
import { menuCollapsedClasses } from '../../packages/core/src/utils/menu-utils'

describe('Layout Sections', () => {
  it('Layout merges props.className with attrs.class and forwards attrs', () => {
    const { container } = render(Layout, {
      props: { className: 'from-props' },
      attrs: { id: 'layout-id', class: 'from-attrs', 'data-testid': 'layout' },
      slots: { default: () => 'Layout content' }
    })

    const layout = container.querySelector('#layout-id')
    expect(layout).toBeTruthy()
    expect(layout?.className).toContain('tiger-layout')
    expect(layout?.className).toContain('from-props')
    expect(layout?.className).toContain('from-attrs')
    expect(screen.getByTestId('layout')).toBeInTheDocument()
  })

  it('places Sidebar beside Content instead of stacking them', () => {
    const { container } = render({
      setup() {
        return () =>
          h(Layout, { 'data-testid': 'shell' }, () => [
            h(Sidebar, null, () => 'Side'),
            h(Content, { as: 'div' }, () => 'Main')
          ])
      }
    })
    const shell = screen.getByTestId('shell')
    expect(shell.className).toContain('tiger-flex-row')
    expect(container.querySelector('aside')).toBeTruthy()
    expect(container.querySelector('.tiger-content')).toBeTruthy()
  })

  it('does not stack a second viewport height on a nested Layout', () => {
    render({
      setup() {
        return () =>
          h(Layout, { fullHeight: true, 'data-testid': 'outer' }, () => [
            h(Header, null, () => 'Top'),
            h(Layout, { 'data-testid': 'inner' }, () => [
              h(Sidebar, null, () => 'Side'),
              h(Content, { as: 'div' }, () => 'Main')
            ])
          ])
      }
    })
    const outer = screen.getByTestId('outer')
    const inner = screen.getByTestId('inner')
    expect(outer.className).toContain('tiger-layout-full')
    expect(inner.className).toContain('tiger-layout-nested')
    expect(inner.className).not.toContain('tiger-layout-full')
    expect(inner.className).toContain('tiger-flex-row')
  })

  it('lets caller style.height win when Header height is omitted', () => {
    const { container } = render(Header, {
      props: { style: { height: '80px' } },
      attrs: { 'aria-label': 'Site header' },
      slots: { default: () => 'Header' }
    })
    const header = container.querySelector('header') as HTMLElement
    expect(header.style.height).toBe('80px')
  })

  it('lets the height prop win over style.height', () => {
    const { container } = render(Header, {
      props: { height: '80px', style: { height: '40px', paddingLeft: '12px' } },
      slots: { default: () => 'Header' }
    })
    const header = container.querySelector('header') as HTMLElement
    expect(header.style.height).toBe('80px')
    expect(header.style.paddingLeft).toBe('12px')
  })

  it('uses an opaque default Header and a translucent overlay', () => {
    const { container } = render(Header, { slots: { default: () => 'Header' } })
    const header = container.querySelector('header') as HTMLElement
    expect(header.className).toContain('tiger-header-default')
    const glass = render(Header, {
      props: { variant: 'translucent' },
      slots: { default: () => 'Header' }
    })
    const glassHeader = glass.container.querySelector('header') as HTMLElement
    expect(glassHeader.className).toContain('tiger-header-translucent')
    expect(glassHeader.className).not.toContain('tiger-header-sticky')
  })

  it('Sidebar collapsed 0-width is inert and out of tab order', async () => {
    const { container, rerender } = render(Sidebar, {
      props: { width: '300px' },
      slots: { default: () => h(Button, null, () => 'Nav') }
    })
    const aside = container.querySelector('aside') as HTMLElement
    expect(aside.style.width).toBe('300px')

    await rerender({ width: '300px', collapsed: true, collapsedWidth: '80px' })
    expect(aside.style.width).toBe('80px')
    expect(aside.hasAttribute('inert')).toBe(false)

    await rerender({ width: '300px', collapsed: true, collapsedWidth: '0px' })
    expect(aside.style.width).toBe('0px')
    expect(aside.getAttribute('aria-hidden')).toBe('true')
    expect(aside.hasAttribute('inert')).toBe(true)
  })

  it('keeps an expanded Sidebar tabindex and forces -1 when fully hidden', async () => {
    const open = document.createElement('div')
    open.innerHTML = await renderToString(
      createSSRApp({
        render: () => h(Sidebar, { tabindex: '0', id: 'focusable' }, () => 'Side')
      })
    )
    const openAside = open.querySelector('aside')
    expect(openAside).toHaveAttribute('id', 'focusable')
    expect(openAside).toHaveAttribute('tabindex', '0')

    const hidden = document.createElement('div')
    hidden.innerHTML = await renderToString(
      createSSRApp({
        render: () =>
          h(Sidebar, { tabindex: '0', collapsed: true, collapsedWidth: '0px' }, () => 'Side')
      })
    )
    expect(hidden.querySelector('aside')).toHaveAttribute('tabindex', '-1')
  })

  it('follows Sidebar collapsed for a nested Menu that omitted collapsed', async () => {
    const view = render({
      setup() {
        return () =>
          h(Sidebar, { collapsed: false }, () => h(Menu, { items: [{ key: 'a', label: 'A' }] }))
      }
    })
    expect(view.container.querySelector('[data-tiger-menu]')?.className).not.toContain(
      menuCollapsedClasses
    )
    view.unmount()

    const collapsed = render({
      setup() {
        return () =>
          h(Sidebar, { collapsed: true }, () => h(Menu, { items: [{ key: 'a', label: 'A' }] }))
      }
    })
    expect(collapsed.container.querySelector('[data-tiger-menu]')?.className).toContain(
      menuCollapsedClasses
    )
  })

  it('lets a collapsible Sidebar toggle itself without collapsed and only emit with it', async () => {
    const onUpdateCollapsed = vi.fn()
    const uncontrolled = render(Sidebar, {
      props: { width: '240px', collapsible: true, 'onUpdate:collapsed': onUpdateCollapsed },
      slots: { default: () => h(Menu, { items: [{ key: 'a', label: 'A' }] }) }
    })
    const aside = uncontrolled.container.querySelector('aside') as HTMLElement
    const trigger = uncontrolled.container.querySelector(
      '[data-tiger-sidebar-trigger]'
    ) as HTMLElement
    const menu = uncontrolled.container.querySelector('[data-tiger-menu]')
    expect(aside.style.width).toBe('240px')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')

    await fireEvent.click(trigger)
    expect(onUpdateCollapsed).toHaveBeenLastCalledWith(true)
    expect(aside.style.width).toBe('64px')
    expect(trigger).toHaveAttribute('aria-expanded', 'false')
    expect(menu?.className).toContain(menuCollapsedClasses)

    await fireEvent.click(trigger)
    expect(onUpdateCollapsed).toHaveBeenLastCalledWith(false)
    expect(aside.style.width).toBe('240px')
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
    expect(menu?.className).not.toContain(menuCollapsedClasses)
    uncontrolled.unmount()

    const controlled = render(Sidebar, {
      props: {
        width: '240px',
        collapsed: false,
        collapsible: true,
        'onUpdate:collapsed': onUpdateCollapsed
      },
      slots: { default: () => 'Nav' }
    })
    const controlledTrigger = controlled.container.querySelector(
      '[data-tiger-sidebar-trigger]'
    ) as HTMLElement
    await fireEvent.click(controlledTrigger)
    expect(onUpdateCollapsed).toHaveBeenLastCalledWith(true)
    expect(controlled.container.querySelector('aside')).toHaveStyle({ width: '240px' })
    expect(controlledTrigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('keeps the last controlled collapsed value once collapsed is dropped', async () => {
    const onUpdateCollapsed = vi.fn()
    const collapsed = ref<boolean | undefined>(true)
    const { container } = render({
      setup() {
        return () =>
          h(
            Sidebar,
            {
              width: '240px',
              collapsible: true,
              collapsedWidth: '0px',
              ...(collapsed.value === undefined ? {} : { collapsed: collapsed.value }),
              'onUpdate:collapsed': onUpdateCollapsed
            },
            () => 'Nav'
          )
      }
    })
    const aside = container.querySelector('aside') as HTMLElement
    const trigger = container.querySelector('[data-tiger-sidebar-trigger]') as HTMLElement
    expect(aside.style.width).toBe('0px')
    expect(aside.hasAttribute('inert')).toBe(true)

    collapsed.value = undefined
    await nextTick()
    expect(aside.style.width).toBe('0px')
    expect(aside.getAttribute('aria-hidden')).toBe('true')
    expect(aside.hasAttribute('inert')).toBe(true)

    await fireEvent.click(trigger)
    expect(onUpdateCollapsed).toHaveBeenLastCalledWith(false)
    expect(aside.style.width).toBe('240px')
    expect(aside.hasAttribute('inert')).toBe(false)
    expect(trigger).toHaveAttribute('aria-expanded', 'true')
  })

  it('uses the official locale object for the Sidebar landmark name', () => {
    const { container } = render({
      setup() {
        return () => h(ConfigProvider, { locale: zhCN }, () => h(Sidebar, null, () => 'Side'))
      }
    })
    expect(container.querySelector('aside')).toHaveAttribute(
      'aria-label',
      zhCN.common?.sidebarAriaLabel
    )
  })

  it('keeps the default layout names when the custom common text is blank', () => {
    const { container } = render({
      setup() {
        return () =>
          h(
            ConfigProvider,
            { locale: { common: { sidebarAriaLabel: '   ', skipToContent: '   ' } } },
            () =>
              h(Layout, null, () => [
                h(Sidebar, null, () => 'Side'),
                h(Content, null, () => 'Body')
              ])
          )
      }
    })
    const skip = container.querySelector('a.tiger-skip-link') as HTMLAnchorElement
    expect(skip.textContent).toBe('Skip to main content')
    expect(container.querySelector('aside')).toHaveAttribute('aria-label', 'Sidebar')
  })

  it('Content defaults to main and as=div is not a main', () => {
    const { container } = render(Content, {
      props: { className: 'custom-content' },
      slots: { default: () => 'Main' }
    })
    const main = container.querySelector('main')
    expect(main).toBeTruthy()
    expect(main?.className).toContain('tiger-content')
    expect(main?.className).toContain('custom-content')

    const nested = render(Content, {
      props: { as: 'div' },
      slots: { default: () => 'Nested' }
    })
    expect(nested.container.querySelector('main')).toBeNull()
    expect(nested.container.querySelector('div.tiger-content')).toBeTruthy()
  })

  it('supports configurable Content padding', () => {
    const noPadding = render(Content, {
      props: { padding: false },
      slots: { default: () => 'Main' }
    })
    expect(noPadding.container.querySelector('main')).not.toHaveClass('p-6')
    noPadding.unmount()

    const customPadding = render(Content, {
      props: { padding: 'p-4' },
      slots: { default: () => 'Main' }
    })
    expect(customPadding.container.querySelector('main')).toHaveClass('p-4')
    expect(customPadding.container.querySelector('main')).not.toHaveClass('p-6')
  })

  it('does not write Footer height until a height prop is passed', async () => {
    const { container, rerender } = render(Footer, {
      slots: { default: () => 'Footer' }
    })
    const footer = container.querySelector('footer') as HTMLElement
    expect(footer.style.height).toBe('')

    await rerender({ style: { height: '48px' } })
    expect(footer.style.height).toBe('48px')

    await rerender({ height: '32px', style: { height: '48px' } })
    expect(footer.style.height).toBe('32px')
  })

  it('skips to the page main and keeps sticky independent of variant', () => {
    const { container } = render({
      setup() {
        return () =>
          h(Layout, null, () => [
            h(Header, { variant: 'blur', sticky: true }, () => 'Top'),
            h(Content, null, () => 'Body')
          ])
      }
    })
    const skip = container.querySelector('a.tiger-skip-link') as HTMLAnchorElement
    const main = container.querySelector('main')
    expect(skip.getAttribute('href')).toBe('#tiger-main')
    expect(skip.textContent).toContain('Skip to main content')
    expect(main?.id).toBe('tiger-main')
    const header = container.querySelector('header')
    expect(header?.className).toContain('tiger-header-blur')
    expect(header?.className).toContain('tiger-header-sticky')
  })

  it.each([
    [' custom-main ', 'custom-main'],
    ['   ', 'tiger-main']
  ])('normalizes Content id %j for skip links in SSR and DOM', async (id, expectedId) => {
    const content = {
      render: () => h(Layout, null, () => h(Content, { id }, () => 'Body'))
    }
    const ssr = document.createElement('div')
    ssr.innerHTML = await renderToString(createSSRApp(content))
    const { container } = render(content)

    for (const root of [ssr, container]) {
      expect(root.querySelector('a.tiger-skip-link')).toHaveAttribute('href', `#${expectedId}`)
      expect.soft(root.querySelector('main')).toHaveAttribute('id', expectedId)
    }
  })

  it('keeps text children inside fragments and still emits the skip link', () => {
    const { container } = render({
      setup() {
        return () =>
          h(Layout, null, () => [h(Fragment, null, ['plain ', 7, h(Content, null, () => 'Body')])])
      }
    })
    const skip = container.querySelector('a.tiger-skip-link') as HTMLAnchorElement
    expect(skip.getAttribute('href')).toBe('#tiger-main')
    expect(container.textContent).toContain('plain 7Body')
  })

  it('finds main through native wrappers without changing nested Layout semantics', () => {
    const wrapped = render({
      setup() {
        return () =>
          h(Layout, null, () =>
            h('section', null, [h('div', null, [h(Content, { id: 'wrapped-main' }, () => 'Body')])])
          )
      }
    })
    expect(wrapped.container.querySelector('a.tiger-skip-link')?.getAttribute('href')).toBe(
      '#wrapped-main'
    )

    const nested = render({
      setup() {
        return () =>
          h(Layout, null, () =>
            h('section', null, [h(Layout, null, () => h(Content, null, () => 'Nested'))])
          )
      }
    })
    expect(nested.container.querySelector('a.tiger-skip-link')).toBeNull()
    expect(nested.container.querySelector('main')).toBeNull()
  })

  it('targets a statically known nested explicit main with the skip link', () => {
    const { container } = render({
      setup() {
        return () =>
          h(Layout, null, () =>
            h(Layout, null, () => h(Content, { as: 'main', id: 'nested-main' }, () => 'Body'))
          )
      }
    })
    const skip = container.querySelector('a.tiger-skip-link') as HTMLAnchorElement
    expect(skip.getAttribute('href')).toBe('#nested-main')
    expect(container.querySelectorAll('main')).toHaveLength(1)
    expect(container.querySelector('main')?.id).toBe('nested-main')
  })

  it('has no basic accessibility violations', async () => {
    const { container } = render(Layout, {
      slots: {
        default: () => [
          h(Header, null, () => 'Header'),
          h(Content, null, () => 'Content'),
          h(Footer, null, () => 'Footer')
        ]
      }
    })

    await expectNoA11yViolationsIsolated(container)
  })
})
