import "@tanstack/react-start/server-only"

import { env } from "cloudflare:workers"

import { errors, type models } from "@polar-sh/sdk/2026-10"
import {
  API_BASE_PATH,
  API_ENDPOINT,
  API_ERROR,
  API_HEADER,
  type Api,
  HTTP_STATUS,
  RATE_LIMIT,
  apiErrorResponse,
  apiResponse,
  apiZodSchemas,
  readApiRequest,
} from "@saasyland/stack/api"
import { and, eq, isNull } from "drizzle-orm"
import { inspect } from "node:util"
import * as zod from "zod"

import { clientAddress } from "~/src/integrations/better-auth/auth.middleware"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_LICENSE_KEY_STATUS } from "~/src/integrations/polar/polar.constants"

import { CONTENT_LENGTH_HEADER } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { bundleObjectKey, signBundle } from "~/src/modules/license/license.bundles"
import {
  BUNDLE_METADATA,
  LICENSE_ACTIVATION_LIMITS,
  LICENSE_ACTIVATION_LOCK,
  LICENSE_API_BODY_MAX_BYTES,
  LICENSE_API_RETRY_AFTER_SECONDS,
  LICENSE_STATUS,
  type LicenseTier,
} from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { type RateLimitDecision, type RateLimitInput, countRequest, rateLimitBatch } from "~/src/modules/rate-limit/rate-limit.limiter"
import { holdLock } from "~/src/modules/rate-limit/rate-limit.lock"

import { sha256Hex } from "~/src/lib/hex"
import { loggableError, logger } from "~/src/lib/logger"
import { attemptAsync, attemptExpected } from "~/src/lib/result"

const ONE_SLOT = 1
const ADDRESS_RATE_LIMIT_PREFIX = "cli:address:"
const LICENSE_KEY_RATE_LIMIT_PREFIX = "cli:key:"
const REDACTED_LICENSE_KEY = "[licence key]"

const SERVICE_UNAVAILABLE = { code: API_ERROR.SERVICE_UNAVAILABLE, retryAfterSeconds: LICENSE_API_RETRY_AFTER_SECONDS } as const

const BODY_TOO_LARGE = {
  code: API_ERROR.INVALID_REQUEST,
  issues: [{ message: `Larger than ${String(LICENSE_API_BODY_MAX_BYTES)} bytes`, path: "body" }],
} as const satisfies Api["error"]

const NO_ENDPOINT = {
  code: API_ERROR.INVALID_REQUEST,
  issues: [{ message: "No endpoint of this API answers this method and path", path: "url" }],
} as const satisfies Api["error"]

const UNKNOWN_ENDPOINT = { errors: [API_ERROR.INVALID_REQUEST], route: "/$" } as const

const declaredLengthSchema = zod.coerce.number().max(LICENSE_API_BODY_MAX_BYTES)

const REFUSED_STATUSES = {
  [LICENSE_STATUS.REFUNDED]: API_ERROR.LICENSE_REFUNDED,
  [LICENSE_STATUS.REVOKED]: API_ERROR.LICENSE_REVOKED,
} as const

const activationMetaSchema = API_ENDPOINT.ACTIVATE.request.shape.body
  .omit({ label: true })
  .extend({ machine: apiZodSchemas.machineId })
  .partial()

const bundleMetadataSchema = zod.object({ [BUNDLE_METADATA.SHA256]: apiZodSchemas.sha256 })

interface Endpoint<Schema extends zod.ZodType> {
  readonly errors: readonly Api["errorCode"][]
  readonly method: Api["httpMethod"]
  readonly request: Schema
  readonly route: string
}

interface ApiCall {
  readonly params: unknown
  readonly request: Request
}

interface Licence<Input> {
  readonly credentials: Api["credentials"]
  readonly input: Input
  readonly licenseKey: models.LicenseKeyWithActivations
  readonly records: Pick<License["select"], "activatedAt" | "deliveredAt">
  readonly tier: LicenseTier
}

type LicenceRow = Pick<License["select"], "activatedAt" | "deliveredAt" | "polarLicenseKeyId" | "status" | "tier">

interface FirstUse extends Pick<Licence<unknown>, "licenseKey" | "records"> {
  readonly use: keyof Licence<unknown>["records"]
}

class LicenceRefusalError extends Error {
  public readonly answer: Api["error"]

  public constructor(answer: Api["error"]) {
    super(answer.code)
    this.name = "LicenceRefusalError"
    this.answer = answer
  }
}

const summary = ({ machinesUsed, tier }: { readonly machinesUsed: number; readonly tier: LicenseTier }): Api["license"] => ({
  machineLimit: LICENSE_ACTIVATION_LIMITS[tier],
  machinesUsed,
  tier,
})

const machinesOf = ({
  licenseKeyWithActivations: { activations },
  machine,
}: {
  readonly licenseKeyWithActivations: models.LicenseKeyWithActivations
  readonly machine: Api["machineId"]
}): Api["machine"][] =>
  activations.map(({ created_at: createdAt, id, label, meta }) => {
    const { machine: activationMachine, ...details } = activationMetaSchema.safeParse(meta).data ?? {}

    return { ...details, createdAt: new Date(createdAt).toISOString(), current: activationMachine === machine, id, label }
  })

const holdsActivation = ({
  activationId,
  machines,
}: {
  readonly activationId: string
  readonly machines: readonly Api["machine"][]
}): boolean => machines.some(({ current, id }) => current && id === activationId)

const bundleFile = ({ customMetadata, key, size }: R2Object): Pick<Api["bundleResponse"], "sha256" | "size"> => {
  const metadata = bundleMetadataSchema.safeParse(customMetadata)

  if (metadata.success) {
    return { sha256: metadata.data[BUNDLE_METADATA.SHA256], size }
  }

  throw new Error(`${key} has no ${BUNDLE_METADATA.SHA256} digest in its custom metadata`, { cause: metadata.error })
}

const readWithinLimit = async ({
  body,
  request: { headers, method, url },
}: {
  readonly body: ReadableStream
  readonly request: Request
}): Promise<Request> => {
  let size = 0
  const counted = new TransformStream<Uint8Array, Uint8Array>({
    transform: (chunk, controller) => {
      size += chunk.byteLength

      if (size > LICENSE_API_BODY_MAX_BYTES) {
        controller.terminate()

        return
      }

      controller.enqueue(chunk)
    },
  })
  const text = await new Response(body.pipeThrough(counted)).text()

  if (size > LICENSE_API_BODY_MAX_BYTES) {
    throw new LicenceRefusalError(BODY_TOO_LARGE)
  }

  return new Request(url, { body: text, headers, method })
}

const boundedRequest = async (request: Request): Promise<Request> => {
  if (!request.body) {
    return request
  }

  if (declaredLengthSchema.safeParse(request.headers.get(CONTENT_LENGTH_HEADER)).success) {
    return readWithinLimit({ body: request.body, request })
  }

  throw new LicenceRefusalError(BODY_TOO_LARGE)
}

const readRequest = async <Schema extends zod.ZodType>({
  apiCall: { params, request },
  endpoint,
}: {
  readonly apiCall: ApiCall
  readonly endpoint: Endpoint<Schema>
}) => {
  const read = await readApiRequest(endpoint, await boundedRequest(request), params)

  if (read.success) {
    return read
  }

  throw new LicenceRefusalError(read.error)
}

const perPeriod = ({ key, limit }: { readonly key: string; readonly limit: number }): RateLimitInput => ({
  key,
  limit,
  windowSeconds: RATE_LIMIT.PERIOD_SECONDS,
})

const rateLimited = ({ retryAfter }: RateLimitDecision): Api["error"] => ({ code: API_ERROR.RATE_LIMITED, retryAfterSeconds: retryAfter })

const recordFirstUse = async ({ licenseKey, records, use }: FirstUse): Promise<void> => {
  if (records[use]) {
    return
  }

  await db
    .update(license)
    .set({ [use]: new Date() })
    .where(and(eq(license.polarLicenseKeyId, licenseKey.id), isNull(license[use])))
}

const LICENCE_COLUMNS = {
  activatedAt: license.activatedAt,
  deliveredAt: license.deliveredAt,
  polarLicenseKeyId: license.polarLicenseKeyId,
  status: license.status,
  tier: license.tier,
}

const isUnknownToPolar = (error: Error): boolean => error instanceof errors.ResourceNotFound

const licencesOfRotatedKey = async (key: string): Promise<LicenceRow[]> => {
  const validated = await attemptExpected({
    expected: [{ matches: isUnknownToPolar, reason: API_ERROR.INVALID_LICENSE_KEY }],
    run: () => polar.licenseKeys.validate({ key, organization_id: env.POLAR_ORGANIZATION_ID }),
  })

  if (validated.ok) {
    return db.update(license).set({ key }).where(eq(license.polarLicenseKeyId, validated.value.id)).returning(LICENCE_COLUMNS)
  }

  return []
}

const presentedKey = ({ headers }: Request) => apiZodSchemas.authorization.safeParse(headers.get(API_HEADER.AUTHORIZATION))

const countAndFindLicense = async ({ address, key }: { readonly address: RateLimitInput; readonly key: string }) => {
  const rateLimits = rateLimitBatch([
    address,
    perPeriod({ key: `${LICENSE_KEY_RATE_LIMIT_PREFIX}${await sha256Hex(key)}`, limit: RATE_LIMIT.REQUESTS_PER_LICENSE_KEY }),
  ])
  const [rows, ...counters] = await db.batch([
    db.select(LICENCE_COLUMNS).from(license).where(eq(license.key, key)).limit(1),
    ...rateLimits.statements,
  ])

  return { decision: rateLimits.decision(counters), rows }
}

const admitLicence = async <Input>({
  key,
  read,
  rows,
}: {
  readonly key: string
  readonly read: { readonly credentials: Api["credentials"]; readonly request: Input }
  readonly rows: readonly LicenceRow[]
}): Promise<Licence<Input>> => {
  const [row] = rows.length > 0 ? rows : await licencesOfRotatedKey(key)

  if (typeof row?.polarLicenseKeyId !== "string") {
    throw new LicenceRefusalError({ code: API_ERROR.INVALID_LICENSE_KEY })
  }

  if (row.status !== LICENSE_STATUS.ACTIVE) {
    throw new LicenceRefusalError({ code: REFUSED_STATUSES[row.status] })
  }

  const licenseKey = await polar.licenseKeys.get(row.polarLicenseKeyId)

  if (licenseKey.status !== POLAR_LICENSE_KEY_STATUS.GRANTED) {
    throw new LicenceRefusalError({ code: API_ERROR.LICENSE_REVOKED })
  }

  if (licenseKey.key === key) {
    return {
      credentials: read.credentials,
      input: read.request,
      licenseKey,
      records: { activatedAt: row.activatedAt, deliveredAt: row.deliveredAt },
      tier: row.tier,
    }
  }

  await db.update(license).set({ key: licenseKey.key }).where(eq(license.polarLicenseKeyId, licenseKey.id))

  throw new LicenceRefusalError({ code: API_ERROR.INVALID_LICENSE_KEY })
}

const admit = async <Schema extends zod.ZodType>({
  apiCall: { params, request },
  endpoint,
}: {
  readonly apiCall: ApiCall
  readonly endpoint: Endpoint<Schema>
}): Promise<Licence<zod.output<Schema>>> => {
  const address = perPeriod({
    key: `${ADDRESS_RATE_LIMIT_PREFIX}${clientAddress(request.headers)}`,
    limit: RATE_LIMIT.REQUESTS_PER_ADDRESS,
  })
  const key = presentedKey(request)

  if (!key.success) {
    const decision = await countRequest(address)

    throw new LicenceRefusalError(decision.allowed ? { code: API_ERROR.INVALID_LICENSE_KEY } : rateLimited(decision))
  }

  const { decision, rows } = await countAndFindLicense({ address, key: key.data })

  if (decision.allowed) {
    return admitLicence({ key: key.data, read: await readRequest({ apiCall: { params, request }, endpoint }), rows })
  }

  throw new LicenceRefusalError(rateLimited(decision))
}

const redactedFailure = ({ error, request }: { readonly error: Error; readonly request: Request }): string => {
  const failure = inspect(loggableError(error))
  const key = presentedKey(request)

  return key.success ? failure.replaceAll(key.data, REDACTED_LICENSE_KEY) : failure
}

const serve = async <Schema extends zod.ZodType>({
  call,
  endpoint,
  operation,
}: {
  readonly call: ApiCall
  readonly endpoint: Endpoint<Schema>
  readonly operation: (licence: Licence<zod.output<Schema>>) => Promise<Response>
}): Promise<Response> => {
  const answered = await attemptAsync(async () => operation(await admit({ apiCall: call, endpoint })))

  if (answered.ok) {
    return answered.value
  }

  if (answered.error instanceof LicenceRefusalError) {
    return apiErrorResponse(endpoint, answered.error.answer)
  }

  logger.error({
    details: { method: endpoint.method, path: `${API_BASE_PATH}${endpoint.route}` },
    error: redactedFailure({ error: answered.error, request: call.request }),
    event: LOG_EVENT.LICENSE.API,
  })

  return apiErrorResponse(endpoint, SERVICE_UNAVAILABLE)
}

const activateMachine = async ({
  credentials,
  input: { body },
  licenseKey,
  records,
  tier,
}: Licence<zod.output<typeof API_ENDPOINT.ACTIVATE.request>>): Promise<Response> => {
  const machines = machinesOf({ licenseKeyWithActivations: licenseKey, machine: credentials.machine })
  const current = machines.find((machine) => machine.current)

  if (current) {
    await recordFirstUse({ licenseKey, records, use: "activatedAt" })

    return apiResponse(API_ENDPOINT.ACTIVATE, HTTP_STATUS.OK, {
      activationId: current.id,
      license: summary({ machinesUsed: machines.length, tier }),
    })
  }

  const { label, ...details } = body

  const activated = await attemptExpected({
    expected: [{ matches: (error) => error instanceof errors.NotPermitted, reason: API_ERROR.ACTIVATION_LIMIT_REACHED }],

    run: () =>
      polar.licenseKeys.activate({
        conditions: { machine: credentials.machine },
        key: credentials.key,
        label,
        meta: { ...details, machine: credentials.machine },
        organization_id: env.POLAR_ORGANIZATION_ID,
      }),
  })

  if (activated.ok) {
    await recordFirstUse({ licenseKey, records, use: "activatedAt" })

    return apiResponse(API_ENDPOINT.ACTIVATE, HTTP_STATUS.CREATED, {
      activationId: activated.value.id,
      license: summary({ machinesUsed: machines.length + ONE_SLOT, tier }),
    })
  }

  return apiErrorResponse(API_ENDPOINT.ACTIVATE, {
    code: activated.reason,
    license: summary({ machinesUsed: machines.length, tier }),
    machines,
  })
}

export const licenseApiHandlers = {
  activate: (call: ApiCall): Promise<Response> =>
    serve({
      call,
      endpoint: API_ENDPOINT.ACTIVATE,

      operation: async (licence) => {
        const activated = await holdLock({
          id: licence.licenseKey.id,
          lock: LICENSE_ACTIVATION_LOCK,
          run: async () => activateMachine({ ...licence, licenseKey: await polar.licenseKeys.get(licence.licenseKey.id) }),
        })

        return activated.ok ? activated.value : apiErrorResponse(API_ENDPOINT.ACTIVATE, SERVICE_UNAVAILABLE)
      },
    }),

  bundle: (call: ApiCall): Promise<Response> =>
    serve({
      call,
      endpoint: API_ENDPOINT.BUNDLE,

      operation: async ({ credentials, input: { body, params }, licenseKey, records }) => {
        if (
          !holdsActivation({
            activationId: params.activationId,
            machines: machinesOf({ licenseKeyWithActivations: licenseKey, machine: credentials.machine }),
          })
        ) {
          return apiErrorResponse(API_ENDPOINT.BUNDLE, { code: API_ERROR.ACTIVATION_NOT_FOUND })
        }

        const bundle = await env.BUNDLES.head(bundleObjectKey(body.version))

        if (bundle) {
          const file = bundleFile(bundle)

          const signed = await signBundle({
            host: new URL(call.request.url).host,
            now: Date.now(),
            secret: env.AUTH_SECRET,
            version: body.version,
          })
          await recordFirstUse({ licenseKey, records, use: "deliveredAt" })

          return apiResponse(API_ENDPOINT.BUNDLE, HTTP_STATUS.OK, { ...file, ...signed })
        }

        return apiErrorResponse(API_ENDPOINT.BUNDLE, { code: API_ERROR.VERSION_NOT_FOUND, version: body.version })
      },
    }),

  deactivate: (call: ApiCall): Promise<Response> =>
    serve({
      call,
      endpoint: API_ENDPOINT.DEACTIVATE,

      operation: async ({ credentials, input: { params }, licenseKey, tier }) => {
        const deactivated = await attemptExpected({
          expected: [{ matches: isUnknownToPolar, reason: API_ERROR.ACTIVATION_NOT_FOUND }],

          run: () =>
            polar.licenseKeys.deactivate({
              activation_id: params.activationId,
              key: credentials.key,
              organization_id: env.POLAR_ORGANIZATION_ID,
            }),
        })

        if (deactivated.ok) {
          return apiResponse(API_ENDPOINT.DEACTIVATE, HTTP_STATUS.OK, {
            license: summary({ machinesUsed: licenseKey.activations.length - ONE_SLOT, tier }),
          })
        }

        return apiErrorResponse(API_ENDPOINT.DEACTIVATE, { code: deactivated.reason })
      },
    }),

  license: (call: ApiCall): Promise<Response> =>
    serve({
      call,
      endpoint: API_ENDPOINT.LICENSE,

      operation: ({ credentials, licenseKey, tier }) =>
        Promise.resolve(
          apiResponse(API_ENDPOINT.LICENSE, HTTP_STATUS.OK, {
            license: summary({ machinesUsed: licenseKey.activations.length, tier }),
            machines: machinesOf({ licenseKeyWithActivations: licenseKey, machine: credentials.machine }),
          }),
        ),
    }),

  unknown: (): Response => apiErrorResponse(UNKNOWN_ENDPOINT, NO_ENDPOINT),

  validate: (call: ApiCall): Promise<Response> =>
    serve({
      call,
      endpoint: API_ENDPOINT.VALIDATE,

      operation: ({ credentials, input: { params }, licenseKey, tier }) => {
        const machines = machinesOf({ licenseKeyWithActivations: licenseKey, machine: credentials.machine })

        if (holdsActivation({ activationId: params.activationId, machines })) {
          return Promise.resolve(
            apiResponse(API_ENDPOINT.VALIDATE, HTTP_STATUS.OK, { license: summary({ machinesUsed: machines.length, tier }) }),
          )
        }

        return Promise.resolve(apiErrorResponse(API_ENDPOINT.VALIDATE, { code: API_ERROR.ACTIVATION_NOT_FOUND }))
      },
    }),
}
