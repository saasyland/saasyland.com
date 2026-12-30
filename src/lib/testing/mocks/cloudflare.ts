import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { DatabaseSync, type SQLInputValue } from "node:sqlite"

import { R2 } from "~/src/integrations/cloudflare-r2/r2.constants"
import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { VendorDouble } from "~/src/modules/_core/types/vendor-double"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { totalOf } from "~/src/lib/collections/total"
import { attempt } from "~/src/lib/errors/result"

const database = new DatabaseSync(":memory:")
const migrations = resolve("src/integrations/drizzle-orm/migrations")
for (const file of readdirSync(migrations)
  .filter((name) => name.endsWith(".sql"))
  .toSorted(codeUnitOrder)) {
  database.exec(readFileSync(resolve(migrations, file), "utf8"))
}

// https://developers.cloudflare.com/d1/platform/limits/
const D1_MAX_BOUND_PARAMETERS = 100

const bindWithinD1Limit = ({ parameters, query }: { readonly parameters: SQLInputValue[]; readonly query: string }) => {
  if (parameters.length > D1_MAX_BOUND_PARAMETERS) {
    throw new Error(`D1_ERROR: too many SQL variables: ${parameters.length} bound, D1 allows ${D1_MAX_BOUND_PARAMETERS}`)
  }

  return boundStatement({ query, values: parameters })
}

const boundStatement = ({ query, values }: { readonly query: string; readonly values: readonly SQLInputValue[] }) => ({
  all() {
    return Promise.resolve(this.execute())
  },

  bind: (...parameters: SQLInputValue[]) => bindWithinD1Limit({ parameters, query }),

  execute() {
    return { meta: { duration: 0 }, results: database.prepare(query).all(...values), success: true }
  },

  first(column?: string) {
    return Promise.try(() => {
      const row = database.prepare(query).get(...values)

      return (column ? row?.[column] : row) ?? null
    })
  },

  raw() {
    return Promise.try(() => {
      const statement = database.prepare(query)
      statement.setReturnArrays(true)

      return statement.all(...values)
    })
  },

  run() {
    return Promise.try(() => {
      const result = database.prepare(query).run(...values)

      return { meta: { changes: result.changes, duration: 0, last_row_id: result.lastInsertRowid }, results: [], success: true }
    })
  },
})

const cache = new Map<string, string>()
const analyticsDataPoints: AnalyticsEngineDataPoint[] = []
const pendingTasks = new Set<BackgroundTask>()

type BackgroundTask = Promise<object | null | void>

interface StoredObject {
  readonly body: Uint8Array<ArrayBuffer>
  readonly customMetadata: Record<string, string>
  readonly etag: string
}

interface UploadedPart {
  readonly body: Uint8Array<ArrayBuffer>
  readonly etag: string
}

interface PendingUpload {
  readonly key: string
  readonly parts: Map<number, UploadedPart>
}

const testBuckets = Object.entries(readWorker(ENVIRONMENT.NAME.TEST).env).flatMap(([binding, { type }]) =>
  type === WORKERS.BINDING_TYPE.R2 ? [binding] : [],
)

const buckets = new Map(testBuckets.map((binding) => [binding, new Map<string, StoredObject>()]))
const multipartUploads = new Map<string, PendingUpload>()

const bodyBytes = async (
  value: ArrayBuffer | ArrayBufferView | Blob | ReadableStream | string | null,
): Promise<Uint8Array<ArrayBuffer>> => {
  if (ArrayBuffer.isView(value)) {
    return Uint8Array.from(new Uint8Array(value.buffer, value.byteOffset, value.byteLength))
  }

  return new Uint8Array(await new Response(value).arrayBuffer())
}

const rangeOf = ({ range, size }: { readonly range: R2GetOptions["range"]; readonly size: number }): readonly [number, number] => {
  if (!range) {
    return [0, size]
  }

  if (range instanceof Headers) {
    throw new TypeError("The R2 double reads a range given as an object, not as headers")
  }

  if ("suffix" in range) {
    return [size - range.suffix, size]
  }

  const offset = range.offset ?? 0

  return [offset, offset + (range.length ?? size)]
}

const pendingUpload = ({ key, uploadId }: { readonly key: string; readonly uploadId: string }): PendingUpload => {
  const upload = multipartUploads.get(uploadId)
  if (upload?.key === key) {
    return upload
  }

  throw new Error("NoSuchUpload: the multipart upload does not exist")
}

const joinParts = (parts: readonly UploadedPart[]): Uint8Array<ArrayBuffer> => {
  const body = new Uint8Array(totalOf({ rows: parts, value: (part) => part.body.byteLength }))
  let offset = 0
  for (const part of parts) {
    body.set(part.body, offset)
    offset += part.body.byteLength
  }

  return body
}

const multipartUpload = ({
  key,
  objects,
  uploadId,
}: {
  readonly key: string
  readonly objects: Map<string, StoredObject>
  readonly uploadId: string
}): VendorDouble<R2MultipartUpload, "abort" | "complete" | "key" | "uploadId" | "uploadPart"> => ({
  abort: () =>
    Promise.try(() => {
      pendingUpload({ key, uploadId })
      multipartUploads.delete(uploadId)
    }),

  complete: (parts) =>
    Promise.try(() => {
      const upload = pendingUpload({ key, uploadId })
      const stored = parts.map(({ etag, partNumber }) => {
        const part = upload.parts.get(partNumber)
        if (part?.etag === etag) {
          return part
        }

        throw new Error(`InvalidPart: part ${partNumber} was not uploaded with that etag`)
      })
      const body = joinParts(stored)
      objects.set(key, { body, customMetadata: {}, etag: `${key}:${body.byteLength}` })
      multipartUploads.delete(uploadId)

      return { key, size: body.byteLength }
    }),

  key,
  uploadId,

  uploadPart: async (partNumber, value) => {
    const upload = pendingUpload({ key, uploadId })
    const body = await bodyBytes(value)
    const etag = `${uploadId}:${partNumber}:${body.byteLength}`
    upload.parts.set(partNumber, { body, etag })

    return { etag, partNumber }
  },
})

const objectMetadata = ({ key, stored }: { readonly key: string; readonly stored: StoredObject }) => ({
  customMetadata: { ...stored.customMetadata },
  httpEtag: `"${stored.etag}"`,
  key,
  size: stored.body.byteLength,
})

const createBucket = (
  objects: Map<string, StoredObject>,
): VendorDouble<R2Bucket, "createMultipartUpload" | "delete" | "get" | "head" | "list" | "put" | "resumeMultipartUpload"> => ({
  createMultipartUpload: (key) => {
    const uploadId = crypto.randomUUID()
    multipartUploads.set(uploadId, { key, parts: new Map() })

    return Promise.resolve(multipartUpload({ key, objects, uploadId }))
  },

  delete: (keys) => {
    if ([keys].flat().length > R2.DELETE_KEYS_MAX) {
      return Promise.reject(new RangeError(`R2 deletes at most ${R2.DELETE_KEYS_MAX} keys in one call`))
    }

    for (const key of [keys].flat()) {
      objects.delete(key)
    }

    return Promise.resolve()
  },

  get: (key, options) => {
    const stored = objects.get(key)
    if (stored) {
      const body = stored.body.slice(...rangeOf({ range: options?.range, size: stored.body.byteLength }))

      return Promise.resolve({ ...objectMetadata({ key, stored }), body: new Blob([body]).stream() })
    }

    return Promise.resolve(null)
  },

  head: (key) => {
    const stored = objects.get(key)
    if (stored) {
      return Promise.resolve(objectMetadata({ key, stored }))
    }

    return Promise.resolve(null)
  },

  list: ({ cursor = "", limit = R2.LIST_LIMIT, prefix = "" } = {}) => {
    const keys = [...objects.keys()].filter((key) => key.startsWith(prefix) && key > cursor).toSorted(codeUnitOrder)
    const page = keys.slice(0, limit)
    const listed = page.map((key) => ({ key }))
    const [cursorOfNextPage] = page.toReversed()

    return Promise.resolve(
      keys.length > limit ? { cursor: cursorOfNextPage, objects: listed, truncated: true } : { objects: listed, truncated: false },
    )
  },

  put: async (key, value, options) => {
    const body = await bodyBytes(value)
    objects.set(key, { body, customMetadata: { ...options?.customMetadata }, etag: `${key}:${body.byteLength}` })
  },

  resumeMultipartUpload: (key, uploadId) => multipartUpload({ key, objects, uploadId }),
})

export const takeAnalyticsDataPoints = (): AnalyticsEngineDataPoint[] => analyticsDataPoints.splice(0)

export const resetTestBindings = (): void => {
  cache.clear()
  analyticsDataPoints.length = 0
  for (const objects of buckets.values()) {
    objects.clear()
  }

  multipartUploads.clear()
  pendingTasks.clear()
  database.exec("DELETE FROM rate_limit")
}
export const env = {
  ...process.env,
  ANALYTICS: {
    writeDataPoint: (point: AnalyticsEngineDataPoint) => {
      analyticsDataPoints.push(point)
    },
  },
  ASSETS: { fetch: () => Promise.resolve(new Response("Not found", { status: HTTP.STATUS.NOT_FOUND })) },
  CACHE: {
    delete: (key: string) => {
      cache.delete(key)

      return Promise.resolve()
    },

    get: (...[key, options]: [key: string, options?: KVNamespaceGetOptions<"json">]) => {
      if (!cache.has(key)) {
        return Promise.resolve(null)
      }

      const value = cache.get(key) ?? ""
      if (options) {
        return Promise.resolve(testingZodSchemas.jsonText.parse(value))
      }

      return Promise.resolve(value)
    },

    put: ((key, value) => {
      if (typeof value === "string") {
        cache.set(key, value)

        return Promise.resolve()
      }

      return Promise.reject(new TypeError("The KV double stores text only"))
    }) satisfies VendorDouble<KVNamespace, "put">["put"],
  },
  DB: {
    batch: (statements: ReturnType<typeof boundStatement>[]) => {
      database.exec("BEGIN")
      const committed = attempt(() => {
        const results = statements.map((statement) => statement.execute())
        database.exec("COMMIT")

        return results
      })

      if (committed.ok) {
        return Promise.resolve(committed.value)
      }

      database.exec("ROLLBACK")

      return Promise.reject(committed.error)
    },

    exec: (query: string) =>
      Promise.try(() => {
        database.exec(query)

        return { count: 1, duration: 0 }
      }),

    prepare: (query: string) => boundStatement({ query, values: [] }),
  },
  ...Object.fromEntries([...buckets].map(([binding, objects]) => [binding, createBucket(objects)] as const)),
}

const followTask = async (promise: BackgroundTask): Promise<void> => {
  pendingTasks.add(promise)
  await Promise.allSettled([promise])
  pendingTasks.delete(promise)
}

export const waitUntil = (promise: BackgroundTask): void => {
  void followTask(promise)
}

export const flushWaitUntil = async (): Promise<void> => {
  if (pendingTasks.size === 0) {
    return
  }

  await Promise.allSettled(pendingTasks)
  await flushWaitUntil()
}
