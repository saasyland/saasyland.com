import type { Locator, Page, Request } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import type { Lesson } from "~/src/modules/lesson/lesson.types"
import type { User } from "~/src/modules/user/user.types"

import { TEST_ACCOUNT_LESSON, TEST_COURSE, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { TEST_VIDEO } from "~/e2e/data/videos"
import { expect, test } from "~/e2e/fixtures/auth"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { SERVER_FUNCTION_PATH, SESSION_FUNCTION, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { SIGN_UP_PASSWORD, signUpAndVerify } from "~/e2e/fixtures/sign-up"
import type { AuthPage } from "~/e2e/pages/auth-page"
import type { BasePage } from "~/e2e/pages/base-page"
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const NO_LESSON_COMPLETED = /^0\sof \d+\slessons completed$/u
const ONE_LESSON_COMPLETED = /^1\sof \d+\slessons completed$/u

const mediaTime = (page: Page): Promise<number> => page.locator("video").evaluate((video: HTMLVideoElement) => video.currentTime)

const isProgressSave = ({ lessonId, request }: { readonly lessonId: Lesson["select"]["id"]; readonly request: Request }): boolean =>
  request.method() === "POST" &&
  new URL(request.url()).pathname.startsWith(SERVER_FUNCTION_PATH) &&
  (request.postData() ?? "").includes(lessonId)

const trackSaves = ({ lessonId, page }: { readonly lessonId: Lesson["select"]["id"]; readonly page: Page }): (() => boolean) => {
  const pending = new Set<Request>()
  let started = 0
  page.on("request", (sent) => {
    if (isProgressSave({ lessonId, request: sent })) {
      started += 1
      pending.add(sent)
    }
  })
  page.on("requestfinished", (sent) => pending.delete(sent))
  page.on("requestfailed", (sent) => pending.delete(sent))

  return () => started > 0 && pending.size === 0
}

const completedNote = (page: Page): Locator => page.getByRole("paragraph").filter({ hasText: /^Completed$/u })

const headerAccount = (page: Page): Locator =>
  page.getByRole("navigation", { exact: true, name: "Primary" }).getByRole("link", { exact: true, name: authNavigation.header.account })

const dropSessionChecks = async (page: Page) => {
  const serverFunction = await builtServerFunction(SESSION_FUNCTION)
  const path = `${SERVER_FUNCTION_PATH}${serverFunction.id}`
  let dropping = true
  await page.route(`**${path}**`, async (route) => {
    if (dropping) {
      await route.abort()

      return
    }

    await route.continue()
  })

  return {
    path,

    resume: () => {
      dropping = false
    },
  }
}

const markLessonComplete = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await appPage.open(testLessonPath(TEST_ACCOUNT_LESSON.slug))
  const markComplete = page.getByRole("button", { name: "Mark as complete" })
  await waitForHydration(markComplete)
  await markComplete.click()
  await expect(completedNote(page)).toBeVisible()
  await expect(markComplete).toHaveCount(0)
  await expect(page.getByText(ONE_LESSON_COMPLETED)).toBeVisible()
}

const signInWithForm = async ({
  authPage,
  email,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: User["select"]["email"]
  readonly page: Page
}): Promise<void> => {
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(SIGN_UP_PASSWORD)
  await authPage.signInSubmitButton().click()
  await expect(page).toHaveURL(ROUTES.APP.INDEX)
  await authPage.waitForAppReady()
}

const setPlaying = async ({ page, playing }: { readonly page: Page; readonly playing: boolean }): Promise<void> => {
  const lesson = page.locator("video")
  await expect.poll(() => lesson.evaluate((video: HTMLVideoElement) => video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA)).toBe(true)
  await lesson.evaluate(async (video: HTMLVideoElement, play: boolean) => {
    video.muted = true
    if (play) {
      await video.play()
    } else {
      video.pause()
    }
  }, playing)
}

test.describe("lesson progress", () => {
  test("a signed-in learner marks a lesson complete, and the lesson and its course show it as complete after a reload", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await signUpAndVerify({ authPage, page, request })
    await appPage.open(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    const markComplete = page.getByRole("button", { name: "Mark as complete" })
    await waitForHydration(markComplete)
    const saved = trackSaves({ lessonId: TEST_ACCOUNT_LESSON.id, page })
    await markComplete.click()
    await expect.poll(saved).toBe(true)

    await appPage.open(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    await expect(completedNote(page)).toBeVisible()
    await expect(markComplete).toHaveCount(0)
    await expect(
      page
        .getByRole("link", { name: new RegExp(TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
        .getByText("Completed", { exact: true }),
    ).toBeAttached()

    await appPage.open(`${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}`)
    await expect(page.getByText(/^1\sof \d+\slessons completed$/u)).toBeVisible()
  })

  test("a learner who points at Your account before the header knows the session sees the lesson marked complete at once, without a reload", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    await signUpAndVerify({ authPage, page, request })
    const sessionChecks = await dropSessionChecks(page)
    const dropped = page.waitForEvent("requestfailed", (failed) => failed.url().includes(sessionChecks.path))
    await appPage.open(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    const markComplete = page.getByRole("button", { name: "Mark as complete" })
    await waitForHydration(markComplete)
    await dropped
    await expect(headerAccount(page)).toHaveAttribute("href", ROUTES.AUTH.SIGN_IN)

    sessionChecks.resume()
    const checked = page.waitForResponse((response) => response.url().includes(sessionChecks.path))
    await headerAccount(page).hover()
    await checked
    await expect(headerAccount(page)).toHaveAttribute("href", ROUTES.APP.INDEX)

    await markComplete.click()
    await expect(completedNote(page)).toBeVisible()
    await expect(markComplete).toHaveCount(0)
    await expect(page.getByText(ONE_LESSON_COMPLETED)).toBeVisible()
  })

  test("after signing out and signing in as another learner, no course page shows the first learner's progress", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const other = await signUpAndVerify({ authPage, page, request })
    await page.context().clearCookies()
    await signUpAndVerify({ authPage, page, request })
    await markLessonComplete({ appPage, page })

    await test.step("the first learner signs out, and the other one signs in", async () => {
      await headerAccount(page).click()
      await expect(page).toHaveURL(ROUTES.APP.INDEX)
      await appPage.waitForAppReady()
      await page.getByRole("button", { exact: true, name: "Sign out" }).click()
      await expect(page).toHaveURL(ROUTES.AUTH.SIGN_IN)
      await authPage.waitForAppReady()
      await signInWithForm({ authPage, email: other.email, page })
    })

    await test.step("the course shows the other learner no completed lesson", async () => {
      await page
        .getByRole("navigation", { exact: true, name: "App navigation" })
        .getByRole("link", { exact: true, name: "Courses" })
        .click()
      await expect(page).toHaveURL(ROUTES.COURSES.INDEX)
      await page
        .getByRole("link", { name: new RegExp(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
        .first()
        .click()
      await expect(page).toHaveURL(`${ROUTES.COURSES.INDEX}/${TEST_COURSE.slug}`)
      await expect(page.getByText(NO_LESSON_COMPLETED)).toBeVisible()
      await expect(page.getByText(ONE_LESSON_COMPLETED)).toHaveCount(0)
    })

    await test.step("the lesson is still to be completed", async () => {
      await page
        .getByRole("link", { name: new RegExp(TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })
        .first()
        .click()
      await expect(page).toHaveURL(testLessonPath(TEST_ACCOUNT_LESSON.slug))
      await expect(page.getByRole("button", { name: "Mark as complete" })).toBeVisible()
      await expect(completedNote(page)).toHaveCount(0)
      await expect(page.getByText(ONE_LESSON_COMPLETED)).toHaveCount(0)
    })
  })

  test("the position where a signed-in learner pauses is saved, and the lesson resumes there", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const [moment] = TEST_PREVIEW_LESSON.keyMoments
    await signUpAndVerify({ authPage, page, request })
    await appPage.open(testLessonPath(TEST_PREVIEW_LESSON.slug))
    await expect.poll(() => page.locator("video").evaluate((video: HTMLVideoElement) => video.readyState)).toBeGreaterThan(0)
    await page
      .getByRole("region", { name: "Key moments" })
      .getByRole("button", { name: `0:01 ${moment.label[I18N.SUPPORTED_LOCALE.EN_US]}` })
      .click()
    await expect.poll(() => mediaTime(page)).toBeGreaterThanOrEqual(moment.seconds)

    await setPlaying({ page, playing: true })
    const saved = trackSaves({ lessonId: TEST_PREVIEW_LESSON.id, page })
    await setPlaying({ page, playing: false })
    await expect.poll(saved).toBe(true)

    await appPage.open(testLessonPath(TEST_PREVIEW_LESSON.slug))
    await expect.poll(() => mediaTime(page)).toBeGreaterThanOrEqual(moment.seconds)
    expect(await mediaTime(page)).toBeLessThan(TEST_VIDEO.durationMs / TIME.MILLISECONDS_PER_SECOND)
  })
})
