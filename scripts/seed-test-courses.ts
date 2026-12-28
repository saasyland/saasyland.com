import { plugin } from "bun"
import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { localPlatform } from "~/src/lib/local/local-platform"

await using platform = await localPlatform({ mode: ENVIRONMENT.NAME.TEST })

plugin({
  name: "cloudflare-workers",

  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

const { seedLocalCovers, seedLocalCurriculum } = await import("~/src/lib/local/seed-local-courses")

process.stdout.write(`${await seedLocalCurriculum()}\n`)
process.stdout.write(`${await seedLocalCovers(platform.env)}\n`)
