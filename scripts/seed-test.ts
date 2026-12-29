import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { localPlatform } from "~/src/lib/local/local-platform"

import { authSeed } from "~/e2e/data/auth.seed"
import { coursesSeed } from "~/e2e/data/courses.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import { newsletterSeed } from "~/e2e/data/newsletter.seed"
import { paymentsSeed } from "~/e2e/data/payments.seed"
import { productsSeed } from "~/e2e/data/products.seed"
import { applySeed } from "~/e2e/data/seed"
import { teamSeed } from "~/e2e/data/team.seed"
import type { E2e } from "~/e2e/e2e.types"

const seeds: readonly E2e["seed"][] = await Promise.all([
  authSeed(),
  coursesSeed(),
  licenseSeed(),
  newsletterSeed(),
  paymentsSeed(),
  productsSeed(),
  teamSeed(),
])
const seed: E2e["seed"] = {
  objects: seeds.flatMap(({ objects }) => objects),
  statements: seeds.flatMap(({ statements }) => statements),
}

await using platform = await localPlatform({ mode: ENVIRONMENT.NAME.TEST })
await applySeed({ env: platform.env, seed })
