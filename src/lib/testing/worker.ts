import { runScheduledTasks } from "~/src/integrations/cloudflare-workers/workers.scheduled-tasks"

import { HTTP } from "~/src/modules/_core/constants/http"
import { SCHEDULE } from "~/src/modules/_core/constants/schedule"

import { wrapD1 } from "~/src/lib/testing/d1-calls"
import { failTable, withFailingTable } from "~/src/lib/testing/failing-tables"
import { fetchFromProviders, resetProviderDoubles, servesProvider, takeProviderRefusals } from "~/src/lib/testing/mocks/providers"
import { timeD1Call, timeRequest, timeWait } from "~/src/lib/testing/request-timing"

import { AUTH_TEST_WORKER } from "~/e2e/data/auth.worker"
import { BILLING_ORDERS_TEST_WORKER } from "~/e2e/data/billing.orders.worker"
import { BILLING_TEST_WORKER } from "~/e2e/data/billing.worker"
import { COURSES_TEST_WORKER } from "~/e2e/data/courses.worker"
import { DEMO_TEST_WORKER } from "~/e2e/data/demo.worker"
import { LICENSE_TEST_WORKER } from "~/e2e/data/license.worker"
import { NEWSLETTER_TEST_WORKER } from "~/e2e/data/newsletter.worker"
import { PAYMENTS_TEST_WORKER } from "~/e2e/data/payments.worker"
import { POST_EDITOR_TEST_WORKER } from "~/e2e/data/post-editor.worker"
import { PRODUCTS_TEST_WORKER } from "~/e2e/data/products.worker"
import { RESEND_TEST_WORKER } from "~/e2e/data/resend.worker"
import { TEST_WORKER_KIND } from "~/e2e/data/worker"
import type { E2e } from "~/e2e/e2e.types"
import server from "~/src/server"

const ENTRIES: readonly E2e["workerEntry"][] = [
  ...AUTH_TEST_WORKER,
  ...BILLING_TEST_WORKER,
  ...BILLING_ORDERS_TEST_WORKER,
  ...COURSES_TEST_WORKER,
  ...DEMO_TEST_WORKER,
  ...LICENSE_TEST_WORKER,
  ...NEWSLETTER_TEST_WORKER,
  ...PAYMENTS_TEST_WORKER,
  ...POST_EDITOR_TEST_WORKER,
  ...PRODUCTS_TEST_WORKER,
  ...RESEND_TEST_WORKER,
]

const SETUPS = ENTRIES.filter((entry) => entry.kind === TEST_WORKER_KIND.SETUP)

const ENDPOINTS = new Map(
  ENTRIES.filter((entry) => entry.kind === TEST_WORKER_KIND.ENDPOINT).map((entry) => [`${HTTP.METHOD.GET} ${entry.path}`, entry]),
)

const fetchFromDouble = async (request: Request): Promise<Response> => {
  const response = await fetchFromProviders(request)
  for (const refusal of takeProviderRefusals()) {
    console.error(`[provider double] refused ${refusal}`)
  }

  return response
}

const timedFetch = (nativeFetch: typeof fetch): typeof fetch =>
  Object.assign(
    (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init)
      const { origin, pathname } = new URL(request.url)
      const detail = `${request.method} ${pathname}`
      if (servesProvider(request)) {
        return timeWait({ detail: `${detail} (double)`, label: origin, wait: () => fetchFromDouble(request) })
      }

      return timeWait({ detail, label: origin, wait: () => nativeFetch(request) })
    },
    { preconnect: nativeFetch.preconnect },
  )

const startApplication = async (env: Cloudflare.Env): Promise<void> => {
  wrapD1({ database: env.DB, wrap: timeD1Call })
  wrapD1({ database: env.DB, wrap: failTable })
  resetProviderDoubles()
  for (const entry of SETUPS) {
    entry.setup()
  }

  globalThis.fetch = timedFetch(globalThis.fetch)
  await runScheduledTasks(SCHEDULE.REFRESH.CRON)
}

let application: Promise<void> | null = null

export default {
  async fetch(request, env) {
    application ??= startApplication(env)
    await application
    const url = new URL(request.url)
    const label = `${request.method} ${url.pathname}`

    const endpoint = ENDPOINTS.get(label)
    if (endpoint) {
      return endpoint.respond({ env, url })
    }

    return timeRequest({
      handle: () => withFailingTable({ handle: () => server.fetch(request), request }),
      label,

      report: (line) => {
        console.error(line)
      },
    })
  },

  async scheduled(controller, env) {
    application ??= startApplication(env)
    await application
    await server.scheduled(controller)
  },
} satisfies ExportedHandler<Cloudflare.Env>
