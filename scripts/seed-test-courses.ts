import { plugin } from "bun"
import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { localPlatform } from "~/scripts/local-platform"
import { seedLocalCovers, seedLocalCurriculum } from "~/scripts/seed-local-courses"

const platform = await localPlatform(ENVIRONMENT.TEST)

plugin({
  name: "cloudflare-workers",
  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

try {
  process.stdout.write(`${await seedLocalCurriculum()}\n`)
  process.stdout.write(`${await seedLocalCovers(platform.env)}\n`)
} finally {
  await platform.dispose()
}
