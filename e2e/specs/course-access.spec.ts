import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_COURSE, TEST_PAID_LESSON, testLessonPath } from "~/e2e/data/courses"
import { expect, test } from "~/e2e/fixtures/auth"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

test("a visitor sees the price on a paid lesson, and one who has Complete signs in and comes back to it", async ({ appPage, page }) => {
  const lesson = testLessonPath(TEST_PAID_LESSON.slug)
  await appPage.open(lesson)

  await expect(page.getByText(`Complete · $${LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE]} one-time`, { exact: true })).toBeVisible()
  const offer = `/app/license?redirect=${encodeURIComponent(lesson)}&tier=${LICENSE.TIER.COMPLETE}`
  await expect(page.getByRole("link", { name: "Get Complete" })).toHaveAttribute(
    "href",
    `/auth/sign-up?redirect=${encodeURIComponent(offer)}`,
  )
  await expect(page.getByText("Already have Complete?").getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    `/auth/sign-in?redirect=${encodeURIComponent(lesson)}`,
  )
})

test.describe("course access through a licence", () => {
  test.beforeEach(async ({ authPage, page }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
  })

  test("a customer without Complete is offered it on a paid lesson", async ({ page }) => {
    await page.goto(testLessonPath(TEST_PAID_LESSON.slug), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page.getByRole("heading", { name: "This lesson comes with Complete" })).toBeVisible()
    await expect(page.getByText(`Complete · $${LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE]} one-time`, { exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "Get Complete" })).toHaveAttribute(
      "href",
      `/app/license?redirect=${encodeURIComponent(testLessonPath(TEST_PAID_LESSON.slug))}&tier=${LICENSE.TIER.COMPLETE}`,
    )
    await expect(page.getByText("Already have Complete?")).toHaveCount(0)
  })

  test("the workspace sidebar links to the courses with the lessons the customer has finished", async ({ appPage, page }) => {
    await appPage.waitForAppReady()

    const navigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
    await expect(navigation.getByText(/^\d+\sof \d+\slessons completed$/u)).toBeAttached()
    await navigation.getByRole("link", { exact: true, name: "Courses" }).click()

    await expect(page).toHaveURL(ROUTES.COURSES.INDEX)
    await expect(page.getByRole("link", { name: new RegExp(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], "u") }).first()).toBeVisible()
  })

  test("a customer without Complete sees the locked courses beside the licence offer", async ({ appPage, page }) => {
    await appPage.open(ROUTES.APP.LICENSE)

    const courses = page.getByRole("region", { name: "Courses included with Complete and Agency" })
    await expect(courses).toContainText("Your account cannot open 1 lesson in 1 course yet.")
    await expect(courses.getByRole("link", { name: new RegExp(TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US], "u") })).toHaveAttribute(
      "href",
      `/courses/${TEST_COURSE.slug}`,
    )
  })
})
