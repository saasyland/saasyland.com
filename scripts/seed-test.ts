import { readFile } from "node:fs/promises"

import { localPlatform } from "~/src/platform/local-platform"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { authSeed } from "~/e2e/data/auth.seed"
import { coursesSeed } from "~/e2e/data/courses.seed"
import { licenseSeed } from "~/e2e/data/license.seed"
import { newsletterSeed } from "~/e2e/data/newsletter.seed"
import { paymentsSeed } from "~/e2e/data/payments.seed"
import { productsSeed } from "~/e2e/data/products.seed"
import type { TestSeed } from "~/e2e/data/seed"

const seeds: readonly TestSeed[] = await Promise.all([
  authSeed(),
  coursesSeed(),
  licenseSeed(),
  newsletterSeed(),
  paymentsSeed(),
  productsSeed(),
])
const statements = seeds.flatMap((seed) => seed.statements)
const objects = seeds.flatMap((seed) => seed.objects)

const { dispose, env } = await localPlatform({ mode: ENVIRONMENT.TEST })
try {
  await env.DB.batch(statements.map((statement) => env.DB.prepare(statement)))
  await Promise.all(
    objects.map(async ({ binding, file, key, metadata, type }) =>
      env[binding].put(key, await readFile(file), { customMetadata: metadata, httpMetadata: { contentType: type } }),
    ),
  )
} finally {
  await dispose()
}
