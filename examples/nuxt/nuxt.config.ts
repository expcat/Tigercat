import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  ssr: true,
  compatibilityDate: '2026-05-24',
  css: ['~/assets/main.css'],
  routeRules: {
    '/': { prerender: true }
  },
  vite: {
    // All supported browsers have native modulepreload. Keep the preload links
    // without injecting Nuxt's extra client entry transform.
    build: { modulePreload: { polyfill: false } },
    plugins: [
      tailwindcss(),
      {
        // Nuxt supplies the legacy option for both client and server builds.
        // Vite versions before 8.4 still read it when compiling CSS.
        name: 'nuxt-css-sourcemap',
        config(config) {
          const [major, minor] = this.meta.viteVersion.split('.').map(Number)
          if (major < 8 || (major === 8 && minor < 4)) return
          if (config.css?.devSourcemap === undefined) return
          const dev = (config.dev ??= {})
          if (typeof dev.sourcemap !== 'boolean') {
            dev.sourcemap = { css: config.css.devSourcemap, ...dev.sourcemap }
          }
          delete config.css.devSourcemap
        }
      }
    ]
  },
  build: {
    transpile: ['@expcat/tigercat-core', '@expcat/tigercat-vue']
  },
  typescript: {
    strict: true,
    typeCheck: false
  }
})
