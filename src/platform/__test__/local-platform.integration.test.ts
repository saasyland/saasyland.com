import { existsSync } from "node:fs"
import { join } from "node:path"
import { describe, expect, it, onTestFinished } from "vite-plus/test"

import { BINDING_TYPE, readWorker } from "~/src/platform/cloudflare-config"
import { localPlatform } from "~/src/platform/local-platform"
import { LOCAL_STATE, LOCAL_STATE_VERSION } from "~/src/platform/local-server"
import { createContentDirectory } from "~/src/platform/testing/lib/content-directory"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { codeUnitOrder } from "~/src/lib/sort-order"

const KEY = "seeded"
const VALUE = "stored"
const RESOURCE_TYPES = new Set<string>([BINDING_TYPE.D1, BINDING_TYPE.KV, BINDING_TYPE.R2])

describe("localPlatform", () => {
  it("binds the mode's databases, caches and buckets, and keeps what they store in that mode's state folder", async () => {
    const root = createContentDirectory({})
    const { dispose, env } = await localPlatform({ mode: ENVIRONMENT.TEST, root })
    onTestFinished(dispose)

    const resources = Object.entries(readWorker(ENVIRONMENT.TEST).env)
      .filter(([, { type }]) => RESOURCE_TYPES.has(type))
      .map(([name]) => name)

    expect(Object.keys(env).toSorted(codeUnitOrder)).toStrictEqual(resources.toSorted(codeUnitOrder))

    await env.CACHE.put(KEY, VALUE)
    await env.MEDIA.put(KEY, VALUE)

    await expect(env.CACHE.get(KEY)).resolves.toBe(VALUE)
    await expect(env.DB.prepare("select 1 as one").first("one")).resolves.toBe(1)
    expect(existsSync(join(root, LOCAL_STATE.TEST, LOCAL_STATE_VERSION, "d1"))).toBe(true)
    expect(existsSync(join(root, LOCAL_STATE.TEST, LOCAL_STATE_VERSION, "r2"))).toBe(true)
  })
})
