import type { Page } from "@playwright/test"

import { BUILD_FILES_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"

export const CLIENT_SCRIPT = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}[\w.-]+\.js$`, "u")

export const holdClientScripts = async (page: Page): Promise<() => void> => {
  const held = Promise.withResolvers<void>()
  await page.route(CLIENT_SCRIPT, async (route) => {
    await held.promise
    await route.continue()
  })

  return held.resolve
}
