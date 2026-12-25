import { seedLocalAdmin } from "~/src/platform/seed-local-admin"
import { seedLocalCovers, seedLocalCurriculum } from "~/src/platform/seed-local-courses"

import { DEMO_LOCAL_SEED } from "~/e2e/data/demo.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import { applySeed } from "~/e2e/data/seed"

export const LOCAL_SEEDS: readonly ((env: Cloudflare.Env) => Promise<string>)[] = [
  seedLocalAdmin,
  () => seedLocalCurriculum(),
  seedLocalCovers,
  async (env) =>
    `Licences, their paid orders, an order without a licence and a CLI template bundle: ${String(await applySeed({ env, seed: await licenseSeed() }))} statements`,
  ...DEMO_LOCAL_SEED.map((seed) => () => seed(Date.now())),
]
