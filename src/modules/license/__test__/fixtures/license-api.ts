import { env } from "cloudflare:workers"

import type { models } from "@polar-sh/sdk/2026-10"
import { STACK_DEFAULTS } from "@saasyland/stack"
import {
  ACTIVATION_KIND,
  API_BASE_PATH,
  API_ENDPOINT,
  API_ERROR,
  API_HEADER,
  AUTHORIZATION_SCHEME,
  type Api,
  PLATFORM,
  apiRequest,
  ciRepository,
  deriveMachineId,
  readApiResponse,
} from "@saasyland/stack/api"
import { eq, getTableName, sql } from "drizzle-orm"
import type { AnySQLiteColumn } from "drizzle-orm/sqlite-core"
import { type MockInstance, assert, expect, onTestFinished, vi } from "vite-plus/test"
import type * as zod from "zod"

import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { createPolarOrder, grantPolarLicenseKey, polarLicenseKeyOf } from "~/src/platform/testing/mocks/polar"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { licenseApiHandlers } from "~/src/modules/license/license.api"
import {
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_API_RETRY_AFTER_SECONDS,
  LICENSE_TIER,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"
import { licenseWebhookHandlers } from "~/src/modules/license/license.webhooks"
import { user } from "~/src/modules/user/user.schema"

export const ADDRESS = "203.0.113.10"
export const OTHER_ADDRESS = "203.0.113.20"
export const CLI_VERSION = "0.1.0"
export const NEWER_CLI_VERSION = "0.2.0"
export const UNKNOWN_KEY = "SAASYLAND-00000000-0000-4000-8000-000000000000"
export const NOW = new Date("2026-11-14T10:00:00.000Z")
export const RECORD_OUTAGE = "D1_ERROR: the licence records cannot be written"
const LICENSE_UPDATE = new RegExp(`^update "${getTableName(license)}" set `, "iu")
const GITHUB_ENVIRONMENT = {
  GITHUB_REPOSITORY: "saasyland/app",
  GITHUB_REPOSITORY_ID: "873621045",
  GITHUB_SERVER_URL: "https://github.com",
}

const repository = ciRepository(GITHUB_ENVIRONMENT)
assert(repository)

export const STUDIO = await deriveMachineId(ACTIVATION_KIND.MACHINE, ["4c4c4544-0042-3510-8052-b4c04f4e3332"])
export const LAPTOP = await deriveMachineId(ACTIVATION_KIND.MACHINE, ["0f8a3c51d2e94b7c9a6d5e4f3b2c1a09"])
export const CI = await deriveMachineId(ACTIVATION_KIND.CI, repository.identity)

export const STUDIO_ACTIVATION = {
  body: { cliVersion: CLI_VERSION, kind: ACTIVATION_KIND.MACHINE, label: "studio-mac", platform: PLATFORM.MACOS },
} satisfies Api["activateRequest"]
export const LAPTOP_ACTIVATION = {
  body: { ...STUDIO_ACTIVATION.body, label: "work-laptop", platform: PLATFORM.WINDOWS },
} satisfies Api["activateRequest"]
export const CI_ACTIVATION = {
  body: { cliVersion: CLI_VERSION, kind: ACTIVATION_KIND.CI, label: `GitHub Actions ${repository.name}`, platform: PLATFORM.LINUX },
} satisfies Api["activateRequest"]

export const BUNDLE_REQUEST = { answers: STACK_DEFAULTS, version: CLI_VERSION } satisfies Api["bundleRequest"]["body"]

export interface Buyer {
  readonly grant: models.BenefitGrantLicenseKeysWebhook
  readonly key: string
  readonly order: models.Order
}

export interface Credentials {
  readonly address?: string
  readonly key: string
  readonly machine: string
}

interface ApiCall {
  readonly params: unknown
  readonly request: Request
}

export const buy = async (tier: LicenseTier = LICENSE_TIER.CORE): Promise<Buyer> => {
  const userId = crypto.randomUUID()
  await db.insert(user).values({ email: `${userId}@example.test`, id: userId, name: "Buyer" })
  const order = createPolarOrder({ externalCustomerId: userId, productId: POLAR_PRODUCT_IDS[tier] })
  await licenseWebhookHandlers.onOrderPaid({ data: order })
  const grant = grantPolarLicenseKey({ order })
  await licenseWebhookHandlers.onBenefitGrantCreated({ data: grant })

  return { grant, key: polarLicenseKeyOf(grant).key, order }
}

const connect = ({
  build,
  credentials: { address = ADDRESS, key, machine },
}: {
  readonly build: (connection: Api["connection"]) => Request
  readonly credentials: Credentials
}): Request => {
  const request = build({ credentials: { key, machine }, origin: TEST_APP_URL })
  const headers = new Headers(request.headers)
  headers.set(IP_ADDRESS_HEADER, address)

  return new Request(request, { headers })
}

export const exchange = async <Schema extends zod.ZodType>({
  endpoint,
  handler,
  request,
}: {
  readonly endpoint: {
    readonly errors: readonly Api["errorCode"][]
    readonly response: Schema
    readonly route: string
    readonly statuses: readonly number[]
  }
  readonly handler: (call: ApiCall) => Promise<Response>
  readonly request: Request
}) => {
  const params = new URLPattern({ pathname: `${API_BASE_PATH}${endpoint.route}` }).exec(request.url)?.pathname.groups
  const response = await handler({ params, request })

  return { headers: response.headers, result: await readApiResponse(endpoint, response) }
}

export const getLicense = (credentials: Credentials) =>
  exchange({
    endpoint: API_ENDPOINT.LICENSE,
    handler: licenseApiHandlers.license,
    request: connect({ build: (connection) => apiRequest(API_ENDPOINT.LICENSE, {}, connection), credentials }),
  })

export const activate = ({
  credentials,
  input = STUDIO_ACTIVATION,
}: {
  readonly credentials: Credentials
  readonly input?: Api["activateRequest"]
}) =>
  exchange({
    endpoint: API_ENDPOINT.ACTIVATE,
    handler: licenseApiHandlers.activate,
    request: connect({ build: (connection) => apiRequest(API_ENDPOINT.ACTIVATE, input, connection), credentials }),
  })

export const validate = ({ activationId, credentials }: { readonly activationId: string; readonly credentials: Credentials }) =>
  exchange({
    endpoint: API_ENDPOINT.VALIDATE,
    handler: licenseApiHandlers.validate,
    request: connect({
      build: (connection) => apiRequest(API_ENDPOINT.VALIDATE, { params: { activationId } }, connection),
      credentials,
    }),
  })

export const requestBundle = ({
  activationId,
  body = BUNDLE_REQUEST,
  credentials,
}: {
  readonly activationId: string
  readonly body?: Api["bundleRequest"]["body"]
  readonly credentials: Credentials
}) =>
  exchange({
    endpoint: API_ENDPOINT.BUNDLE,
    handler: licenseApiHandlers.bundle,
    request: connect({
      build: (connection) => apiRequest(API_ENDPOINT.BUNDLE, { body, params: { activationId } }, connection),
      credentials,
    }),
  })

export const deactivate = ({ activationId, credentials }: { readonly activationId: string; readonly credentials: Credentials }) =>
  exchange({
    endpoint: API_ENDPOINT.DEACTIVATE,
    handler: licenseApiHandlers.deactivate,
    request: connect({
      build: (connection) => apiRequest(API_ENDPOINT.DEACTIVATE, { params: { activationId } }, connection),
      credentials,
    }),
  })

export const activated = async ({
  credentials,
  input = STUDIO_ACTIVATION,
}: {
  readonly credentials: Credentials
  readonly input?: Api["activateRequest"]
}): Promise<string> => {
  const { result } = await activate({ credentials, input })
  assert(result.success)

  return result.data.activationId
}

export const summary = ({ machinesUsed, tier }: { readonly machinesUsed: number; readonly tier: LicenseTier }): Api["license"] => ({
  machineLimit: LICENSE_ACTIVATION_LIMITS[tier],
  machinesUsed,
  tier,
})

export const ENDPOINT_CALLS = [
  { call: (credentials: Credentials) => getLicense(credentials), endpoint: API_ENDPOINT.LICENSE, name: "LICENSE" },
  { call: (credentials: Credentials) => activate({ credentials }), endpoint: API_ENDPOINT.ACTIVATE, name: "ACTIVATE" },
  {
    call: (credentials: Credentials) => validate({ activationId: crypto.randomUUID(), credentials }),
    endpoint: API_ENDPOINT.VALIDATE,
    name: "VALIDATE",
  },
  {
    call: (credentials: Credentials) => requestBundle({ activationId: crypto.randomUUID(), credentials }),
    endpoint: API_ENDPOINT.BUNDLE,
    name: "BUNDLE",
  },
  {
    call: (credentials: Credentials) => deactivate({ activationId: crypto.randomUUID(), credentials }),
    endpoint: API_ENDPOINT.DEACTIVATE,
    name: "DEACTIVATE",
  },
] as const

export const SERVICE_UNAVAILABLE = {
  failure: { code: API_ERROR.SERVICE_UNAVAILABLE, retryAfterSeconds: LICENSE_API_RETRY_AFTER_SECONDS },
  success: false,
}

export const expectServiceUnavailable = ({ headers, result }: { readonly headers: Headers; readonly result: unknown }): void => {
  expect(result).toStrictEqual(SERVICE_UNAVAILABLE)
  expect(headers.get(API_HEADER.RETRY_AFTER)).toBe(String(LICENSE_API_RETRY_AFTER_SECONDS))
}

export const consoleErrors = (): MockInstance<typeof console.error> => vi.spyOn(console, "error").mockReturnValue()

export const expectFailureLogged = ({
  errors,
  pick: { method, route },
  reason,
}: {
  readonly errors: MockInstance<typeof console.error>
  readonly pick: Pick<Api["endpoint"], "method" | "route">
  readonly reason: string
}): void => {
  expect(errors).toHaveBeenCalledExactlyOnceWith(
    { event: LOG_EVENT.LICENSE.API, method, path: `${API_BASE_PATH}${route}` },
    expect.stringContaining(reason),
  )
}

export const expectKeyNotLogged = ({
  errors,
  key,
}: {
  readonly errors: MockInstance<typeof console.error>
  readonly key: string
}): void => {
  expect(errors).not.toHaveBeenCalledWith(expect.anything(), expect.stringContaining(key))
}

export const expectInvalid = ({ paths = [], result }: { readonly paths?: string[]; readonly result: unknown }): void => {
  expect(result).toMatchObject({ failure: { code: API_ERROR.INVALID_REQUEST, issues: paths.map((path) => ({ path })) }, success: false })
}

export const rawRequest = ({ init, route }: { readonly init: RequestInit; readonly route: string }): Request =>
  new Request(new URL(`${API_BASE_PATH}${route}`, TEST_APP_URL), init)

export const signedHeaders = ({ key, machine }: { readonly key: string; readonly machine: string }): Record<string, string> => ({
  [API_HEADER.AUTHORIZATION]: `${AUTHORIZATION_SCHEME} ${key}`,
  [API_HEADER.MACHINE]: machine,
  [IP_ADDRESS_HEADER]: ADDRESS,
})

export const licenseRecords = async (key: string) => {
  const [records] = await db
    .select({ activatedAt: license.activatedAt, deliveredAt: license.deliveredAt })
    .from(license)
    .where(eq(license.key, key))
  assert(records)

  return records
}

export const watchLicenseUpdates = (): (() => string[]) => {
  const prepared = vi.spyOn(env.DB, "prepare")

  return () => prepared.mock.calls.map(([query]) => query).filter((query) => LICENSE_UPDATE.test(query))
}

export const refuseRecordWrites = async (column: AnySQLiteColumn): Promise<() => Promise<void>> => {
  const trigger = `refuse_${column.name}`
  const restore = async (): Promise<void> => {
    await db.run(sql.raw(`drop trigger if exists ${trigger}`))
  }
  await db.run(
    sql.raw(
      `create trigger ${trigger} before update of ${column.name} on ${getTableName(license)} begin select raise(abort, '${RECORD_OUTAGE}'); end`,
    ),
  )
  onTestFinished(restore)

  return restore
}
