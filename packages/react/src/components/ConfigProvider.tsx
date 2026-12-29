import React, { useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  isLazyTigerLocale,
  getImmediateTigerLocale,
  resolveTigerLocale,
  resolveTigerConfig,
  createDocumentConfigHandle,
  devWarn,
  type TigerConfig,
  type ConfigProviderProps as CoreConfigProviderProps,
  type TigerLocale,
  type DocumentConfigHandle
} from '@expcat/tigercat-core'
import { OverlayOutletProvider } from '../utils/overlay-outlet'
import { FeedbackDepthContext, FeedbackHost } from './FeedbackHost'
import { TigerConfigContext, TigerDocumentOwnerContext } from './tiger-config'
import {
  createTigerThemeScope,
  createIconRegistry,
  type TigerThemeScope,
  type IconRegistry
} from '@expcat/tigercat-core'

export type { TigerConfig }
export { useResolvedTigerLocale, useTigerConfig } from './tiger-config'

export interface ConfigProviderProps extends CoreConfigProviderProps {
  children?: React.ReactNode
}

export const ConfigProvider: React.FC<ConfigProviderProps> = ({
  locale,
  dir,
  theme,
  colorScheme,
  document: documentOwner = true,
  iconRegistry: iconRegistryProp,
  children
}) => {
  const parent = useContext(TigerConfigContext)
  const parentOwnsDocument = useContext(TigerDocumentOwnerContext)
  const feedbackDepth = useContext(FeedbackDepthContext) + 1
  const isDocumentOwner = documentOwner !== false && !parentOwnsDocument
  const nestedScheme = colorScheme ?? parent.colorScheme
  const documentHandleRef = useRef<DocumentConfigHandle | null>(null)
  const nestedScopeRef = useRef<TigerThemeScope | null>(null)
  const hostRef = useRef<HTMLDivElement | null>(null)
  // Explicit prop wins over the parent registry; the fallback is created once
  // and disposed on unmount. Registries passed in stay owned by the caller.
  const ownRegistryRef = useRef<IconRegistry | null>(null)
  const registry =
    iconRegistryProp ?? parent.iconRegistry ?? (ownRegistryRef.current ??= createIconRegistry())

  const isLazy = isLazyTigerLocale(locale)
  const [lazyLocale, setLazyLocale] = useState<Partial<TigerLocale> | undefined>(undefined)
  const [localeLoading, setLocaleLoading] = useState(isLazy)
  const [localeLoadError, setLocaleLoadError] = useState<Error | undefined>(undefined)
  const resolvedLocale = isLazy ? lazyLocale : getImmediateTigerLocale(locale)
  const layerLang = resolvedLocale?.locale

  useEffect(() => {
    if (!isLazyTigerLocale(locale)) {
      setLazyLocale(getImmediateTigerLocale(locale))
      setLocaleLoading(false)
      setLocaleLoadError(undefined)
      return
    }

    let cancelled = false
    setLocaleLoading(true)
    setLocaleLoadError(undefined)

    resolveTigerLocale(locale).then(
      (result) => {
        if (!cancelled) {
          setLazyLocale(result)
          setLocaleLoading(false)
          setLocaleLoadError(undefined)
        }
      },
      (reason) => {
        if (!cancelled) {
          const error = reason instanceof Error ? reason : new Error(String(reason))
          setLocaleLoading(false)
          setLocaleLoadError(error)
          devWarn(
            'ConfigProvider.localeLoad',
            '[Tigercat] ConfigProvider failed to load locale; keeping the previous locale.'
          )
        }
      }
    )

    return () => {
      cancelled = true
    }
  }, [locale])

  const value = useMemo<TigerConfig>(
    () =>
      resolveTigerConfig({
        locale: resolvedLocale,
        localeLoading,
        localeLoadError,
        direction: dir,
        theme,
        colorScheme,
        iconRegistry: registry,
        parent
      }),
    [resolvedLocale, localeLoading, localeLoadError, dir, theme, colorScheme, registry, parent]
  )

  useLayoutEffect(() => {
    return () => {
      // dispose clears entries; retain the registry through StrictMode effect replay.
      ownRegistryRef.current?.dispose()
    }
  }, [])

  useLayoutEffect(() => {
    if (!isDocumentOwner) return
    const handle = createDocumentConfigHandle(hostRef.current?.ownerDocument.documentElement)
    documentHandleRef.current = handle
    return () => {
      handle.dispose()
      documentHandleRef.current = null
    }
  }, [isDocumentOwner])

  // The nested scope outlives theme and scheme commits, so it is released
  // here rather than in the cleanup of the effect that paints it.
  useLayoutEffect(() => {
    return () => {
      nestedScopeRef.current?.dispose()
      nestedScopeRef.current = null
    }
  }, [])

  useLayoutEffect(() => {
    const host = hostRef.current
    const current = nestedScopeRef.current
    // Released as soon as this provider stops being a nested theme host.
    if (isDocumentOwner || documentOwner === false || !host || !theme) {
      current?.dispose()
      nestedScopeRef.current = null
      return
    }
    // A registered theme keeps this host's scope, id and style node across the
    // commit. An unregistered name rebuilds the scope, which then paints nothing.
    if (current?.getTheme(theme)) {
      // Reset to auto instead of re-applying a stale explicit scheme, and
      // paint both values once instead of once per setter.
      current.setThemeAndColorScheme!(theme, nestedScheme ?? 'auto')
      return
    }
    current?.dispose()
    const scope = createTigerThemeScope({
      root: host,
      nested: true,
      theme,
      colorScheme: nestedScheme ?? 'auto'
    })
    nestedScopeRef.current = scope
    scope.apply()
  }, [isDocumentOwner, documentOwner, theme, nestedScheme])

  useLayoutEffect(() => {
    if (!documentHandleRef.current) return
    documentHandleRef.current.apply({
      theme: value.theme,
      colorScheme: value.colorScheme,
      direction: value.direction,
      lang: layerLang
    })
    documentHandleRef.current.setLocale(value.locale)
  }, [isDocumentOwner, value.theme, value.colorScheme, value.direction, layerLang, value.locale])

  return (
    <TigerConfigContext.Provider value={value}>
      <TigerDocumentOwnerContext.Provider value={isDocumentOwner || parentOwnsDocument}>
        <div
          ref={hostRef}
          className="tiger-config-root"
          data-tiger-config-root=""
          dir={value.direction}
          lang={layerLang}>
          <FeedbackDepthContext.Provider value={feedbackDepth}>
            <OverlayOutletProvider>
              {children}
              <FeedbackHost />
            </OverlayOutletProvider>
          </FeedbackDepthContext.Provider>
        </div>
      </TigerDocumentOwnerContext.Provider>
    </TigerConfigContext.Provider>
  )
}

ConfigProvider.displayName = 'TigerConfigProvider'
