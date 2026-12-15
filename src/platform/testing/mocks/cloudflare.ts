import { readFileSync, readdirSync } from "node:fs"
import { resolve } from "node:path"
import { DatabaseSync, type SQLInputValue, constants } from "node:sqlite"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { BINDING_TYPE, readWorker } from "~/scripts/cloudflare-config"

const database = new DatabaseSync(":memory:")
const migrations = resolve("src/integrations/drizzle-orm/migrations")
for (const file of readdirSync(migrations)
  .filter((name) => name.endsWith(".sql"))
  .toSorted(codeUnitOrder)) {
  database.exec(readFileSync(resolve(migrations, file), "utf8"))
}

// https://developers.cloudflare.com/d1/platform/limits/
const D1_MAX_BOUND_PARAMETERS = 100
const D1_MAX_STATEMENT_BYTES = 100_000

export const D1_REFUSAL = {
  COLUMN_NOT_FOUND: "D1_COLUMN_NOTFOUND: Column not found",
  FUNCTION: "D1_ERROR: not authorized",
  MISSING_FUNCTION: "D1_ERROR: no such function:",
  PARAMETERS: "D1_ERROR: too many SQL variables",
  STATEMENT_LENGTH: "D1_ERROR: statement too long: SQLITE_TOOBIG",
  TRANSACTION:
    "D1_ERROR: To execute a transaction, please use the state.storage.transaction() or state.storage.transactionSync() APIs instead of the SQL BEGIN TRANSACTION or SAVEPOINT statements.",
} as const

export const D1_REFUSED_FUNCTIONS: ReadonlySet<string> = new Set([
  "ceiling",
  "fts5",
  "fts5_get_locale",
  "fts5_insttoken",
  "fts5_locale",
  "fts5_source_id",
  "json_array_insert",
  "json_error_position",
  "json_pretty",
  "jsonb_array_insert",
  "load_extension",
  "log10",
  "power",
  "rtreedepth",
  "rtreenode",
  "sqlite_compileoption_get",
  "sqlite_compileoption_used",
  "sqlite_log",
  "sqlite_source_id",
  "sqlite_version",
  "subtype",
  "unistr",
  "unistr_quote",
])

export const D1_MISSING_FUNCTIONS: ReadonlySet<string> = new Set([
  "fts3_tokenizer",
  "geopoly_area",
  "geopoly_bbox",
  "geopoly_blob",
  "geopoly_ccw",
  "geopoly_contains_point",
  "geopoly_debug",
  "geopoly_group_bbox",
  "geopoly_json",
  "geopoly_overlap",
  "geopoly_regular",
  "geopoly_svg",
  "geopoly_within",
  "geopoly_xform",
  "matchinfo",
  "median",
  "offsets",
  "optimize",
  "percentile",
  "percentile_cont",
  "percentile_disc",
])

const TRANSACTION_ACTIONS: ReadonlySet<number> = new Set([constants.SQLITE_TRANSACTION, constants.SQLITE_SAVEPOINT])

const authorization = { doubleTransaction: false, refusal: "" }

const refuse = (refusal: string): number => {
  authorization.refusal = refusal
  return constants.SQLITE_DENY
}

database.setAuthorizer((action, _first, second) => {
  if (TRANSACTION_ACTIONS.has(action) && !authorization.doubleTransaction) {
    return refuse(D1_REFUSAL.TRANSACTION)
  }
  if (action === constants.SQLITE_FUNCTION && D1_REFUSED_FUNCTIONS.has(String(second))) {
    return refuse(`${D1_REFUSAL.FUNCTION} to use function: ${String(second)}`)
  }
  if (action === constants.SQLITE_FUNCTION && D1_MISSING_FUNCTIONS.has(String(second))) {
    return refuse(`${D1_REFUSAL.MISSING_FUNCTION} ${String(second)}`)
  }
  return constants.SQLITE_OK
})

const compile = (query: string, values: readonly SQLInputValue[]) => {
  if (values.length > D1_MAX_BOUND_PARAMETERS) {
    throw new Error(`${D1_REFUSAL.PARAMETERS}: ${String(values.length)} bound, D1 allows ${String(D1_MAX_BOUND_PARAMETERS)}`)
  }
  if (Buffer.byteLength(query) > D1_MAX_STATEMENT_BYTES) {
    throw new Error(D1_REFUSAL.STATEMENT_LENGTH)
  }

  authorization.refusal = ""
  try {
    return database.prepare(query)
  } catch (error) {
    throw new Error(authorization.refusal === "" ? String(error) : authorization.refusal, { cause: error })
  }
}

const inDoubleTransaction = (sql: string): void => {
  authorization.doubleTransaction = true
  try {
    database.exec(sql)
  } finally {
    authorization.doubleTransaction = false
  }
}

const connectionState = () => {
  const state = database.prepare("select total_changes() as total, last_insert_rowid() as rowId").get()
  return { rowId: Number(state?.["rowId"]), total: Number(state?.["total"]) }
}

const prepare = (query: string, values: SQLInputValue[] = []) => ({
  all() {
    return Promise.try(() => this.execute())
  },
  bind: (...parameters: SQLInputValue[]) => prepare(query, parameters),
  execute() {
    const before = connectionState().total
    const results = compile(query, values).all(...values)
    const after = connectionState()
    const changes = after.total - before
    return { meta: { changed_db: changes > 0, changes, last_row_id: after.rowId }, results, success: true }
  },
  first(column?: string) {
    return Promise.try(() => {
      const row = compile(query, values).get(...values)
      if (!row) {
        return null
      }
      if (typeof column !== "string") {
        return row
      }
      if (!Object.hasOwn(row, column)) {
        throw new Error(`${D1_REFUSAL.COLUMN_NOT_FOUND} (${column})`)
      }
      return row[column] ?? null
    })
  },
  raw() {
    return Promise.try(() => {
      const statement = compile(query, values)
      statement.setReturnArrays(true)
      return statement.all(...values)
    })
  },
  run() {
    return Promise.try(() => {
      const { meta } = this.execute()
      return { meta, results: [], success: true }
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
  parts.reduce((offset, part) => {
    body.set(part.body, offset)
    return offset + part.body.byteLength
  }, 0)
  return body
}

const multipartUpload = (objects: Map<string, StoredObject>, key: string, uploadId: string) => ({
  abort: async () => {
    pendingUpload(key, uploadId)
    multipartUploads.delete(uploadId)
  },
  complete: async (parts: readonly { etag: string; partNumber: number }[]) => {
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
  },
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
  createMultipartUpload: async (key: string) => {
    const uploadId = crypto.randomUUID()
    multipartUploads.set(uploadId, { key, parts: new Map() })
    return multipartUpload(objects, key, uploadId)
  },
  delete: async (keys: string | string[]) => {
    for (const key of [keys].flat()) {
      objects.delete(key)
    }
  },
  get: async (key: string, options?: { range?: ObjectRange }) => {
    const stored = objects.get(key)
    if (stored === undefined) {
      return null
    }
    const range = options?.range
    const body = range === undefined ? stored.body : stored.body.slice(range.offset, range.offset + range.length)
    return { ...objectMetadata(key, stored), body: new Blob([body]).stream() }
  },
  head: async (key: string) => {
    const stored = objects.get(key)
    if (stored === undefined) {
      return null
    }
    return objectMetadata(key, stored)
  },
  list: async ({ cursor, limit = BUCKET_LIST_LIMIT, prefix = "" }: { cursor?: string; limit?: number; prefix?: string } = {}) => {
    const keys = [...objects.keys()]
      .filter((key) => key.startsWith(prefix) && (cursor === undefined || key > cursor))
      .toSorted(codeUnitOrder)
    const page = keys.slice(0, limit)
    const truncated = keys.length > limit
    return { objects: page.map((key) => ({ key })), truncated, ...(truncated ? { cursor: page.at(-1) } : {}) }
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
  ASSETS: { fetch: async () => new Response("Not found", { status: 404 }) },
  CACHE: {
    delete: async (key: string) => {
      cache.delete(key)
    },
    get: async (key: string, options?: string | { readonly cacheTtl?: number; readonly type?: string }) => {
      const value = cache.get(key)
      if (value === undefined) {
        return null
      }
      const type = typeof options === "string" ? options : options?.type
      const decoded: unknown = type === "json" ? JSON.parse(value) : value
      return decoded
    },
    put: async (key: string, value: string) => {
      cache.set(key, value)
    },
  },
  DB: {
    batch: (statements: ReturnType<typeof prepare>[]) => {
      inDoubleTransaction("BEGIN")
      try {
        const results = statements.map((statement) => statement.execute())
        inDoubleTransaction("COMMIT")
        return Promise.resolve(results)
      } catch (error) {
        inDoubleTransaction("ROLLBACK")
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
