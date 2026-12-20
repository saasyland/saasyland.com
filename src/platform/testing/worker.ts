import { failTables, withFailingTable } from "~/src/platform/testing/failing-tables"
import { timeD1, timeRequest, timeWait } from "~/src/platform/testing/request-timing"
import { SCHEDULED_TASKS } from "~/src/platform/worker/scheduled-tasks"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"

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
import { TEST_WORKER_KIND, type TestWorkerEntry } from "~/e2e/data/worker"
import type * as applicationModuleType from "~/src/server"

const ENTRIES: readonly TestWorkerEntry[] = [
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

let installation: Promise<void> | null = null
let applicationModule: Promise<typeof applicationModuleType> | null = null

const install = async (env: Cloudflare.Env): Promise<void> => {
  timeD1(env.DB)
  failTables(env.DB)
  const providers = await import("~/src/platform/testing/mocks/providers")
  providers.resetProviderDoubles()
  await Array.fromAsync(
    ENTRIES.filter((entry) => entry.kind === TEST_WORKER_KIND.SETUP),
    ({ setup }) => setup(),
  )

  const nativeFetch = globalThis.fetch
  globalThis.fetch = Object.assign(
    async (input: Parameters<typeof fetch>[0], init?: Parameters<typeof fetch>[1]) => {
      const request = new Request(input, init)
      const url = new URL(request.url)
      if (!providers.servesProvider(request)) {
        return timeWait({ detail: `${request.method} ${url.pathname}`, label: url.origin, wait: () => nativeFetch(request) })
      }

      const response = await timeWait({
        detail: `${request.method} ${url.pathname} (double)`,
        label: url.origin,
        wait: () => providers.fetchFromProviders(request),
      })
      for (const refusal of providers.takeProviderRefusals()) {
        console.error(`[provider double] refused ${refusal}`)
      }

      return response
    },
    { preconnect: nativeFetch.preconnect },
  )

  await Promise.all(SCHEDULED_TASKS.map(({ run }) => run()))
}

export default {
  async fetch(request, env) {
    installation ??= install(env)
    await installation

    const url = new URL(request.url)
    if (request.method === HTTP_METHOD.GET) {
      for (const entry of ENTRIES) {
        if (entry.kind === TEST_WORKER_KIND.ENDPOINT && entry.path === url.pathname) {
          return entry.respond({ env, url })
        }
      }
    }

    applicationModule ??= import("~/src/server")
    const { default: application } = await applicationModule

    return timeRequest({
      handle: () => withFailingTable({ handle: () => application.fetch(request, env), request }),
      label: `${request.method} ${url.pathname}`,

      report: (line) => {
        console.error(line)
      },
    })
  },

  async scheduled(controller, env) {
    installation ??= install(env)
    await installation

    applicationModule ??= import("~/src/server")
    const { default: application } = await applicationModule
    await application.scheduled(controller)
  },
} satisfies ExportedHandler<Cloudflare.Env>
