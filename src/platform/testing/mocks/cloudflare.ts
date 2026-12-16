import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { DatabaseSync, type SQLInputValue } from "node:sqlite"

import { BINDING_TYPE, readWorker } from "~/src/platform/cloudflare-config"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { codeUnitOrder } from "~/src/lib/sort-order"

const database = new DatabaseSync(":memory:")
const migrations = resolve("src/integrations/drizzle-orm/migrations")
for (const file of readdirSync(migrations)
  .filter((name) => name.endsWith(".sql"))
  .toSorted(codeUnitOrder)) {
  database.exec(readFileSync(resolve(migrations, file), "utf8"))
}

// https://developers.cloudflare.com/d1/platform/limits/
const D1_MAX_BOUND_PARAMETERS = 100

const bindWithinD1Limit = (query: string, parameters: SQLInputValue[]) => {
  if (parameters.length > D1_MAX_BOUND_PARAMETERS) {
    throw new Error(`D1_ERROR: too many SQL variables: ${String(parameters.length)} bound, D1 allows ${String(D1_MAX_BOUND_PARAMETERS)}`)
  }

  return prepare(query, parameters)
}

const prepare = (query: string, values: SQLInputValue[] = []) => ({
  all() {
    return Promise.resolve(this.execute())
  },

  bind: (...parameters: SQLInputValue[]) => bindWithinD1Limit(query, parameters),

  execute() {
    return { meta: {}, results: database.prepare(query).all(...values), success: true }
  },

  first(...column: [] | [name: string]) {
    return Promise.try(() => {
      const row = database.prepare(query).get(...values)

      return (column.length === 0 ? row : row?.[column[0]]) ?? null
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

      return { meta: { changes: result.changes, last_row_id: result.lastInsertRowid }, results: [], success: true }
    })
  },
})

const cache = new Map<string, string>()
const analyticsDataPoints: AnalyticsEngineDataPoint[] = []
const pendingTasks = new Set<Promise<unknown>>()

type ObjectBody = Blob | string | Uint8Array<ArrayBuffer>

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

interface ObjectRange {
  readonly length: number
  readonly offset: number
}

const BUCKET_LIST_LIMIT = 1000

const WHOLE_OBJECT: ObjectRange = { length: Number.POSITIVE_INFINITY, offset: 0 }

const testBuckets = Object.entries(readWorker(ENVIRONMENT.TEST).env).flatMap(([binding, { type }]) =>
  type === BINDING_TYPE.R2 ? [binding] : [],
)

const buckets = new Map(testBuckets.map((binding) => [binding, new Map<string, StoredObject>()]))
const multipartUploads = new Map<string, PendingUpload>()

const bodyBytes = async (value: ObjectBody): Promise<Uint8Array<ArrayBuffer>> => {
  if (typeof value === "string") {
    return new TextEncoder().encode(value)
  }

  if (value instanceof Blob) {
    return new Uint8Array(await value.arrayBuffer())
  }

  return value
}

const pendingUpload = (key: string, uploadId: string): PendingUpload => {
  const upload = multipartUploads.get(uploadId)
  if (upload?.key !== key) {
    throw new Error("NoSuchUpload: the multipart upload does not exist")
  }

  return upload
}

const joinParts = (parts: readonly UploadedPart[]): Uint8Array<ArrayBuffer> => {
  const body = new Uint8Array(parts.reduce((total, part) => total + part.body.byteLength, 0))
  let offset = 0
  for (const part of parts) {
    body.set(part.body, offset)
    offset += part.body.byteLength
  }

  return body
}

const multipartUpload = (objects: Map<string, StoredObject>, key: string, uploadId: string) => ({
  abort: () =>
    Promise.try(() => {
      pendingUpload(key, uploadId)
      multipartUploads.delete(uploadId)
    }),

  complete: (parts: readonly { etag: string; partNumber: number }[]) =>
    Promise.try(() => {
      const upload = pendingUpload(key, uploadId)
      const stored = parts.map(({ etag, partNumber }) => {
        const part = upload.parts.get(partNumber)
        if (part?.etag !== etag) {
          throw new Error(`InvalidPart: part ${String(partNumber)} was not uploaded with that etag`)
        }

        return part
      })
      const body = joinParts(stored)
      objects.set(key, { body, customMetadata: {}, etag: `${key}:${String(body.byteLength)}` })
      multipartUploads.delete(uploadId)

      return { key, size: body.byteLength }
    }),

  key,
  uploadId,

  uploadPart: async (partNumber: number, value: ObjectBody) => {
    const upload = pendingUpload(key, uploadId)
    const body = await bodyBytes(value)
    const etag = `${uploadId}:${String(partNumber)}:${String(body.byteLength)}`
    upload.parts.set(partNumber, { body, etag })

    return { etag, partNumber }
  },
})

const objectMetadata = (key: string, stored: StoredObject) => ({
  customMetadata: { ...stored.customMetadata },
  httpEtag: `"${stored.etag}"`,
  key,
  size: stored.body.byteLength,
})

const createBucket = (objects: Map<string, StoredObject>) => ({
  createMultipartUpload: (key: string) => {
    const uploadId = crypto.randomUUID()
    multipartUploads.set(uploadId, { key, parts: new Map() })

    return Promise.resolve(multipartUpload(objects, key, uploadId))
  },

  delete: (keys: string | string[]) => {
    for (const key of [keys].flat()) {
      objects.delete(key)
    }

    return Promise.resolve()
  },

  get: (key: string, { range = WHOLE_OBJECT }: { range?: ObjectRange } = {}) => {
    const stored = objects.get(key)
    if (stored === undefined) {
      return Promise.resolve(null)
    }

    const body = stored.body.slice(range.offset, range.offset + range.length)

    return Promise.resolve({ ...objectMetadata(key, stored), body: new Blob([body]).stream() })
  },

  head: (key: string) => {
    const stored = objects.get(key)
    if (stored === undefined) {
      return Promise.resolve(null)
    }

    return Promise.resolve(objectMetadata(key, stored))
  },

  list: ({ cursor = "", limit = BUCKET_LIST_LIMIT, prefix = "" }: { cursor?: string; limit?: number; prefix?: string } = {}) => {
    const keys = [...objects.keys()].filter((key) => key.startsWith(prefix) && key > cursor).toSorted(codeUnitOrder)
    const page = keys.slice(0, limit)
    const truncated = keys.length > limit

    return Promise.resolve({ objects: page.map((key) => ({ key })), truncated, ...(truncated ? { cursor: page.at(-1) } : {}) })
  },

  put: async (key: string, value: ObjectBody, options?: { customMetadata?: Record<string, string> }) => {
    const body = await bodyBytes(value)
    objects.set(key, { body, customMetadata: { ...options?.customMetadata }, etag: `${key}:${String(body.byteLength)}` })
  },

  resumeMultipartUpload: (key: string, uploadId: string) => multipartUpload(objects, key, uploadId),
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
  ASSETS: { fetch: () => Promise.resolve(new Response("Not found", { status: 404 })) },
  CACHE: {
    delete: (key: string) => {
      cache.delete(key)

      return Promise.resolve()
    },

    get: (key: string, options?: string | { readonly cacheTtl?: number; readonly type?: string }) => {
      const value = cache.get(key)
      if (value === undefined) {
        return Promise.resolve(null)
      }

      const type = typeof options === "string" ? options : options?.type

      return Promise.try((): unknown => (type === "json" ? JSON.parse(value) : value))
    },

    put: (key: string, value: string) => {
      cache.set(key, value)

      return Promise.resolve()
    },
  },
  DB: {
    batch: (statements: ReturnType<typeof prepare>[]) => {
      database.exec("BEGIN")
      try {
        const results = statements.map((statement) => statement.execute())
        database.exec("COMMIT")

        return Promise.resolve(results)
      } catch (error) {
        database.exec("ROLLBACK")

        return Promise.reject(error instanceof Error ? error : new Error("SQLite batch failed", { cause: error }))
      }
    },

    prepare,
  },
  ...Object.fromEntries([...buckets].map(([binding, objects]) => [binding, createBucket(objects)] as const)),
}

export const waitUntil = (promise: Promise<unknown>): void => {
  pendingTasks.add(promise)
  void Promise.allSettled([promise]).then(() => pendingTasks.delete(promise))
}

export const flushWaitUntil = async (): Promise<void> => {
  while (pendingTasks.size > 0) {
    await Promise.allSettled(pendingTasks)
  }
}
