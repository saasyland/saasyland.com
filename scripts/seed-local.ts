import { plugin } from "bun"
import process from "node:process"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"

import { localPlatform } from "~/src/lib/local/local-platform"

await using platform = await localPlatform({ mode: ENVIRONMENT.NAME.DEVELOPMENT })

plugin({
  name: "cloudflare-workers",

  setup: (build) => {
    build.module("cloudflare:workers", () => ({ exports: { env: platform.env }, loader: "object" }))
  },
})

const { LOCAL_SEEDS } = await import("~/e2e/data/local.seed")

await Array.fromAsync(LOCAL_SEEDS, async (seed) => {
  process.stdout.write(`${await seed(platform.env)}\n`)
})
