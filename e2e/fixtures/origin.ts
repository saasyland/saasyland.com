import { test as base } from "@playwright/test"
import * as zod from "zod"

export const test = base.extend<{ origin: string }>({
  origin: async ({ baseURL }, runWith) => {
    await runWith(new URL(zod.url().parse(baseURL)).origin)
  },
})
