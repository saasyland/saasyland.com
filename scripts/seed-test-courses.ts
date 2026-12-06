import { plugin } from "bun"
import { join } from "node:path"
import process from "node:process"
import { getPlatformProxy } from "wrangler"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { seedLocalCovers, seedLocalCurriculum } from "./seed-local-courses.ts"

const TEST_STATE = join(".wrangler/test", "v3")

const platform = await getPlatformProxy<Cloudflare.Env>({ environment: ENVIRONMENT.TEST, persist: { path: TEST_STATE } })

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
