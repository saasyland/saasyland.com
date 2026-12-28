import { test as base } from "@playwright/test"

import { e2eZodSchemas } from "~/e2e/e2e.zod"

export const test = base.extend<{ origin: string }>({
  origin: async ({ baseURL }, runWith) => {
    await runWith(new URL(e2eZodSchemas.address.parse(baseURL)).origin)
  },
})
