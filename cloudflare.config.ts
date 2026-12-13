import { type WorkerConfig, bindings, defineConfig, defineWorker } from "cf/config"

export const MODE = {
  DEVELOPMENT: "development",
  PREVIEW: "preview",
  PRODUCTION: "production",
  TEST: "test",
} as const

const APP_SLUG = "saasyland"
const PREVIEW_WORKER = `${APP_SLUG}-${MODE.PREVIEW}`
const DEPLOYED_HOSTS = {
  [MODE.PREVIEW]: `preview.${APP_SLUG}.com`,
  [MODE.PRODUCTION]: `${APP_SLUG}.com`,
} as const

const COMPATIBILITY_DATE = "2026-12-01"
const SERVER_ENTRYPOINT = "./src/server.ts"
const TEST_ENTRYPOINT = "./src/platform/testing/worker.ts"
const PAGE_VIEWS_DATASET = "saasyland_page_views"

const settings = () =>
  ({
    assets: { htmlHandling: "none", runWorkerFirst: ["/*.html"] },
    compatibilityDate: COMPATIBILITY_DATE,
    observability: { enabled: true },
  }) satisfies Partial<WorkerConfig>

const applicationSecrets = () => ({
  AUTH_GITHUB_CLIENT_ID: bindings.secret(),
  AUTH_GITHUB_CLIENT_SECRET: bindings.secret(),
  AUTH_GOOGLE_CLIENT_ID: bindings.secret(),
  AUTH_GOOGLE_CLIENT_SECRET: bindings.secret(),
  AUTH_SECRET: bindings.secret(),
  CLOUDFLARE_ACCOUNT_ID: bindings.secret(),
  POLAR_ACCESS_TOKEN: bindings.secret(),
  POLAR_ORGANIZATION_ID: bindings.secret(),
  POLAR_PRODUCT_ID_AGENCY: bindings.secret(),
  POLAR_PRODUCT_ID_COMPLETE: bindings.secret(),
  POLAR_PRODUCT_ID_CORE: bindings.secret(),
  POLAR_SERVER: bindings.secret(),
  POLAR_WEBHOOK_SECRET: bindings.secret(),
  RESEND_API_KEY: bindings.secret(),
  RESEND_EMAIL_FROM: bindings.secret(),
})

const unknownMode = (mode: string): Error =>
  new Error(`cloudflare.config.ts has no Worker for the ${mode} mode; pass --mode ${Object.values(MODE).join(", --mode ")}.`)

export const worker = defineWorker(({ mode }) => {
  if (mode === undefined) {
    throw unknownMode("unnamed")
  }

  switch (mode) {
    case MODE.DEVELOPMENT: {
      return {
        ...settings(),
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          ANALYTICS: bindings.analyticsEngineDataset({ name: PAGE_VIEWS_DATASET }),
          ASSETS: bindings.assets(),
          BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles-local` }),
          CACHE: bindings.kv({ id: "c33cb78457df461da5a1694d0a2bbefb" }),
          DB: bindings.d1({ id: "8440eb0a-4d68-4ec3-9774-94abae3fa4a5", name: `${APP_SLUG}_local` }),
          MEDIA: bindings.r2({ name: `${APP_SLUG}-local` }),
        },
        name: `${APP_SLUG}-${MODE.DEVELOPMENT}`,
      }
    }
    case MODE.TEST: {
      return {
        ...settings(),
        entrypoint: TEST_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          AFFONSO_PROGRAM_ID: bindings.text<string>("e2e-affonso-program"),
          ANALYTICS: bindings.analyticsEngineDataset({ name: PAGE_VIEWS_DATASET }),
          ASSETS: bindings.assets(),
          BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles-test` }),
          CACHE: bindings.kv({ id: "613f7066cba24ef7b8edcdf33514a054" }),
          CLOUDFLARE_ANALYTICS_TOKEN: bindings.secret(),
          DB: bindings.d1({ id: "8733d6d3-2975-4160-b513-e8dd0c842475", name: `${APP_SLUG}_test` }),
          GITHUB_APP_ID: bindings.secret(),
          GITHUB_APP_INSTALLATION_ID: bindings.secret(),
          GITHUB_APP_PRIVATE_KEY: bindings.secret(),
          MEDIA: bindings.r2({ name: `${APP_SLUG}-test` }),
        },
        name: `${APP_SLUG}-${MODE.TEST}`,
      }
    }
    case MODE.PREVIEW: {
      return {
        ...settings(),
        domains: [DEPLOYED_HOSTS[MODE.PREVIEW]],
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          ANALYTICS: bindings.analyticsEngineDataset({ name: PAGE_VIEWS_DATASET }),
          ASSETS: bindings.assets(),
          BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles-preview` }),
          CACHE: bindings.kv({ id: "7c72cac1ea774231bb6d945d32fbd00f" }),
          DB: bindings.d1({ id: "1b7de265-e888-4fcf-8587-191850cd6438", name: "saasyland_com_preview" }),
          MEDIA: bindings.r2({ name: `${APP_SLUG}-preview` }),
        },
        name: PREVIEW_WORKER,
        previewUrls: true,
      }
    }
    case MODE.PRODUCTION: {
      return {
        ...settings(),
        domains: [DEPLOYED_HOSTS[MODE.PRODUCTION]],
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          AFFONSO_PROGRAM_ID: bindings.text<string>("cmwjkg1uy001r4nu3mhn05m85"),
          ANALYTICS: bindings.analyticsEngineDataset({ name: PAGE_VIEWS_DATASET }),
          ASSETS: bindings.assets(),
          BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles` }),
          CACHE: bindings.kv({ id: "f4722faebd594c06864cb1421b627431" }),
          DB: bindings.d1({ id: "1925697b-20a5-4f47-b62b-cf98f332a9e2", name: "saasyland_com_production" }),
          MEDIA: bindings.r2({ name: APP_SLUG }),
        },
        name: APP_SLUG,
      }
    }
    default: {
      throw unknownMode(mode)
    }
  }
})

export default defineConfig({ worker })
