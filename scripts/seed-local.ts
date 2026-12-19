import { plugin } from "bun"
import { readFile } from "node:fs/promises"
import process from "node:process"

import { localPlatform } from "~/src/platform/local-platform"
import { seedLocalAdmin } from "~/src/platform/seed-local-admin"
import { seedLocalCovers, seedLocalCurriculum } from "~/src/platform/seed-local-courses"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { mapInSequence } from "~/src/lib/sequence"

import { DEMO_LOCAL_SEED } from "~/e2e/data/demo.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import type { TestSeed } from "~/e2e/data/seed"

type LocalSeed = (env: Cloudflare.Env) => Promise<string>

const platform = await localPlatform({ mode: ENVIRONMENT.DEVELOPMENT })

plugin({
  name: "cloudflare-workers",

  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

const writeSeed = async ({
  env,
  testSeed: { objects, statements },
}: {
  readonly env: Cloudflare.Env
  readonly testSeed: TestSeed
}): Promise<number> => {
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)))
  await Promise.all(
    objects.map(async ({ binding, file, key, metadata, type }) =>
      env[binding].put(key, await readFile(file), { customMetadata: metadata, httpMetadata: { contentType: type } }),
    ),
  )

  return statements.length
}

const now = Date.now()

const LOCAL_SEEDS: readonly LocalSeed[] = [
  seedLocalAdmin,
  () => seedLocalCurriculum(),
  seedLocalCovers,
  async (env) =>
    `Licences, their paid orders, an order without a licence and a CLI template bundle: ${String(await writeSeed({ env, testSeed: await licenseSeed() }))} statements`,
  ...DEMO_LOCAL_SEED.map((seed) => () => seed(now)),
]

try {
  await mapInSequence({
    items: LOCAL_SEEDS,

    run: async (seed) => {
      process.stdout.write(`${await seed(platform.env)}\n`)
    },
  })
} finally {
  await platform.dispose()
}
