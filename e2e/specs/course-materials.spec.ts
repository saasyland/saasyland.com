import type { Page } from "@playwright/test"
import * as zod from "zod"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { LESSON_ATTACHMENT_PATH_PREFIX } from "~/src/modules/_core/constants/static-files"
import { LESSON_ATTACHMENT_FILE_TYPES } from "~/src/modules/lesson-attachment/lesson-attachment.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import {
  TEST_CHECKLIST,
  TEST_LESSON_WITHOUT_VIDEO,
  TEST_PAID_LESSON,
  TEST_PREVIEW_LESSON,
  TEST_REFERENCE,
  TEST_WORKBOOK,
  testLessonPath,
} from "~/e2e/data/courses"
import { TEST_COURSE_LEARNER } from "~/e2e/data/licenses"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const SIGNED_DOWNLOAD = new RegExp(`^${LESSON_ATTACHMENT_PATH_PREFIX}/[\\da-z]+\\.[\\da-f]{64}/[\\da-f-]{36}/[\\w.-]+$`, "u")
const FORGED_SIGNATURE = "0".repeat(64)

const signedPathsSchema = zod.object({ download: zod.string(), playlist: zod.string() })

const signedPathsResponseSchema = zod.object({ current: signedPathsSchema, expired: signedPathsSchema })

const materials = (page: Page) => page.getByRole("region", { name: "Materials" })

const downloadOf = async ({ page, title }: { readonly page: Page; readonly title: string }): Promise<string> => {
  const href = await materials(page).getByRole("link", { name: title }).getAttribute("href")
  expect(href).toMatch(SIGNED_DOWNLOAD)

  return href ?? ""
}

test.describe("lesson materials", () => {
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
  })

  test("a visitor downloads the materials of a free lesson through a signed, expiring path", async ({ appPage, page }) => {
    await appPage.open(testLessonPath(TEST_PREVIEW_LESSON.slug))

    const href = await downloadOf({ page, title: TEST_WORKBOOK.title["en-US"] })
    const response = await page.request.get(href)

    expect(response.status()).toBe(HTTP_STATUS.OK)
    expect(response.headers()["content-type"]).toBe(LESSON_ATTACHMENT_FILE_TYPES.pdf)
    expect(response.headers()["content-disposition"]).toBe(`attachment; filename="${TEST_WORKBOOK.fileName}"`)
    const body = await response.body()
    expect(body.subarray(0, 5).toString()).toBe("%PDF-")
    await expect(materials(page).getByRole("link", { name: TEST_REFERENCE.title["en-US"] })).toHaveAttribute("href", TEST_REFERENCE.url)

    const forged = await page.request.get(href.replace(/\.[\da-f]{64}\//u, `.${FORGED_SIGNATURE}/`))
    expect(forged.status()).toBe(HTTP_STATUS.FORBIDDEN)
  })

  test("a visitor and a customer without Complete see a paid lesson's materials but cannot download them", async ({
    appPage,
    authPage,
    page,
  }) => {
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))
    await expect(materials(page).getByText(TEST_CHECKLIST.title["en-US"])).toBeVisible()
    await expect(materials(page).getByRole("link")).toHaveCount(0)

    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL("/app")
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))
    await expect(materials(page).getByText(TEST_CHECKLIST.title["en-US"])).toBeVisible()
    await expect(materials(page).getByRole("link")).toHaveCount(0)
  })

  test("a Complete licence holder downloads a paid lesson's materials and sees a lesson being recorded", async ({
    appPage,
    authPage,
    page,
  }) => {
    await authPage.signIn(TEST_COURSE_LEARNER.email)
    await expect(page).toHaveURL("/app")
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))

    const response = await page.request.get(await downloadOf({ page, title: TEST_CHECKLIST.title["en-US"] }))
    expect(response.status()).toBe(HTTP_STATUS.OK)
    expect(response.headers()["content-disposition"]).toBe(`attachment; filename="${TEST_CHECKLIST.fileName}"`)

    const recordingPage = await page.context().newPage()
    const streams: string[] = []
    recordingPage.on("request", (request) => {
      if (new URL(request.url()).pathname.endsWith(".m3u8")) {
        streams.push(request.url())
      }
    })
    await recordingPage.goto(testLessonPath(TEST_LESSON_WITHOUT_VIDEO.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await expect(recordingPage.getByText("The recording for this lesson is on its way.")).toBeVisible()
    expect(streams).toStrictEqual([])
    await recordingPage.close()
  })
})

test.describe("signed media paths", () => {
  test("a video stream or download path signed for an expiry that has passed is refused, while the same files signed now are served", async ({
    request,
  }) => {
    const response = await request.get("/__test/media/signed-paths")
    expect(response.ok()).toBe(true)
    const { current, expired } = signedPathsResponseSchema.parse(await response.json())

    for (const path of [current.download, current.playlist]) {
      const served = await request.get(path)
      expect(served.status()).toBe(HTTP_STATUS.OK)
    }

    for (const path of [expired.download, expired.playlist]) {
      const refused = await request.get(path)
      expect(refused.status()).toBe(HTTP_STATUS.FORBIDDEN)
    }

    expect(expired.download).toMatch(SIGNED_DOWNLOAD)
    expect(expired.download.split("/").slice(-2)).toStrictEqual(current.download.split("/").slice(-2))
  })
})
