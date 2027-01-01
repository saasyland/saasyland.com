import type { APIRequestContext, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_PREVIEW_LESSON, TEST_WORKBOOK, testLessonPath } from "~/e2e/data/courses"
import type { E2e } from "~/e2e/e2e.types"
import { expect, test } from "~/e2e/fixtures/auth"
import { builtServerFunctions, callServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const COURSE_MODULES = ["course", "chapter", "lesson", "lesson-attachment"] as const
const VIDEO_MODULES = ["video", "video-upload"] as const
const PUBLIC_READS: ReadonlySet<string> = new Set(["getCatalogue", "getCourse", "getCourseShowcase", "getLesson", "getLessonPlayback"])
const SIGNED_IN_READS: ReadonlySet<string> = new Set(["getCurrentCourses"])

const guardedServerFunctions = async (modules: readonly string[]): Promise<E2e["serverFunction"][]> => {
  const serverFunctions = await builtServerFunctions()

  return serverFunctions.filter(
    ({ file, name }) => modules.some((module) => file.startsWith(`src/modules/${module}/use-cases/`)) && !PUBLIC_READS.has(name),
  )
}

const expectRefused = async ({
  code,
  functions,
  origin,
  request,
}: {
  readonly code: string
  readonly functions: readonly E2e["serverFunction"][]
  readonly origin: string
  readonly request: APIRequestContext
}) => {
  for (const serverFunction of functions) {
    expect(await callServerFunction({ request, serverFunction, serverFunctionCall: { origin } }), serverFunction.name).toContain(
      `"${code}"`,
    )
  }
}

const expectSeededCourseIntact = async (page: Page): Promise<void> => {
  const playlist = page.waitForResponse((response) => new URL(response.url()).pathname.endsWith(".m3u8"))
  const response = await page.goto(testLessonPath(TEST_PREVIEW_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  expect(response?.status()).toBe(HTTP.STATUS.OK)
  const playlistResponse = await playlist
  expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
  await expect(page.getByRole("heading", { level: 1, name: TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  const download = await page
    .getByRole("region", { name: "Materials" })
    .getByRole("link", { name: TEST_WORKBOOK.title[I18N.SUPPORTED_LOCALE.EN_US] })
    .getAttribute("href")
  assert.ok(download)
  const workbook = await page.request.get(download)
  expect(workbook.status()).toBe(HTTP.STATUS.OK)
}

for (const { area, modules } of [
  { area: "course, chapter, lesson, material, import and export", modules: COURSE_MODULES },
  { area: "upload and video", modules: VIDEO_MODULES },
]) {
  test(`a customer and a signed-out visitor are refused by every ${area} server function, and nothing changes`, async ({
    authPage,
    origin,
    page,
    playwright,
  }) => {
    const functions = await guardedServerFunctions(modules)
    expect(functions.length).toBeGreaterThan(0)

    await using visitor = await playwright.request.newContext({ baseURL: origin })
    await expectRefused({ code: ERROR_CODES.UNAUTHORIZED.code, functions, origin, request: visitor })

    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await expectRefused({
      code: ERROR_CODES.FORBIDDEN.code,
      functions: functions.filter(({ name }) => !SIGNED_IN_READS.has(name)),
      origin,
      request: page.request,
    })

    await expectSeededCourseIntact(page)
  })
}
