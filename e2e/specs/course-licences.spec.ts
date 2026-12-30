import type { Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LESSON } from "~/src/modules/lesson/lesson.constants"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CHECKLIST, TEST_LESSONS, TEST_PAID_LESSON, testLessonPath } from "~/e2e/data/courses"
import { expect, test } from "~/e2e/fixtures/auth"
import { buyLicense } from "~/e2e/fixtures/license"
import { signUpAndVerify } from "~/e2e/fixtures/sign-up"
import { ROUTES } from "~/src/routes"

const PAID_LESSONS = TEST_LESSONS.filter(({ access }) => access === LESSON.ACCESS.PAID)
const OPEN_LESSONS = [
  {
    lessons: PAID_LESSONS.filter((lesson) => "videoId" in lesson),
    shown: (page: Page) => page.getByRole("button", { name: "Mark as complete" }),
  },
  {
    lessons: PAID_LESSONS.filter((lesson) => !("videoId" in lesson)),
    shown: (page: Page) => page.getByText("The recording for this lesson is on its way."),
  },
].flatMap(({ lessons, shown }) => lessons.map(({ slug, title }) => ({ shown, slug, title: title[I18N.SUPPORTED_LOCALE.EN_US] })))
const COMPLETE_OFFER = `Complete · $${LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE]} one-time`

const isPlaylist = (url: string): boolean => new URL(url).pathname.endsWith(".m3u8")

const recordPlaylists = (page: Page): string[] => {
  const playlists: string[] = []
  page.on("request", (request) => {
    if (isPlaylist(request.url())) {
      playlists.push(request.url())
    }
  })

  return playlists
}

const materials = (page: Page) => page.getByRole("region", { name: "Materials" })

const expectOffered = async (page: Page): Promise<void> => {
  await expect(page.getByRole("heading", { name: "This lesson comes with Complete" })).toBeVisible()
  await expect(page.getByText(COMPLETE_OFFER, { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Mark as complete" })).toHaveCount(0)
  await expect(page.locator("video")).toHaveCount(0)
}

test.describe("paid lessons for each licence", () => {
  test("an Agency licence holder opens every paid lesson, streams its recording and downloads its materials", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.AGENCY, userId }, request })

    for (const { shown, slug, title } of OPEN_LESSONS) {
      await appPage.open(testLessonPath(slug))
      await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible()
      await expect(page.getByRole("heading", { name: "This lesson comes with Complete" })).toHaveCount(0)
      await expect(shown(page)).toBeVisible()
    }

    const playlist = page.waitForResponse((response) => isPlaylist(response.url()))
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    const download = await materials(page)
      .getByRole("link", { name: TEST_CHECKLIST.title[I18N.SUPPORTED_LOCALE.EN_US] })
      .getAttribute("href")
    assert.ok(download)
    const response = await page.request.get(download)
    expect(response.status()).toBe(HTTP.STATUS.OK)
  })

  test("a Core licence holder is offered Complete on a paid lesson and receives no playlist", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const playlists = recordPlaylists(page)

    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))

    await expectOffered(page)
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveAttribute(
      "href",
      `${ROUTES.APP.LICENSE}?redirect=${encodeURIComponent(testLessonPath(TEST_PAID_LESSON.slug))}&tier=${LICENSE.TIER.COMPLETE}`,
    )
    await expect(materials(page).getByText(TEST_CHECKLIST.title[I18N.SUPPORTED_LOCALE.EN_US])).toBeVisible()
    await expect(materials(page).getByRole("link")).toHaveCount(0)
    expect(playlists).toStrictEqual([])
  })

  test("a refunded Complete licence no longer opens a paid lesson or its materials", async ({ appPage, authPage, page, request }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { refund } = await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })

    const playlist = page.waitForResponse((response) => isPlaylist(response.url()))
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    await expect(materials(page).getByRole("link", { name: TEST_CHECKLIST.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()

    await refund()
    await page.goto("about:blank")
    const playlists = recordPlaylists(page)
    await appPage.open(testLessonPath(TEST_PAID_LESSON.slug))

    await expectOffered(page)
    await expect(materials(page).getByText(TEST_CHECKLIST.title[I18N.SUPPORTED_LOCALE.EN_US])).toBeVisible()
    await expect(materials(page).getByRole("link")).toHaveCount(0)
    expect(playlists).toStrictEqual([])
  })
})
