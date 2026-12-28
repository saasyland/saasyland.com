import type { Locator, Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { User } from "~/src/modules/user/user.types"

import { TEST_ADMIN, TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { TEST_ACCOUNT_LESSON, TEST_COURSE, TEST_PAID_LESSON, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { SERVER_FUNCTIONS, builtServerFunction } from "~/e2e/fixtures/server-functions"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL, tabToLinksKey } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const signIn = async ({ authPage, email }: { readonly authPage: AuthPage; readonly email: User["select"]["email"] }): Promise<void> => {
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
}

const openWithServerFunctionsHeld = async ({
  lessonFunctionId,
  link,
  page,
}: {
  readonly lessonFunctionId: string
  readonly link: Locator
  readonly page: Page
}): Promise<() => void> => {
  const preloaded = page.waitForResponse((response) => response.url().includes(lessonFunctionId))
  await link.hover()
  await preloaded
  const held = Promise.withResolvers<void>()
  await page.route(SERVER_FUNCTIONS, async (route) => {
    await held.promise
    await route.continue()
  })
  await link.click()

  return held.resolve
}

const signedPlaylist = (page: Page) =>
  page.waitForResponse((response) => /\/media\/[\da-z]+\.[\da-f]{64}\/.+\/master\.m3u8$/u.test(response.url()))

test.describe("courses", () => {
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
  })

  test("a visitor finds the course and watches its free lesson", async ({ appPage, page }) => {
    await appPage.open(ROUTES.COURSES.INDEX)
    await page.getByRole("link", { name: new RegExp(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }).click()
    await expect(page).toHaveURL(`/courses/${TEST_COURSE.slug}`)
    await appPage.waitForAppReady()

    const playlist = signedPlaylist(page)
    await page.getByRole("link", { name: "Start the course" }).click()
    await expect(page).toHaveURL(testLessonPath(TEST_PREVIEW_LESSON.slug))
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    await expect(page.getByRole("heading", { level: 1, name: TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
  })

  test("a lesson the pointer rests on, in the curriculum or as the next lesson, opens with its player while every server function is held", async ({
    appPage,
    page,
  }) => {
    const [lessonFunction, playbackFunction] = await Promise.all([
      builtServerFunction("getLesson"),
      builtServerFunction("getLessonPlayback"),
    ])
    const playbackCalls: string[] = []
    page.on("request", (request) => {
      if (request.url().includes(playbackFunction.id)) {
        playbackCalls.push(request.url())
      }
    })
    await appPage.open(`/courses/${TEST_COURSE.slug}`)

    const releaseLesson = await openWithServerFunctionsHeld({
      lessonFunctionId: lessonFunction.id,
      link: page.getByRole("main").getByRole("link", { name: new RegExp(TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }),
      page,
    })
    await expect(page.getByRole("heading", { level: 1, name: TEST_PREVIEW_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
    await expect(page.locator("video")).toHaveCount(1)
    await expect(page.locator("[aria-busy=true], .aspect-video[data-slot=skeleton]")).toHaveCount(0)
    releaseLesson()
    await page.unrouteAll({ behavior: "wait" })

    const releaseNext = await openWithServerFunctionsHeld({
      lessonFunctionId: lessonFunction.id,
      link: page.getByRole("link", { name: /^Next lesson/u }),
      page,
    })
    await expect(page.getByRole("heading", { level: 1, name: TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
    await expect(page.getByRole("heading", { name: "Create a free account to watch" })).toBeVisible()
    releaseNext()
    expect(playbackCalls).toStrictEqual([])
  })

  test("the transcript holds its place while its lines load, so nothing under the player moves", async ({ appPage, page }) => {
    const captions = Promise.withResolvers<void>()
    await page.route("**/captions/*.vtt", async (route) => {
      await captions.promise
      await route.continue()
    })

    await appPage.open(testLessonPath(TEST_PREVIEW_LESSON.slug))
    const transcript = page.getByRole("region", { name: "Transcript" })
    const neighbours = page.getByRole("navigation", { name: "Previous and next lessons" })
    await expect(transcript).toHaveAttribute("aria-busy", "true")
    const pending = await boxOf(neighbours)
    captions.resolve()
    await expect(transcript.getByRole("listitem").first()).toBeVisible()
    await expect(transcript).not.toHaveAttribute("aria-busy")

    expect(await boxOf(neighbours)).toStrictEqual(pending)
  })

  test("a course card lights under the pointer and under the keyboard focus, and goes dark when both leave", async ({
    appPage,
    browserName,
    page,
  }) => {
    await appPage.open(ROUTES.COURSES.INDEX)
    const link = page.getByRole("link", { name: new RegExp(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
    const card = page.getByRole("listitem").filter({ has: link })
    const glow = card.locator(":scope > [aria-hidden]")

    await card.hover()
    await expect(glow).toHaveCSS("opacity", "1")
    const radius = await card.evaluate((item) => getComputedStyle(item).borderTopLeftRadius)
    await expect(glow).toHaveCSS("border-top-left-radius", radius)
    await page.getByRole("heading", { level: 1 }).hover()
    await expect(glow).toHaveCount(0)

    const tab = tabToLinksKey(browserName)
    await link.focus()
    await page.keyboard.press(`Shift+${tab}`)
    await expect(glow).toHaveCount(0)
    await page.keyboard.press(tab)
    await expect(link).toBeFocused()
    await expect(glow).toHaveCSS("opacity", "1")
    await page.keyboard.press(`Shift+${tab}`)
    await expect(glow).toHaveCount(0)
  })

  test("a visitor is invited to create a free account on an account lesson, and one who has an account signs in and comes back to watch it", async ({
    appPage,
    authPage,
    page,
  }) => {
    await appPage.open(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    await expect(page.getByRole("heading", { name: "Create a free account to watch" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Create a free account" })).toHaveAttribute(
      "href",
      `/auth/sign-up?redirect=${encodeURIComponent(testLessonPath(TEST_ACCOUNT_LESSON.slug))}`,
    )
    await page.getByText("Already have an account?").getByRole("link", { name: "Sign in" }).click()
    await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent(testLessonPath(TEST_ACCOUNT_LESSON.slug))}`)
    await authPage.waitForAppReady()

    const playlist = signedPlaylist(page)
    await signIn({ authPage, email: TEST_CUSTOMER.email })
    await expect(page).toHaveURL(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
  })

  test("an administrator can watch every lesson", async ({ authPage, page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()
    await signIn({ authPage, email: TEST_ADMIN.email })
    await authPage.completeTwoFactor()
    await expect(page).toHaveURL(ROUTES.ADMIN.INDEX)

    const playlist = signedPlaylist(page)
    await page.goto(testLessonPath(TEST_PAID_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    const playlistResponse = await playlist
    expect(playlistResponse.status()).toBe(HTTP.STATUS.OK)
    await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
  })
})
