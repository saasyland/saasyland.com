import { plugin } from "bun"
import process from "node:process"

import { localPlatform } from "~/src/platform/local-platform"
import { seedLocalAdmin } from "~/src/platform/seed-local-admin"
import { seedLocalCovers, seedLocalCurriculum } from "~/src/platform/seed-local-courses"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { mapInSequence } from "~/src/lib/sequence"

import { DEMO_LOCAL_SEED } from "~/e2e/data/demo.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import { applySeed } from "~/e2e/data/seed"

type LocalSeed = (env: Cloudflare.Env) => Promise<string>

const platform = await localPlatform({ mode: ENVIRONMENT.DEVELOPMENT })

plugin({
  name: "cloudflare-workers",

  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

const now = Date.now()

const LOCAL_SEEDS: readonly LocalSeed[] = [
  seedLocalAdmin,
  () => seedLocalCurriculum(),
  seedLocalCovers,
  async (env) =>
    `Licences, their paid orders, an order without a licence and a CLI template bundle: ${String(await applySeed({ env, seed: await licenseSeed() }))} statements`,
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
