import type { Page } from "@playwright/test"

import { CLI_SETUP_LINES } from "~/src/data/cli"
import { MARKETING_SECTION_IDS } from "~/src/data/navigation.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_COURSE, TEST_LESSONS } from "~/e2e/data/courses"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { buyLicense, showLicenseKey } from "~/e2e/fixtures/license"
import { sidewaysOverflow } from "~/e2e/fixtures/sideways-overflow"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import continueLearningMessages from "~/messages/en-US/components.custom.continue-learning.json" with { type: "json" }
import recentOrdersMessages from "~/messages/en-US/components.custom.recent-orders.json" with { type: "json" }
import billingMessages from "~/messages/en-US/pages.billing.json" with { type: "json" }
import coursesMessages from "~/messages/en-US/pages.courses.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.license.json" with { type: "json" }

const [, customer] = TEST_ACCOUNTS
const [firstLesson, secondLesson] = TEST_LESSONS
const [ACTIVATE_LINE] = CLI_SETUP_LINES

const card = ({ page, title }: { readonly page: Page; readonly title: string }) =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })

test.describe("workspace overview", () => {
  test("lists the workspace in the order Overview, Courses, Licence, Billing, Settings", async ({ appPage, authPage, page }) => {
    await authPage.signIn(customer.email)
    await expect(page).toHaveURL(/\/app\/?$/u)
    await appPage.waitForAppReady()

    const navigation = page.getByRole("navigation", { exact: true, name: "App navigation" })
    await expect(navigation.getByRole("link")).toHaveText(["Overview", "Courses", "Licence", "Billing", "Settings"])
  })

  test("an account without a licence sees empty states that lead to the pricing and the courses", async ({ appPage, baseURL, page, request }) => {
    await signUpVerifiedBuyer({ page, request, baseURL })
    await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await expect(page.getByRole("heading", { exact: true, level: 2, name: licenseMessages.summary.none.title })).toBeVisible()
    await expect(card({ page, title: licenseMessages.summary.none.title }).getByRole("link", { exact: true, name: licenseMessages.summary.none.action })).toHaveAttribute(
      "href",
      `${ROUTES.HOME}#${MARKETING_SECTION_IDS.PRICING}`,
    )
    await expect(card({ page, title: recentOrdersMessages.title }).getByText(recentOrdersMessages.none.title)).toBeVisible()
    const courses = card({ page, title: continueLearningMessages.title })
    await expect(courses.getByText(continueLearningMessages.none.title)).toBeVisible()
    await expect(courses.getByRole("link", { exact: true, name: continueLearningMessages.none.action })).toHaveAttribute("href", ROUTES.COURSES)
    await expect(page.getByRole("heading", { exact: true, level: 2, name: licenseMessages.quickStart.title })).toHaveCount(0)
  })

  test("a licence holder sees the licence, the next command, the latest order and resumes the course they opened last", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })
    await page.goto(`${ROUTES.COURSES}/${TEST_COURSE.slug}/${firstLesson.slug}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()
    const complete = page.getByRole("button", { exact: true, name: coursesMessages.lesson.markComplete })
    await appPage.waitForHydration(complete)
    await complete.click()
    await expect(page.getByRole("paragraph").filter({ hasText: new RegExp(`^${coursesMessages.lesson.completed}$`, "u") })).toBeVisible()

    await page.goto(ROUTES.APP.INDEX, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    const licence = card({ page, title: licenseMessages.summary.title })
    await expect(licence.getByText("Complete", { exact: true })).toBeVisible()
    await expect(licence.getByText(licenseMessages.statusCard.active, { exact: true })).toBeVisible()
    await expect(licence.getByRole("progressbar", { name: licenseMessages.summary.machines })).toBeVisible()
    await expect(card({ page, title: licenseMessages.quickStart.title }).getByText(ACTIVATE_LINE.command)).toBeVisible()
    const orders = card({ page, title: recentOrdersMessages.title })
    await expect(orders.getByRole("listitem")).toHaveCount(1)
    await expect(orders.getByText(billingMessages.orders.status.paid, { exact: true })).toBeVisible()
    const learning = card({ page, title: continueLearningMessages.title })
    await expect(learning.getByRole("heading", { level: 3, name: TEST_COURSE.title["en-US"] })).toBeVisible()
    await expect(learning.getByText(`Next: ${secondLesson.title["en-US"]}`)).toBeVisible()

    await appPage.waitForHydration(learning)
    await learning.getByRole("link", { exact: true, name: continueLearningMessages.resume }).click()
    await expect(page).toHaveURL(`${ROUTES.COURSES}/${TEST_COURSE.slug}/${secondLesson.slug}`)
  })

  test("the licence page hides the key until asked and lists the machines in a table", async ({ appPage, baseURL, page, request }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    await page.goto(ROUTES.APP.LICENSE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await appPage.waitForAppReady()

    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    await expect(page.getByRole("button", { exact: true, name: licenseMessages.copy.key })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByRole("table", { name: licenseMessages.activations.title })).toBeVisible()
    await expect(page.getByRole("region", { name: licenseMessages.setup.title })).toBeVisible()
  })

  for (const locale of I18N.SUPPORTED_LOCALES) {
    test(`the overview and the licence page fit a small phone in ${locale}`, async ({ appPage, baseURL, page, request }) => {
      const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
      await buyLicense({ request, purchase: { tier: LICENSE_TIER.AGENCY, userId } })
      await page.setViewportSize(SMALL_PHONE_VIEWPORT)
      for (const pathname of [ROUTES.APP.INDEX, ROUTES.APP.LICENSE]) {
        await page.goto(localizePathname({ locale, pathname }), { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
        await appPage.waitForAppReady()
        expect(await sidewaysOverflow(page)).toEqual([])
      }
    })
  }
})
