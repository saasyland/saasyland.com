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
import type * as zod from "zod"

import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { bundleObjectKey, signBundle } from "~/src/modules/license/license.bundles"
import { LICENSE } from "~/src/modules/license/license.constants"
import { license } from "~/src/modules/license/license.schema"
import type { License } from "~/src/modules/license/license.types"
import { licenseZodSchemas } from "~/src/modules/license/license.zod"
import { clientAddress } from "~/src/modules/rate-limit/rate-limit.middleware"
import { countRequest, holdLock, rateLimitBatch } from "~/src/modules/rate-limit/rate-limit.server"
import type { RateLimit } from "~/src/modules/rate-limit/rate-limit.types"

import { sha256Hex } from "~/src/lib/crypto/hex"
import { loggableError, logger } from "~/src/lib/errors/logger"
import { attemptAsync, attemptExpected } from "~/src/lib/errors/result"

class LicenceRefusalError extends Error {
  public readonly answer: Api["error"]

  public constructor(answer: Api["error"]) {
    super(answer.code)
    this.name = "LicenceRefusalError"
    this.answer = answer
  }
}

const summary = ({ machinesUsed, tier }: Omit<Api["license"], "machineLimit">): Api["license"] => ({
  machineLimit: LICENSE.ACTIVATION_LIMITS[tier],
  machinesUsed,
  tier,
})

const machinesOf = ({
  credentials,
  licenseKey: { activations },
}: {
  readonly credentials: Api["credentials"]
  readonly licenseKey: models.LicenseKeyWithActivations
}): Api["machine"][] =>
  activations.map(({ created_at: createdAt, id, label, meta }) => {
    const { machine, ...details } = licenseZodSchemas.activationMeta.safeParse(meta).data ?? {}

    return { ...details, createdAt: new Date(createdAt).toISOString(), current: machine === credentials.machine, id, label }
  })

const holdsActivation = ({ activationId, machines }: { readonly activationId: string; readonly machines: Api["machine"][] }): boolean =>
  machines.some(({ current, id }) => current && id === activationId)

const bundleFile = ({ customMetadata, key, size }: R2Object): Pick<Api["bundleResponse"], "sha256" | "size"> => {
  const metadata = licenseZodSchemas.bundleMetadata.safeParse(customMetadata)

  if (metadata.success) {
    return { sha256: metadata.data[LICENSE.BUNDLE.METADATA.SHA256], size }
  }

  throw new Error(`${key} has no ${LICENSE.BUNDLE.METADATA.SHA256} digest in its custom metadata`, { cause: metadata.error })
}

const bodyTooLarge = (): LicenceRefusalError =>
  new LicenceRefusalError({
    code: API_ERROR.INVALID_REQUEST,
    issues: [{ message: `Larger than ${LICENSE.API.BODY_MAX_BYTES} bytes`, path: "body" }],
  })

const boundedRequest = async (request: Request): Promise<Request> => {
  const { body, headers, method, url } = request

  if (!body) {
    return request
  }

  if (Number(headers.get(HTTP.HEADER.CONTENT_LENGTH)) > LICENSE.API.BODY_MAX_BYTES) {
    throw bodyTooLarge()
  }

  const chunks: Uint8Array<ArrayBuffer>[] = []
  let size = 0
  for await (const chunk of body.pipeThrough(new TransformStream<Uint8Array, Uint8Array<ArrayBuffer>>())) {
    size += chunk.byteLength

    if (size > LICENSE.API.BODY_MAX_BYTES) {
      throw bodyTooLarge()
    }

    chunks.push(chunk)
  }

  return new Request(url, { body: new Blob(chunks), headers, method })
}

const rateLimited = ({ retryAfter }: RateLimit["decision"]): LicenceRefusalError =>
  new LicenceRefusalError({ code: API_ERROR.RATE_LIMITED, retryAfterSeconds: retryAfter })

const recordFirstUse = async ({
  row,
  use,
}: {
  readonly row: License["select"]
  readonly use: keyof Pick<License["select"], "activatedAt" | "deliveredAt">
}): Promise<void> => {
  if (row[use]) {
    return
  }

  await db
    .update(license)
    .set({ [use]: new Date() })
    .where(and(eq(license.id, row.id), isNull(license[use])))
}

const isUnknownToPolar = (error: Error): boolean => error instanceof errors.ResourceNotFound

const licencesOfRotatedKey = async (key: string): Promise<License["select"][]> => {
  const validated = await attemptExpected({
    expected: [{ matches: isUnknownToPolar, reason: API_ERROR.INVALID_LICENSE_KEY }],
    run: () => polar.licenseKeys.validate({ key, organization_id: env.POLAR_ORGANIZATION_ID }),
  })

  if (validated.ok) {
    return db.update(license).set({ key }).where(eq(license.polarLicenseKeyId, validated.value.id)).returning()
  }

  return []
}

const presentedKey = ({ headers }: Request) => apiZodSchemas.authorization.safeParse(headers.get(API_HEADER.AUTHORIZATION))

const licencesOfCaller = async (request: Request): Promise<License["select"][]> => {
  const address = {
    key: `${LICENSE.ADDRESS_RATE_LIMIT_PREFIX}${clientAddress(request.headers)}`,
    limit: RATE_LIMIT.REQUESTS_PER_ADDRESS,
    windowSeconds: RATE_LIMIT.PERIOD_SECONDS,
  }
  const key = presentedKey(request)

  if (!key.success) {
    const decision = await countRequest(address)

    throw decision.allowed ? new LicenceRefusalError({ code: API_ERROR.INVALID_LICENSE_KEY }) : rateLimited(decision)
  }

  const rateLimits = rateLimitBatch([
    address,
    {
      key: `${LICENSE.KEY.RATE_LIMIT_PREFIX}${await sha256Hex(key.data)}`,
      limit: RATE_LIMIT.REQUESTS_PER_LICENSE_KEY,
      windowSeconds: RATE_LIMIT.PERIOD_SECONDS,
    },
  ])
  const [rows, ...counters] = await db.batch([
    db.select().from(license).where(eq(license.key, key.data)).limit(1),
    ...rateLimits.statements,
  ])
  const decision = rateLimits.decision(counters)

  if (decision.allowed) {
    return rows
  }

  throw rateLimited(decision)
}

const activeLicence = async ({ key, rows }: { readonly key: string; readonly rows: License["select"][] }) => {
  const [row] = rows.length === 0 ? await licencesOfRotatedKey(key) : rows

  if (!row?.polarLicenseKeyId) {
    throw new LicenceRefusalError({ code: API_ERROR.INVALID_LICENSE_KEY })
  }

  if (row.status !== LICENSE.STATUS.ACTIVE) {
    throw new LicenceRefusalError({
      code: row.status === LICENSE.STATUS.REFUNDED ? API_ERROR.LICENSE_REFUNDED : API_ERROR.LICENSE_REVOKED,
    })
  }

  const licenseKey = await polar.licenseKeys.get(row.polarLicenseKeyId)

  if (licenseKey.status !== POLAR.LICENSE_KEY_STATUS.GRANTED) {
    throw new LicenceRefusalError({ code: API_ERROR.LICENSE_REVOKED })
  }

  if (licenseKey.key === key) {
    return { licenseKey, row }
  }

  await db.update(license).set({ key: licenseKey.key }).where(eq(license.polarLicenseKeyId, licenseKey.id))

  throw new LicenceRefusalError({ code: API_ERROR.INVALID_LICENSE_KEY })
}

const admit = async <Endpoint extends Api["endpoint"] & { readonly request: zod.ZodType }>({
  endpoint,
  params,
  request,
  rows,
}: {
  readonly endpoint: Endpoint
  readonly params: Readonly<Record<string, string | undefined>>
  readonly request: Request
  readonly rows: License["select"][]
}) => {
  const read = await readApiRequest<Endpoint["request"]>(endpoint, await boundedRequest(request), params)

  if (read.success) {
    const { credentials } = read
    const { licenseKey, row } = await activeLicence({ key: credentials.key, rows })

    return { credentials, input: read.request, licenseKey, machines: machinesOf({ credentials, licenseKey }), request, row }
  }

  throw new LicenceRefusalError(read.error)
}

const redactedFailure = ({ error, request }: { readonly error: Error; readonly request: Request }): string => {
  const failure = inspect(loggableError(error))
  const key = presentedKey(request)

  return key.success ? failure.replaceAll(key.data, LICENSE.KEY.REDACTED) : failure
}

const serviceUnavailable = (endpoint: Api["endpoint"]): Response =>
  apiErrorResponse<Api["errorCode"]>(endpoint, {
    code: API_ERROR.SERVICE_UNAVAILABLE,
    retryAfterSeconds: LICENSE.API.RETRY_AFTER_SECONDS,
  })

const licenseApiHandler =
  <Endpoint extends Api["endpoint"] & { readonly request: zod.ZodType }>({
    endpoint,
    operation,
  }: {
    readonly endpoint: Endpoint
    readonly operation: (admitted: Awaited<ReturnType<typeof admit<Endpoint>>>) => Promise<Response>
  }) =>
  async ({
    params,
    request,
  }: {
    readonly params: Readonly<Record<string, string | undefined>>
    readonly request: Request
  }): Promise<Response> => {
    const answered = await attemptAsync(async () =>
      operation(await admit({ endpoint, params, request, rows: await licencesOfCaller(request) })),
    )

    if (answered.ok) {
      return answered.value
    }

    if (answered.error instanceof LicenceRefusalError) {
      return apiErrorResponse<Api["errorCode"]>(endpoint, answered.error.answer)
    }

    logger.error({
      details: { method: endpoint.method, path: `${API_BASE_PATH}${endpoint.route}` },
      error: redactedFailure({ error: answered.error, request }),
      event: LOG_EVENT.LICENSE.API,
    })

    return serviceUnavailable(endpoint)
  }

const activateMachine = async ({
  credentials,
  input: { body },
  licenseKey,
  row,
}: Awaited<ReturnType<typeof admit<typeof API_ENDPOINT.ACTIVATE>>>): Promise<Response> => {
  const machines = machinesOf({ credentials, licenseKey: await polar.licenseKeys.get(licenseKey.id) })
  const current = machines.find((machine) => machine.current)

  if (current) {
    await recordFirstUse({ row, use: "activatedAt" })

    return apiResponse(API_ENDPOINT.ACTIVATE, HTTP_STATUS.OK, {
      activationId: current.id,
      license: summary({ machinesUsed: machines.length, tier: row.tier }),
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
    await recordFirstUse({ row, use: "activatedAt" })

    return apiResponse(API_ENDPOINT.ACTIVATE, HTTP_STATUS.CREATED, {
      activationId: activated.value.id,
      license: summary({ machinesUsed: machines.length + 1, tier: row.tier }),
    })
  }

  return apiErrorResponse(API_ENDPOINT.ACTIVATE, {
    code: activated.reason,
    license: summary({ machinesUsed: machines.length, tier: row.tier }),
    machines,
  })
}

export const licenseApiHandlers = {
  activate: licenseApiHandler({
    endpoint: API_ENDPOINT.ACTIVATE,

    operation: async (admitted) => {
      const activated = await holdLock({
        id: admitted.licenseKey.id,
        lock: LICENSE.ACTIVATION_LOCK,
        run: () => activateMachine(admitted),
      })

      return activated.ok ? activated.value : serviceUnavailable(API_ENDPOINT.ACTIVATE)
    },
  }),
  bundle: licenseApiHandler({
    endpoint: API_ENDPOINT.BUNDLE,

    operation: async ({ input: { body, params }, machines, request: { url }, row }) => {
      if (!holdsActivation({ activationId: params.activationId, machines })) {
        return apiErrorResponse(API_ENDPOINT.BUNDLE, { code: API_ERROR.ACTIVATION_NOT_FOUND })
      }

      const bundle = await env.BUNDLES.head(bundleObjectKey(body.version))

      if (bundle) {
        const file = bundleFile(bundle)
        const signed = await signBundle({ host: new URL(url).host, now: Date.now(), secret: env.AUTH_SECRET, version: body.version })
        await recordFirstUse({ row, use: "deliveredAt" })

        return apiResponse(API_ENDPOINT.BUNDLE, HTTP_STATUS.OK, { ...file, ...signed })
      }

      return apiErrorResponse(API_ENDPOINT.BUNDLE, { code: API_ERROR.VERSION_NOT_FOUND, version: body.version })
    },
  }),
  deactivate: licenseApiHandler({
    endpoint: API_ENDPOINT.DEACTIVATE,

    operation: async ({ credentials, input: { params }, machines, row: { tier } }) => {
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
          license: summary({ machinesUsed: machines.length - 1, tier }),
        })
      }

      return apiErrorResponse(API_ENDPOINT.DEACTIVATE, { code: deactivated.reason })
    },
  }),
  license: licenseApiHandler({
    endpoint: API_ENDPOINT.LICENSE,

    operation: ({ machines, row: { tier } }) =>
      Promise.resolve(
        apiResponse(API_ENDPOINT.LICENSE, HTTP_STATUS.OK, { license: summary({ machinesUsed: machines.length, tier }), machines }),
      ),
  }),

  unknown: (): Response =>
    apiErrorResponse(
      { errors: [API_ERROR.INVALID_REQUEST], route: "/$" },
      { code: API_ERROR.INVALID_REQUEST, issues: [{ message: "No endpoint of this API answers this method and path", path: "url" }] },
    ),

  validate: licenseApiHandler({
    endpoint: API_ENDPOINT.VALIDATE,

    operation: ({ input: { params }, machines, row: { tier } }) => {
      if (holdsActivation({ activationId: params.activationId, machines })) {
        return Promise.resolve(
          apiResponse(API_ENDPOINT.VALIDATE, HTTP_STATUS.OK, { license: summary({ machinesUsed: machines.length, tier }) }),
        )
      }

      return Promise.resolve(apiErrorResponse(API_ENDPOINT.VALIDATE, { code: API_ERROR.ACTIVATION_NOT_FOUND }))
    },
  }),
}
