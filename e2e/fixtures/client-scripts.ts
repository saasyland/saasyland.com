import type { Page } from "@playwright/test"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

export const CLIENT_SCRIPT = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}[\w.-]+\.js$`, "u")

export const holdClientScripts = async (page: Page): Promise<() => void> => {
  const held = Promise.withResolvers<void>()
  await page.route(CLIENT_SCRIPT, async (route) => {
    await held.promise
    await route.continue()
  })

  return held.resolve
}
