import type { Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CLI } from "~/src/modules/_core/constants/cli"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { TIME } from "~/src/modules/_core/constants/time"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { TEST_ACCOUNT_LESSON, TEST_COURSE, TEST_PREVIEW_LESSON, testLessonPath } from "~/e2e/data/courses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { cardTitled } from "~/e2e/fixtures/cards"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, showLicenseKey } from "~/e2e/fixtures/license"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import continueLearningMessages from "~/messages/en-US/components.custom.continue-learning.json" with { type: "json" }
import recentOrdersMessages from "~/messages/en-US/components.custom.recent-orders.json" with { type: "json" }
import billingMessages from "~/messages/en-US/pages.billing.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.courses.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const [ACTIVATE_LINE] = CLI.SETUP_LINES

const BROWSER_CLOCK_AHEAD_MS = TIME.MILLISECONDS_PER_DAY

const finishPreviewLesson = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await appPage.open(testLessonPath(TEST_PREVIEW_LESSON.slug))
  const complete = page.getByRole("button", { exact: true, name: coursesMessages.lesson.markComplete })
  await waitForHydration(complete)
  await complete.click()
  await expect(page.getByRole("paragraph").filter({ hasText: new RegExp(`^${coursesMessages.lesson.completed}$`, "u") })).toBeVisible()
}

test.describe("workspace overview", () => {
  test("lists the workspace in the order Overview, Courses, Licence, Billing, Settings", async ({ appPage, authPage, page }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(/\/app\/?$/u)
    await appPage.waitForAppReady()

    const navigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
    await expect(navigation.getByRole("link")).toHaveText(["Overview", "Courses", "Licence", "Billing", "Settings"])
  })

  test("an account without a licence sees empty states that lead to the pricing and the courses", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    await signUpVerifiedBuyer({ origin, page, request })
    await appPage.open(ROUTES.APP.INDEX)

    await expect(page.getByRole("heading", { exact: true, level: 2, name: licenseMessages.summary.none.title })).toBeVisible()
    await expect(
      cardTitled({ page, title: licenseMessages.summary.none.title }).getByRole("link", {
        exact: true,
        name: licenseMessages.summary.none.action,
      }),
    ).toHaveAttribute("href", `${ROUTES.HOME}#${ELEMENT_IDS.MARKETING_SECTION.PRICING}`)
    await expect(cardTitled({ page, title: recentOrdersMessages.title }).getByText(recentOrdersMessages.none.title)).toBeVisible()
    const courses = cardTitled({ page, title: continueLearningMessages.title })
    await expect(courses.getByText(continueLearningMessages.none.title)).toBeVisible()
    await expect(courses.getByRole("link", { exact: true, name: continueLearningMessages.none.action })).toHaveAttribute(
      "href",
      ROUTES.COURSES.INDEX,
    )
    await expect(page.getByRole("heading", { exact: true, level: 2, name: licenseMessages.quickStart.title })).toHaveCount(0)
  })

  test("a licence holder sees the licence, the next command, the latest order and resumes the course they opened last", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })

    await test.step("finish the course's preview lesson", () => finishPreviewLesson({ appPage, page }))

    await test.step("see the licence, the next command and the paid order on the overview", async () => {
      await appPage.open(ROUTES.APP.INDEX)
      const licence = cardTitled({ page, title: licenseMessages.summary.title })
      await expect(licence.getByText("Complete", { exact: true })).toBeVisible()
      await expect(licence.getByText(licenseMessages.statusCard.active, { exact: true })).toBeVisible()
      await expect(licence.getByRole("progressbar", { name: licenseMessages.summary.machines })).toBeVisible()
      await expect(cardTitled({ page, title: licenseMessages.quickStart.title }).getByText(ACTIVATE_LINE.command)).toBeVisible()
      const orders = cardTitled({ page, title: recentOrdersMessages.title })
      await expect(orders.getByRole("listitem")).toHaveCount(1)
      await expect(orders.getByText(billingMessages.orders.status.paid, { exact: true })).toBeVisible()
    })

    await test.step("resume the course at its next lesson", async () => {
      const learning = cardTitled({ page, title: continueLearningMessages.title })
      await expect(learning.getByRole("heading", { level: 3, name: TEST_COURSE.title[I18N.SUPPORTED_LOCALE.EN_US] })).toBeVisible()
      await expect(learning.getByText(`Next: ${TEST_ACCOUNT_LESSON.title[I18N.SUPPORTED_LOCALE.EN_US]}`)).toBeVisible()
      await waitForHydration(learning)
      await learning.getByRole("link", { exact: true, name: continueLearningMessages.resume }).click()
      await expect(page).toHaveURL(testLessonPath(TEST_ACCOUNT_LESSON.slug))
    })
  })

  test("a browser whose clock is a day ahead hydrates how long ago the course was opened as the server printed it", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const errors: string[] = []
    page.on("pageerror", (error) => errors.push(error.message))
    await signUpVerifiedBuyer({ origin, page, request })
    await finishPreviewLesson({ appPage, page })
    await page.clock.setSystemTime(Date.now() + BROWSER_CLOCK_AHEAD_MS)

    const response = await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const html = (await response?.text()) ?? ""
    await appPage.waitForAppReady()
    const learning = cardTitled({ page, title: continueLearningMessages.title })
    await waitForHydration(learning)
    const printed = await learning.getByText(/\s· opened /u).innerText()

    expect(html, `the server printed "${printed}"`).toContain(printed)
    expect(errors).toStrictEqual([])
  })

  test("the licence page hides the key until asked and lists the machines in a table", async ({ appPage, origin, page, request }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await appPage.open(ROUTES.APP.LICENSE)

    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { exact: true, name: licenseMessages.copy.key })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByRole("table", { name: licenseMessages.activations.title })).toBeVisible()
    await expect(page.getByRole("region", { name: licenseMessages.setup.title })).toBeVisible()
  })

  for (const locale of I18N.SUPPORTED_LOCALES) {
    test(`the overview and the licence page fit a small phone in ${locale}`, async ({ appPage, origin, page, request }) => {
      const { userId } = await signUpVerifiedBuyer({ origin, page, request })
      await buyLicense({ purchase: { tier: LICENSE.TIER.AGENCY, userId }, request })
      await page.setViewportSize(SMALL_PHONE_VIEWPORT)
      for (const pathname of [ROUTES.APP.INDEX, ROUTES.APP.LICENSE]) {
        await appPage.open(localizePathname({ locale, pathname }))
        expect(await sidewaysOverflow(page)).toStrictEqual([])
      }
    })
  }
})
