import { plugin } from "bun"
import process from "node:process"

import { localPlatform } from "~/src/platform/local-platform"
import { seedLocalCovers, seedLocalCurriculum } from "~/src/platform/seed-local-courses"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

const platform = await localPlatform({ mode: ENVIRONMENT.TEST })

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
