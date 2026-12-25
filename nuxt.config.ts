// Space Booking web app: member app (light) and staff console (dark), Concept A "Wayfinding".
// Member app follows the chosen colour mode (light / dark / system); the console is always dark.
// Single-page app served by Nitro, which also acts as the backend-for-frontend:
// the browser talks to same-origin /api/v1/** and Nitro forwards to space-booking-api
// with the access token from an httpOnly cookie. See docs/ARCHITECTURE.md.
export default defineNuxtConfig({

  modules: [
    '@nuxt/ui',
    '@nuxt/eslint',
    '@pinia/nuxt',
    // The staff console is dark whatever the member preference (approved design), and
    // dense enough that page transitions would only slow it down.
    (_options, nuxt) => {
      nuxt.hook('pages:extend', (pages) => {
        const visit = (list: typeof pages) => {
          for (const page of list) {
            if (page.path === '/admin' || page.path.startsWith('/admin/')) {
              page.meta = { ...page.meta, colorMode: 'dark', pageTransition: false }
            }
            if (page.children) visit(page.children)
          }
        }
        visit(pages)
      })
    },
  ],

  // /dev/* are living design references (app/pages/dev); never ship them.
  $production: {
    hooks: {
      'pages:extend'(pages) {
        for (let i = pages.length - 1; i >= 0; i--) {
          if (pages[i]!.path.startsWith('/dev')) pages.splice(i, 1)
        }
      },
    },
  },

  // Authenticated app: no SEO surface, and live clocks / countdowns would
  // mismatch on hydration. Nitro still runs (BFF routes in server/).
  ssr: false,

  // Only .vue files are components; helper .ts files may live beside them in feature folders.
  components: [{ path: '~/components', extensions: ['vue'] }],

  devtools: { enabled: false },

  app: {
    head: {
      title: 'Space Booking',
      htmlAttrs: { lang: 'en' },
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
    // Fade between pages (and an 8 px slide between phone tabs, see main.css). The default
    // page key ignores the query, so filters and tabs inside a page do not transition.
    pageTransition: { name: 'page', mode: 'out-in' },
  },

  css: ['~/assets/css/main.css'],

  // Colour mode: members choose light, dark or system (shell/ThemeToggle); /admin/** is forced dark.
  colorMode: { preference: 'system', fallback: 'light', storageKey: 'nuxt-color-mode' },

  // Geist is self-hosted from @fontsource-variable (no font CDN at runtime or build).
  ui: { fonts: false, colorMode: true },

  runtimeConfig: {
    /** `live` forwards to space-booking-api; `mock` answers from server/mock (development only). */
    apiMode: 'live',
    /** Origin of space-booking-api, without the /api/v1 prefix. */
    apiBaseUrl: 'http://localhost:3000',
    /** Cookies are Secure unless explicitly disabled for plain-http local development. */
    cookieSecure: true,
    public: {
      appName: 'Space Booking',
    },
  },

  // The API listens on 3000 by default; keep the web app off that port.
  devServer: { port: 3100 },
  compatibilityDate: '2026-12-01',

  typescript: { strict: true },

  eslint: {
    config: { stylistic: true },
  },

  icon: {
    // Bundle the icons the app uses so they render on first paint.
    clientBundle: { scan: true, sizeLimitKb: 512 },
  },
})
