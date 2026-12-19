import { type WorkerConfig, bindings, defineConfig, defineWorker, triggers } from "cf/config"

import { STAR_COUNT_REFRESH_SCHEDULE } from "./src/data/repository-stars.ts"
import { ANALYTICS_DATASET } from "./src/integrations/cloudflare/analytics-engine.constants.ts"
import { DEPLOYED_HOSTS, ENVIRONMENT, PREVIEW_WORKER } from "./src/modules/_core/constants/api.ts"
import { APP_DOMAIN, APP_SLUG } from "./src/presentation/branding/index.ts"

const SERVER_ENTRYPOINT = "./src/server.ts"
const TEST_ENTRYPOINT = "./src/platform/testing/worker.ts"
const TRACES_HEAD_SAMPLING_RATE = 0.1
const DATABASE_PREFIX = APP_DOMAIN.replaceAll(".", "_")

const SETTINGS = {
  assets: { htmlHandling: "none", runWorkerFirst: ["/*.html"] },
  compatibilityDate: "2026-12-01",
  observability: { enabled: true, issues: { enabled: true }, traces: { enabled: true, headSamplingRate: TRACES_HEAD_SAMPLING_RATE } },
  triggers: [triggers.scheduled({ schedule: STAR_COUNT_REFRESH_SCHEDULE })],
} satisfies Partial<WorkerConfig>

const SECRETS = {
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
}

type Mode = (typeof ENVIRONMENT)[keyof typeof ENVIRONMENT]

const resources = ({
  bucketSuffix,
  cacheId,
  databaseId,
  mode,
}: {
  readonly bucketSuffix: string
  readonly cacheId: string
  readonly databaseId: string
  readonly mode: Mode
}) => ({
  ...SECRETS,
  ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_DATASET }),
  ASSETS: bindings.assets(),
  BUNDLES: bindings.r2({ name: `${APP_SLUG}-bundles${bucketSuffix}` }),
  CACHE: bindings.kv({ id: cacheId }),
  DB: bindings.d1({ id: databaseId, name: `${DATABASE_PREFIX}_${mode}` }),
  MEDIA: bindings.r2({ name: `${APP_SLUG}${bucketSuffix}` }),
})

const WORKERS = {
  [ENVIRONMENT.DEVELOPMENT]: {
    entrypoint: SERVER_ENTRYPOINT,
    env: resources({
      bucketSuffix: "-local",
      cacheId: "c33cb78457df461da5a1694d0a2bbefb",
      databaseId: "8440eb0a-4d68-4ec3-9774-94abae3fa4a5",
      mode: ENVIRONMENT.DEVELOPMENT,
    }),
    name: `${APP_SLUG}-${ENVIRONMENT.DEVELOPMENT}`,
  },
  [ENVIRONMENT.TEST]: {
    entrypoint: TEST_ENTRYPOINT,
    env: {
      ...resources({
        bucketSuffix: "-test",
        cacheId: "613f7066cba24ef7b8edcdf33514a054",
        databaseId: "8733d6d3-2975-4160-b513-e8dd0c842475",
        mode: ENVIRONMENT.TEST,
      }),
      AFFONSO_PROGRAM_ID: bindings.text<string>("e2e-affonso-program"),
      CLOUDFLARE_ANALYTICS_TOKEN: bindings.secret(),
      GITHUB_APP_ID: bindings.secret(),
      GITHUB_APP_INSTALLATION_ID: bindings.secret(),
      GITHUB_APP_PRIVATE_KEY: bindings.secret(),
    },
    name: `${APP_SLUG}-${ENVIRONMENT.TEST}`,
  },
  [ENVIRONMENT.PREVIEW]: {
    domains: [DEPLOYED_HOSTS[ENVIRONMENT.PREVIEW]],
    entrypoint: SERVER_ENTRYPOINT,
    env: resources({
      bucketSuffix: "-preview",
      cacheId: "7c72cac1ea774231bb6d945d32fbd00f",
      databaseId: "1b7de265-e888-4fcf-8587-191850cd6438",
      mode: ENVIRONMENT.PREVIEW,
    }),
    name: PREVIEW_WORKER,
    previewUrls: true,
  },
  [ENVIRONMENT.PRODUCTION]: {
    domains: [DEPLOYED_HOSTS[ENVIRONMENT.PRODUCTION]],
    entrypoint: SERVER_ENTRYPOINT,
    env: {
      ...resources({
        bucketSuffix: "",
        cacheId: "f4722faebd594c06864cb1421b627431",
        databaseId: "1925697b-20a5-4f47-b62b-cf98f332a9e2",
        mode: ENVIRONMENT.PRODUCTION,
      }),
      AFFONSO_PROGRAM_ID: bindings.text<string>("cmwjkg1uy001r4nu3mhn05m85"),
    },
    name: APP_SLUG,
  },
} satisfies Record<Mode, Partial<WorkerConfig>>

const WORKERS_BY_MODE = new Map<string | undefined, (typeof WORKERS)[Mode]>(Object.entries(WORKERS))

export const worker = defineWorker(({ mode }) => {
  const selected = WORKERS_BY_MODE.get(mode)

  if (selected === undefined) {
    throw new Error(
      `cloudflare.config.ts has no Worker for --mode ${String(mode)}; pass --mode ${[...WORKERS_BY_MODE.keys()].join(", --mode ")}.`,
    )
  }

  return { ...SETTINGS, ...selected }
})

export default defineConfig({ worker })
