import { readFileSync } from "node:fs";
import { FEATURES } from "./shared/utils/features";

/**
 * Whether the app is built for Cloudflare: a Cloudflare preset, or a build
 * by Cloudflare (Workers Builds, Pages), where Nitro picks the preset itself.
 * @remarks `NITRO_PRESET=cloudflare_module pnpm run dev` also emulates the
 * Cloudflare bindings locally (D1 included), with Wrangler.
 */
const cloudflare = Boolean(
  process.env.NITRO_PRESET?.startsWith("cloudflare") || process.env.WORKERS_CI || process.env.CF_PAGES,
);

/**
 * The classes of the icons whose CSS is served with the style sheet
 * (`app/assets/css/icons.css`, cf. `scripts/icon-css.mjs`): Nuxt Icon then
 * leaves their CSS out of the pages, and doesn't add it on the client.
 */
const iconClasses = [...readFileSync(new URL("./app/assets/css/icons.css", import.meta.url), "utf8").matchAll(/:where\(\.(i-[\w-]+)\\:([\w-]+)\)/g)]
  .map(([, prefix, name]) => `${prefix}:${name}`);

/**
 * The notice of an outdated browser (cf. `app/assets/outdated-browser.js`),
 * inlined without its comments.
 */
const outdatedBrowserScript = readFileSync(new URL("./app/assets/outdated-browser.js", import.meta.url), "utf8")
  .replace(/^\s*\/\*[\s\S]*?\*\/\s*$/gm, "")
  .replace(/\n\s*/g, "\n")
  .trim();

/**
 * The build's own folder for its files (`/_nuxt/<build>/`): each build names
 * all of them anew, even those whose content didn't change. Served with a
 * year's cache, a file kept its name from one version to the next, and a
 * copy Safari could no longer run (in October 2026, under Safari 27, the
 * application didn't start any more until the cache was emptied, the file
 * itself intact) stayed in use indefinitely; now, until the next version
 * at most. The readers download the scripts again at each version.
 */
const buildFolder = Date.now().toString(36);

/**
 * The database of the bookmarks synchronization (encrypted lockers, cf.
 * `server/lib/lockers.ts`): D1 on Cloudflare (binding `SYNC_DB`), SQLite
 * elsewhere (`.data/sync.sqlite`, with `node:sqlite`).
 */
const syncDatabase = cloudflare
  ? { connector: "cloudflare-d1" as const, options: { bindingName: "SYNC_DB" } }
  : { connector: "sqlite" as const, options: { name: "sync" } };

/**
 * The pages of the features not offered yet (cf. `shared/utils/features.ts`).
 */
const hiddenPages = [
  ...(FEATURES.news ? [] : ["/nouveautés"]),
  ...(FEATURES.donations ? [] : ["/soutenir"]),
];

/** Port of the development server (`nuxt dev`). */
const DEV_PORT = 4321;

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    "@nuxt/eslint",
    "@nuxt/ui",
    "@vueuse/nuxt",
    "@pinia/nuxt",
    "@nuxt/test-utils/module",
  ],

  /*
   * Development (`nuxt dev`): the local API (`apps/api`, `pnpm dev` at the root
   * starts both), through the `/_api` relay of the development server (cf.
   * `nitro.devProxy`). Without the database, which is not distributed, `pnpm
   * dev:web` uses the production API instead. `NUXT_PUBLIC_API_HOST` (`.env`)
   * overrides both.
   */
  $development: {
    runtimeConfig: {
      public: { apiHost: `http://localhost:${DEV_PORT}/_api` },
    },
  },

  $production: {
    app: { buildAssetsDir: `/_nuxt/${buildFolder}/` },
  },

  devtools: { enabled: true },
  app: {
    head: {
      /**
       * `viewport-fit=cover`: the page extends under the device chrome (e.g. a
       * landscape notch, the iPhone home indicator), and the edges clear it
       * with the safe-area utilities (`px-safe-4`…); the insets are 0
       * otherwise.
       */
      viewport: "width=device-width, initial-scale=1, viewport-fit=cover",
      /**
       * At the end of the body: a notice before the application if the
       * browser is too old for it (nothing otherwise).
       */
      script: [{ innerHTML: outdatedBrowserScript, tagPosition: "bodyClose" }],
    },
  },
  css: ["~/assets/css/main.css", "~/assets/css/icons.css"],
  /**
   * The theme is kept in a cookie: the server renders the theme's choice (on
   * the preferences page) and class as stored. In the local storage, the
   * server rendered « Système », which the hydration then didn't always
   * update (a light or dark choice not shown as selected).
   */
  colorMode: {
    storage: "cookie",
    storageKey: "bailly-theme",
  },
  ui: {
    // Fonts are self-hosted (cf. `app/assets/css/fonts.css`).
    fonts: false,
  },
  /**
   * Default values, which can be overridden with `NUXT_PUBLIC_*` environment
   * variables (cf. `.env.example`).
   */
  runtimeConfig: {
    /**
     * The API's address for the requests of the server only
     * (`NUXT_API_SERVER_HOST`, cf. `serverApiHost`): on a server that hosts
     * the API too, its address on the private network (e.g.
     * `http://api:3000`). Empty: the public `apiHost`. On Cloudflare, the
     * service binding takes the address's place, but keeps its path: the
     * preview, whose `apiHost` is its relay (`/_api`), sets a base without it
     * (cf. `scripts/wrangler-preview.mjs`).
     */
    apiServerHost: "",
    /**
     * Whether the server relays the browser's requests to the API under
     * `/_api` (`NUXT_API_RELAY`, cf. `server/routes/_api`), through the API
     * Worker's service binding: on for the preview only (cf.
     * `scripts/wrangler-preview.mjs`), whose API has no public address.
     */
    apiRelay: false,
    /**
     * The daily budgets of an address and of the server for the
     * synchronization lockers (cf. `server/lib/syncBudget.ts`; 0: no limit,
     * e.g. `NUXT_SYNC_DAILY_BYTES=0`);
     * the header giving the client's address, set by the proxy in front of
     * the server (only then trusted; the connection's address otherwise);
     * an optional secret mixed in the pseudonyms of the addresses
     * (`NUXT_SYNC_ADDRESS_SECRET`).
     */
    sync: {
      dailyBytes: 1_000_000,
      dailyCreations: 100,
      dailyGrowth: 5_000_000,
      dailyTotal: 5_000_000,
      dailyTotalEstablished: 5_000_000,
      addressHeader: cloudflare ? "cf-connecting-ip" : "",
      addressSecret: "",
    },
    public: {
      apiHost: "https://api.bailly.app",
      searchDebounceTime: 90,
      searchResultsLength: 30,
      searchHistoryLength: 60,
      tagMaxItems: 100,
      maxTags: 50,
      // PayPal's donation button (cf. `PaypalDonateButton`).
      paypalDonateButtonId: "HFBZZVKRBE7HY",
      paypalEnv: "production",
    },
  },
  /**
   * The preferences page was called « Paramètres » (until 30 September
   * 2026): its former address redirects to it, permanently. (The rules
   * match the decoded path.)
   */
  routeRules: {
    "/paramètres": { redirect: { to: encodeURI("/préférences"), statusCode: 301 } },
  },
  devServer: { port: DEV_PORT },
  experimental: {
    defaults: {
      nuxtLink: {
        /*
         * Pages prefetched when a link is hovered or touched, not as soon as
         * it is in view: the header's links (« À propos »…) loaded their
         * page's style sheet into every page a moment after its hydration,
         * the browser then computing the whole page's style again (cf.
         * `claude/audit-inp.md`).
         */
        prefetchOn: { visibility: false, interaction: true },
      },
    },
  },
  compatibilityDate: "2025-07-15",
  nitro: {
    /**
     * Cloudflare builds: `.output/server/wrangler.json` is generated from
     * `wrangler.jsonc` (Worker's name, D1 binding), with the entry point, the
     * static files and the Node.js compatibility, so that `pnpm exec wrangler --cwd
     * .output deploy` works however the build was started.
     */
    cloudflare: {
      deployConfig: true,
      nodeCompat: true,
    },
    experimental: {
      database: true,
    },
    database: {
      sync: syncDatabase,
    },
    devDatabase: {
      sync: syncDatabase,
    },
    /**
     * Development only: relays `/_api/**` to the local API
     * (`http://localhost:3000`, or `DEV_API_PROXY`), so that the browser calls
     * the API on the app's own origin (some browsers, e.g. embedded ones,
     * block pages from calling another local port). The default API of
     * `nuxt dev` (cf. `$development`).
     */
    devProxy: {
      "/_api": {
        target: process.env.DEV_API_PROXY ?? "http://localhost:3000",
        changeOrigin: true,
      },
    },
  },
  vite: {
    plugins: [
      /*
       * Nuxt Icon's client bundle (the data of the icons found in the
       * sources), emptied in the browser's build: every icon's CSS is in
       * the style sheet (`icons.css`, written from this bundle by
       * `scripts/icon-css.mjs`, which reads `.nuxt/`), and Nuxt Icon,
       * which loads its runtime once the page is hydrated, needs none of
       * it there: ~7 KB (brotli) fewer on every page. An icon missing from
       * the style sheet would be fetched from the app's server (its server
       * bundle); a unit test checks that none is missing.
       */
      {
        name: "bailly:empty-icon-client-bundle",
        applyToEnvironment: environment => environment.name === "client",
        transform(_code, id) {
          if (!/nuxt-icon-client-bundle\.mjs$/.test(id.split("?")[0]!)) return;
          return { code: "export function init() {}", map: null };
        },
      },
    ],
  },
  typescript: {
    // Type-check the Playwright config with the other tooling configs.
    nodeTsConfig: {
      include: ["../playwright.config.ts"],
    },
    tsConfig: {
      // Type-check the tests with the app code they exercise.
      include: ["../test/**/*"],
      // Report components that don't exist (e.g. renamed Nuxt UI components).
      vueCompilerOptions: {
        checkUnknownComponents: true,
      },
    },
  },
  hooks: {
    // The pages of the features not offered yet, left out (their addresses
    // lead to the error page).
    "pages:extend"(pages) {
      for (let index = pages.length - 1; index >= 0; index--) {
        const path = decodeURI(pages[index]!.path);
        if (hiddenPages.some(hidden => path === hidden || path.startsWith(`${hidden}/`))) pages.splice(index, 1);
      }
    },
  },
  eslint: {
    config: {
      stylistic: {
        indent: 2,
        quotes: "double",
        semi: true,
        commaDangle: "always-multiline",
        braceStyle: "1tbs",
      },
      // Enables type-aware rules (e.g. `no-floating-promises`).
      typescript: {
        tsconfigPath: "./tsconfig.json",
      },
    },
  },
  icon: {
    // Icons from the Lucide collection (also used by Nuxt UI) and our own
    // (`i-bailly-*`, cf. `app/assets/icons`).
    customCollections: [
      { prefix: "bailly", dir: "./app/assets/icons" },
    ],
    // Embed the icons found in the sources in the client bundle.
    clientBundle: { scan: true },
    // Never rely on the Iconify API: a missing icon must show up in development.
    fallbackToApi: false,
    // Their CSS in the style sheet (cf. `iconClasses`).
    serverKnownCssClasses: iconClasses,
  },
  /** The site map, a static file (cf. `server/routes/sitemap.xml.ts`). */
  prerender: {
    routes: ["/sitemap.xml"],
  },
});
