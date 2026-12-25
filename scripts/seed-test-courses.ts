import { plugin } from "bun"
import process from "node:process"

import { localPlatform } from "~/src/platform/local-platform"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

await using platform = await localPlatform({ mode: ENVIRONMENT.TEST })

plugin({
  name: "cloudflare-workers",

  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

const { seedLocalCovers, seedLocalCurriculum } = await import("~/src/platform/seed-local-courses")

process.stdout.write(`${await seedLocalCurriculum()}\n`)
process.stdout.write(`${await seedLocalCovers(platform.env)}\n`)
