import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { localPlatform } from "~/src/lib/local/local-platform"

import { authSeed } from "~/e2e/data/auth.seed"
import { coursesSeed } from "~/e2e/data/courses.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import { newsletterSeed } from "~/e2e/data/newsletter.seed"
import { paymentsSeed } from "~/e2e/data/payments.seed"
import { productsSeed } from "~/e2e/data/products.seed"
import { type TestSeed, applySeed } from "~/e2e/data/seed"

const seeds: readonly TestSeed[] = await Promise.all([
  authSeed(),
  coursesSeed(),
  licenseSeed(),
  newsletterSeed(),
  paymentsSeed(),
  productsSeed(),
])
const seed: TestSeed = {
  objects: seeds.flatMap(({ objects }) => objects),
  statements: seeds.flatMap(({ statements }) => statements),
}

await using platform = await localPlatform({ mode: ENVIRONMENT.TEST })
await applySeed({ env: platform.env, seed })
