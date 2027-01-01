import tailwindcss from '@tailwindcss/vite'
import packageMetadata from './package.json'

// Nuxt resolves relative `components[].path` entries against `srcDir`
// (`<root>/app` by default in Nuxt 4), not the project root — a plain
// './node_modules/...' string silently resolves to a nonexistent
// `app/node_modules/...` and the scanner finds nothing. Resolve explicitly
// from this config file's own location instead. Using `URL.pathname`
// directly (no `node:url` import) avoids needing @types/node, which this
// project doesn't otherwise depend on.
const designSystemComponentsDir = (subpath: string) =>
  new URL(`./node_modules/@artenanagara/zenko-design-system/app/components/${subpath}`, import.meta.url).pathname

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },

  typescript: {
    tsConfig: {
      compilerOptions: {
        noUnusedLocals: true,
        noUnusedParameters: true,
      },
    },
  },

  modules: ['@nuxtjs/sitemap'],

  site: {
    url: 'https://zenkoedu.id',
  },

  // Static routes are auto-discovered from Nuxt's resolved page routes
  // (already reflecting each page's `definePageMeta({ path })` override).
  // Dynamic /paket/:slug entries come from server/api/__sitemap__/urls.ts.
  // Everything below is either private/functional or already `noindex`
  // (packages/sample.vue), so it must not appear in the sitemap even though
  // it isn't all literally listed in public/robots.txt.
  sitemap: {
    // The handler adds live package, help article, and tutor profile URLs.
    // `sources` is required; without it Nuxt only emits statically discovered
    // page routes and silently skips server/api/__sitemap__/urls.ts.
    sources: ['/api/__sitemap__/urls'],
    exclude: [
      '/bimbel',
      '/untuk-bimbel/daftar',
      '/dashboard/**',
      '/akun/**',
      '/masuk',
      '/daftar',
      '/lupa-password',
      '/password-baru',
      '/verifikasi-email',
      '/checkout/**',
      '/pembayaran/**',
      '/paket/*/coba',
      // Undangan akses Marketing Hub: halamannya noindex, jadi tidak ikut sitemap.
      '/undangan/**',
    ],
  },

  // Session cookies belong to zenko-api's origin, so Nuxt cannot resolve
  // these protected screens during SSR. Serving them as an SPA route avoids
  // rendering an account/dashboard layout that the client auth middleware
  // immediately replaces with /masuk or another role home.
  routeRules: {
    // Preserve the legacy marketing URL with a permanent redirect so search
    // engines consolidate any accumulated signals on the canonical page.
    '/bimbel': {
      redirect: { to: '/untuk-bimbel', statusCode: 301 },
    },
    '/akun': { ssr: false },
    '/akun/**': { ssr: false },
    '/dashboard': { ssr: false },
    '/dashboard/**': { ssr: false },
    '/pembayaran': { ssr: false },
    '/pembayaran/**': { ssr: false },
    // Artikel Pusat Bantuan yang dipensiunkan; tautan lama (mesin pencari,
    // pesan yang pernah dibagikan) tetap mendarat di penggantinya.
    '/pusat-bantuan/aktivasi-kode-akses-bimbel': {
      redirect: { to: '/pusat-bantuan/gabung-bimbel-dengan-kode', statusCode: 301 },
    },
    '/pusat-bantuan/peringatan-anti-kecurangan': {
      redirect: { to: '/pusat-bantuan/tampilan-soal-disembunyikan', statusCode: 301 },
    },
    // Impor soal bukan lagi hanya CSV: Word (.docx) adalah format utamanya.
    '/pusat-bantuan/impor-soal-csv': {
      redirect: { to: '/pusat-bantuan/impor-soal-word-csv', statusCode: 301 },
    },
  },

  // lenis.css: tinggi html/body auto + overflow clip saat Lenis dihentikan.
  css: ['lenis/dist/lenis.css', '~/assets/css/main.css'],

  // Components are grouped into folders by domain (ui, layout, home, …) purely
  // for navigation. pathPrefix: false keeps the folder out of the tag name, so
  // it stays <AppButton>, not <UiAppButton> — moving a file between folders
  // must not be a breaking change for every call site.
  //
  // The @artenanagara/zenko-design-system entries come first so `~/components` registers
  // last and wins any name collision (this app already hand-rolls its own
  // AppSelect/AppCalendar/AppIcon/etc. — those must keep resolving to the
  // local, marketplace-tuned version, not the design system's generic one).
  // Listing the design system's own dirs here also resolves the internal
  // cross-references its components make to each other (e.g. AppButton uses
  // <AppIcon> without its own explicit import, relying on the same
  // Nuxt-auto-import convention this app already uses).
  components: [
    {
      path: designSystemComponentsDir('core'),
      pathPrefix: false,
      // These 12 names already exist as marketplace-tuned local components
      // (different prop shapes in some cases, e.g. AppButton's variant enum)
      // — excluding them here (rather than letting them lose a same-name
      // registration race) keeps the console warning-free and makes the
      // "local always wins" rule explicit instead of implicit in ordering.
      ignore: [
        '**/AppButton.vue', '**/AppCalendar.vue', '**/AppDateTimePicker.vue', '**/AppDropdownMenu.vue',
        '**/AppIcon.vue', '**/AppRange.vue', '**/AppSectionMessage.vue', '**/AppSelect.vue', '**/AppTimePicker.vue',
        '**/BrandIcon.vue', '**/BrandMark.vue', '**/FormField.vue', '**/PackageCard.vue',
      ],
    },
    { path: designSystemComponentsDir('primitives'), pathPrefix: false },
    { path: '~/components', pathPrefix: false },
  ],
  // pathPrefix: false pada ketiga entri di atas berarti komponen terdaftar
  // dengan nama filenya saja: app/components/checkout/PaymentMethodPicker.vue
  // adalah <PaymentMethodPicker>, bukan <CheckoutPaymentMethodPicker>. Nama
  // berprefix direktori tidak menggagalkan build — Vite meninggalkannya
  // sebagai resolveComponent() runtime, yang tidak menemukan apa pun lalu
  // merender kosong tanpa suara. Sekali ini menyembunyikan pilihan metode
  // pembayaran di checkout selama satu rilis penuh.

  // @artenanagara/zenko-design-system ships raw .vue/.ts source (no pre-build step) since
  // both apps run the same Nuxt/Vue major versions — transpile so Nitro's
  // SSR bundling processes it instead of treating it as an opaque external.
  build: {
    transpile: ['@artenanagara/zenko-design-system'],
  },

  // Nuxt's auto-import transform excludes node_modules by default (sensible
  // for prebuilt deps, but this one ships raw source that relies on the same
  // auto-imported `ref`/`computed`/`watchEffect`/etc. its own dev server
  // provides — e.g. AppModal.vue calls `watchEffect` with no explicit
  // import). Opt this one package back in, or those calls throw
  // "watchEffect is not defined" once installed for real (a `file:` link
  // masked this, since its resolved path didn't read as node_modules).
  imports: {
    transform: {
      include: [/node_modules\/@artenanagara\/zenko-design-system/],
    },
  },

  vite: {
    plugins: [tailwindcss()],
    resolve: {
      // AppIcon imports individual Phosphor files so the client bundle can
      // tree-shake unused icons. The package export map exposes only its
      // barrel, so point Vite at the installed files explicitly.
      alias: {
        '@phosphor-icons/vue/dist/icons': new URL('./node_modules/@phosphor-icons/vue/dist/icons', import.meta.url).pathname,
      },
    },
  },

  nitro: {
    externals: {
      // @aarkue/tiptap-math-extension imports 'evaluatex/dist/evaluatex' with
      // no file extension. Left external, that specifier survives into the
      // server output and Node's ESM loader — which does no extension
      // guessing — throws ERR_MODULE_NOT_FOUND, so every page carrying the
      // rich-text editor 500s on the server (the tutor product wizard, its
      // edit page). Bundling both packages in resolves the path at build time.
      inline: ['@aarkue/tiptap-math-extension', 'evaluatex'],
    },
  },

  runtimeConfig: {
    public: {
      // Application version maintained by Release Please from package.json.
      appVersion: packageMetadata.version,
      // Base URL of zenko-api. Override with NUXT_PUBLIC_API_BASE.
      apiBase: 'http://localhost:8080/api/v1',
      // GA4 Measurement ID. Override per environment with
      // NUXT_PUBLIC_ANALYTICS_MEASUREMENT_ID.
      analyticsMeasurementId: 'G-20Y9CGTQ0L',
      // Cloudflare Turnstile site key for the auth forms (login, register,
      // forgot/reset password, resend verification). Empty means off: no
      // widget, no script, and no token sent. zenko-api holds the matching
      // secret, so set the site key first and only then let the API require a
      // token. Set per environment with NUXT_PUBLIC_TURNSTILE_SITE_KEY.
      turnstileSiteKey: '',
      // Whether checkout may call POST /orders. How the resulting order is
      // actually paid is the server's decision — an iPaymu QRIS code, or the
      // manual QRIS channel where the buyer transfers to Zenko's static QR and
      // an admin verifies it (zenko-api's PAYMENT_CHANNEL). This flag only
      // says whether to attempt an order at all; while off, the checkout page
      // says payment is not connected instead of placing one.
      //
      // Still off by default, on purpose. It now gates two things, not one:
      // the tutor price input follows it too (see TutorProductWizard's
      // PRICE_INPUT_DISABLED), and turning it on without also pointing
      // zenko-api at a database would create orders with nothing to pay them
      // with. Turn it on per environment with NUXT_PUBLIC_PAYMENT_ENABLED=true.
      paymentEnabled: false,
		// Allows the staging tutor editor to write question content on products
		// that are already live. The API has the matching server-side switch;
		// keep both off by default so production remains read-only for live
		// content. Turn on with NUXT_PUBLIC_TUTOR_LIVE_CONTENT_EDIT_ENABLED=true.
		tutorLiveContentEditEnabled: false,
		// Recovery flows are live in zenko-api. Operators can still turn one off
		// explicitly during a partial rollback without hiding the others.
      //
      // Verification: POST /auth/email/verify and /auth/email/resend.
      // Turn on with NUXT_PUBLIC_EMAIL_VERIFICATION_ENABLED=true.
		emailVerificationEnabled: true,
      // Password reset: POST /auth/password/forgot and /auth/password/reset.
		// Turn on with NUXT_PUBLIC_PASSWORD_RESET_ENABLED=true.
		passwordResetEnabled: true,
      // Changing a password from inside the account: POST /auth/password/change.
      // Its own switch for the same reason as the two above — a signed-in change
      // and an emailed reset are different endpoints, and may land apart.
      // Turn on with NUXT_PUBLIC_PASSWORD_CHANGE_ENABLED=true.
		passwordChangeEnabled: true,
      // Demo mode: demo.zenkoedu.id, where zenko-api hands every browser its
      // own seeded copy of the platform. It only changes what the web app
      // shows — the banner and the /demo credentials page — since the sandbox
      // itself is entirely the API's doing. Off everywhere else, so staging
      // and production never advertise demo logins.
      // Turn on with NUXT_PUBLIC_DEMO_MODE=true.
      demoMode: false,
    },
  },

  app: {
    // Transisi halaman tipis (lihat .page-* di assets/css/main.css). `out-in`
    // supaya halaman lama pudar dulu, baru yang baru masuk — dan scroll ke
    // atas terjadi di antara keduanya, tidak terlihat sebagai lompatan.
    pageTransition: { name: 'page', mode: 'out-in' },
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'Zenko — Belajar Lebih Terarah',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { property: 'og:site_name', content: 'Zenko' },
        { property: 'og:locale', content: 'id_ID' },
        { property: 'og:type', content: 'website' },
        {
          name: 'description',
          content:
            'Zenko membantu kamu menemukan latihan untuk SKD, PPPK, UTBK-SNBT, TKA, rekrutmen BUMN, dan berbagai ujian lainnya.',
        },
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: '/favicon.png' },
        { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'preload',
          as: 'style',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@1,500;1,600&display=swap',
          fetchpriority: 'high',
        },
        // Stylesheet biasa, tanpa trik `media="print"` + `onload`: CSP kita
        // memasang `script-src-attr 'none'`, jadi handler `onload` inline itu
        // diblokir dan stylesheet tertahan di media print — font tidak pernah
        // dipakai di layar. `display=swap` sudah mencegah teks tertahan.
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Playfair+Display:ital,wght@1,500;1,600&display=swap',
        },
      ],
    },
  },
})
