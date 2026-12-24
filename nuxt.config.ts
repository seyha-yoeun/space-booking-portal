// Space Booking web app: member app (light) and staff console (dark), Concept A "Wayfinding".
// Single-page app served by Nitro, which also acts as the backend-for-frontend:
// the browser talks to same-origin /api/v1/** and Nitro forwards to space-booking-api
// with the access token from an httpOnly cookie. See docs/ARCHITECTURE.md.
export default defineNuxtConfig({

  modules: ['@nuxt/ui', '@nuxt/eslint', '@pinia/nuxt'],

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
        { name: 'theme-color', content: '#FFFFFF' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },

  css: ['~/assets/css/main.css'],

  // Geist is self-hosted from @fontsource-variable (no font CDN at runtime or build).
  // Colour mode is not user-selectable: member layout is light, staff layout sets html.dark.
  ui: { fonts: false, colorMode: false },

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
