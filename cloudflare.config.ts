import { type WorkerConfig, bindings, defineConfig, defineWorker, triggers } from "cf/config"

import { ANALYTICS_ENGINE } from "./src/integrations/cloudflare-analytics-engine/analytics-engine.constants.ts"
import { WORKERS } from "./src/integrations/cloudflare-workers/workers.constants.ts"
import { ENVIRONMENT } from "./src/modules/_core/constants/environment.ts"
import { SCHEDULE } from "./src/modules/_core/constants/schedule.ts"
import type { Environment } from "./src/modules/_core/types/environment.ts"

const SETTINGS = {
  assets: { htmlHandling: "none", runWorkerFirst: ["/*.html"] },
  compatibilityDate: WORKERS.COMPATIBILITY_DATE,
  observability: {
    enabled: true,
    issues: { enabled: true },
    redactQueryString: true,
    traces: { enabled: true, headSamplingRate: WORKERS.TRACES_SAMPLING_RATE },
  },
  triggers: [triggers.scheduled({ schedule: SCHEDULE.REFRESH.CRON })],
} satisfies Partial<WorkerConfig>

const bindingsOf = (environment: Environment["name"]) => {
  const { BUCKET, CACHE_ID, DATABASE } = WORKERS.RESOURCES[environment]

  return {
    ANALYTICS: bindings.analyticsEngineDataset({ name: ANALYTICS_ENGINE.DATASET }),
    ASSETS: bindings.assets(),
    AUTH_GITHUB_CLIENT_ID: bindings.secret(),
    AUTH_GITHUB_CLIENT_SECRET: bindings.secret(),
    AUTH_GOOGLE_CLIENT_ID: bindings.secret(),
    AUTH_GOOGLE_CLIENT_SECRET: bindings.secret(),
    AUTH_SECRET: bindings.secret(),
    BUNDLES: bindings.r2({ name: BUCKET.BUNDLES }),
    CACHE: bindings.kv({ id: CACHE_ID }),
    CLOUDFLARE_ACCOUNT_ID: bindings.secret(),
    DB: bindings.d1({ id: DATABASE.ID, name: DATABASE.NAME }),
    MEDIA: bindings.r2({ name: BUCKET.MEDIA }),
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
}

const WORKER_BY_ENVIRONMENT = {
  [ENVIRONMENT.NAME.DEVELOPMENT]: {
    entrypoint: WORKERS.ENTRYPOINT.SERVER,
    env: bindingsOf(ENVIRONMENT.NAME.DEVELOPMENT),
    name: WORKERS.NAME[ENVIRONMENT.NAME.DEVELOPMENT],
  },
  [ENVIRONMENT.NAME.PREVIEW]: {
    domains: [ENVIRONMENT.DEPLOYED_HOSTS[ENVIRONMENT.NAME.PREVIEW]],
    entrypoint: WORKERS.ENTRYPOINT.SERVER,
    env: bindingsOf(ENVIRONMENT.NAME.PREVIEW),
    name: WORKERS.NAME[ENVIRONMENT.NAME.PREVIEW],
    previewUrls: true,
  },
  [ENVIRONMENT.NAME.PRODUCTION]: {
    domains: [ENVIRONMENT.DEPLOYED_HOSTS[ENVIRONMENT.NAME.PRODUCTION]],
    entrypoint: WORKERS.ENTRYPOINT.SERVER,
    env: {
      ...bindingsOf(ENVIRONMENT.NAME.PRODUCTION),
      AFFONSO_PROGRAM_ID: bindings.text<string>(WORKERS.AFFONSO_PROGRAM_ID[ENVIRONMENT.NAME.PRODUCTION]),
    },
    name: WORKERS.NAME[ENVIRONMENT.NAME.PRODUCTION],
  },
  [ENVIRONMENT.NAME.TEST]: {
    entrypoint: WORKERS.ENTRYPOINT.TEST,
    env: {
      ...bindingsOf(ENVIRONMENT.NAME.TEST),
      AFFONSO_PROGRAM_ID: bindings.text<string>(WORKERS.AFFONSO_PROGRAM_ID[ENVIRONMENT.NAME.TEST]),
      CLOUDFLARE_ANALYTICS_TOKEN: bindings.secret(),
      GITHUB_APP_ID: bindings.secret(),
      GITHUB_APP_INSTALLATION_ID: bindings.secret(),
      GITHUB_APP_PRIVATE_KEY: bindings.secret(),
    },
    name: WORKERS.NAME[ENVIRONMENT.NAME.TEST],
  },
} satisfies Record<Environment["name"], Partial<WorkerConfig>>

const WORKER_BY_MODE = new Map<string | undefined, (typeof WORKER_BY_ENVIRONMENT)[Environment["name"]]>(
  Object.entries(WORKER_BY_ENVIRONMENT),
)

export const worker = defineWorker(({ mode }) => {
  const selected = WORKER_BY_MODE.get(mode)

  if (selected) {
    return { ...SETTINGS, ...selected }
  }

  throw new Error(`cloudflare.config.ts has no Worker for --mode ${mode}; pass --mode ${[...WORKER_BY_MODE.keys()].join(", --mode ")}.`)
})

export default defineConfig({ worker })
