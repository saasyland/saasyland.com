import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it } from "vite-plus/test"

import { readWorker } from "~/src/integrations/cloudflare-workers/workers.config"
import { WORKERS } from "~/src/integrations/cloudflare-workers/workers.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { LOCAL_SERVER } from "~/src/modules/_core/constants/local-server"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { localPlatform } from "~/src/lib/local/local-platform"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

const KEY = "seeded"
const VALUE = "stored"
const RESOURCE_TYPES = new Set<string>([WORKERS.BINDING_TYPE.D1, WORKERS.BINDING_TYPE.KV, WORKERS.BINDING_TYPE.R2])

describe(localPlatform, () => {
  it("binds the mode's databases, caches and buckets, and keeps what they store in that mode's state folder", async () => {
    const root = createContentDirectory({})
    await using platform = await localPlatform({ mode: ENVIRONMENT.NAME.TEST, root })
    const { env } = platform

    const resources = Object.entries(readWorker(ENVIRONMENT.NAME.TEST).env)
      .filter(([, { type }]) => RESOURCE_TYPES.has(type))
      .map(([name]) => name)

    expect(Object.keys(env).toSorted(codeUnitOrder)).toStrictEqual(resources.toSorted(codeUnitOrder))

    await env.CACHE.put(KEY, VALUE)
    await env.MEDIA.put(KEY, VALUE)

    await expect(env.CACHE.get(KEY)).resolves.toBe(VALUE)
    await expect(env.DB.prepare("select 1 as one").first("one")).resolves.toBe(1)
    expect(existsSync(join(root, LOCAL_SERVER.STATE.TEST, LOCAL_SERVER.STATE_VERSION, "d1"))).toBe(true)
    expect(existsSync(join(root, LOCAL_SERVER.STATE.TEST, LOCAL_SERVER.STATE_VERSION, "r2"))).toBe(true)
  })
})
