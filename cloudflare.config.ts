import { type WorkerConfig, bindings, defineConfig, defineWorker, triggers } from "cf/config"

import { STAR_COUNT_REFRESH_SCHEDULE } from "./src/data/repository-stars.ts"
import { ANALYTICS_DATASET } from "./src/integrations/cloudflare/analytics-engine.constants.ts"
import { DEPLOYED_HOSTS, ENVIRONMENT, PREVIEW_WORKER } from "./src/modules/_core/constants/api.ts"
import { APP_SLUG } from "./src/presentation/branding/index.ts"

const COMPATIBILITY_DATE = "2026-12-01"
const SERVER_ENTRYPOINT = "./src/server.ts"
const TEST_ENTRYPOINT = "./src/platform/testing/worker.ts"
const TRACES_HEAD_SAMPLING_RATE = 0.1

const settings = () =>
  ({
    assets: { htmlHandling: "none", runWorkerFirst: ["/*.html"] },
    compatibilityDate: COMPATIBILITY_DATE,
    observability: { enabled: true, issues: { enabled: true }, traces: { enabled: true, headSamplingRate: TRACES_HEAD_SAMPLING_RATE } },
    triggers: [triggers.scheduled({ schedule: STAR_COUNT_REFRESH_SCHEDULE })],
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
  new Error(`cloudflare.config.ts has no Worker for the ${mode} mode; pass --mode ${Object.values(ENVIRONMENT).join(", --mode ")}.`)

export const worker = defineWorker(({ mode }) => {
  if (mode === undefined) {
    throw unknownMode("unnamed")
  }

  switch (mode) {
    case ENVIRONMENT.DEVELOPMENT: {
      return {
        ...settings(),
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_DATASET }),
          ASSETS: bindings.assets(),
          BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles-local` }),
          CACHE: bindings.kv({ id: "c33cb78457df461da5a1694d0a2bbefb" }),
          DB: bindings.d1({ id: "8440eb0a-4d68-4ec3-9774-94abae3fa4a5", name: `${APP_SLUG}_local` }),
          MEDIA: bindings.r2({ name: `${APP_SLUG}-local` }),
        },
        name: `${APP_SLUG}-${ENVIRONMENT.DEVELOPMENT}`,
      }
    }
    case ENVIRONMENT.TEST: {
      return {
        ...settings(),
        entrypoint: TEST_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          AFFONSO_PROGRAM_ID: bindings.text<string>("e2e-affonso-program"),
          ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_DATASET }),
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
        name: `${APP_SLUG}-${ENVIRONMENT.TEST}`,
      }
    }
    case ENVIRONMENT.PREVIEW: {
      return {
        ...settings(),
        domains: [DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]],
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_DATASET }),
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
    case ENVIRONMENT.PRODUCTION: {
      return {
        ...settings(),
        domains: [DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]],
        entrypoint: SERVER_ENTRYPOINT,
        env: {
          ...applicationSecrets(),
          AFFONSO_PROGRAM_ID: bindings.text<string>("cmwjkg1uy001r4nu3mhn05m85"),
          ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_DATASET }),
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
