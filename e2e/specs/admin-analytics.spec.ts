import { TIME_RANGE } from "~/src/modules/_core/constants/time-series"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_TRAFFIC } from "~/e2e/data/analytics"
import { expect, test } from "~/e2e/fixtures/auth"
import { gridOf } from "~/e2e/fixtures/data-grid"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import labels from "~/messages/en-US/pages.admin.analytics.json" with { type: "json" }
import { rangeLabel } from "~/src/platform/testing/lib/time-range-labels"

const [admin] = TEST_ACCOUNTS

const FORMAT = new Intl.NumberFormat("en-US")

const FUNNEL_STEPS = Object.values(labels.funnel.steps)

test("the analytics screen shows page views, visits, the funnel, buyer retention and churn", async ({ appPage, authPage, page }) => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(ROUTES.ADMIN.ANALYTICS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  await expect(page.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
  const views = page.locator("dt", { hasText: labels.traffic.views }).locator("+ dd")
  await expect(views).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.views))
  await expect(page.locator("dt", { hasText: labels.traffic.visits }).locator("+ dd")).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.visits))
  await expect(gridOf({ page, label: labels.pages.title }).locator("tbody tr")).toHaveCount(TEST_TRAFFIC.pages.length)

  const funnel = page.getByRole("list").filter({ hasText: labels.funnel.steps.generated })
  await expect(funnel.getByRole("listitem")).toHaveCount(FUNNEL_STEPS.length)
  await expect(funnel.getByRole("progressbar", { name: labels.funnel.steps.visits })).toHaveAttribute(
    "aria-valuenow",
    String(TEST_TRAFFIC.totals.visits),
  )
  await expect(gridOf({ page, label: labels.retention.title })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: labels.churn.title })).toBeVisible()
  await expect(page.locator("dt", { hasText: labels.churn.subscriptions })).toBeVisible()

  await page.getByRole("radio", { name: rangeLabel(TIME_RANGE.LAST_7_DAYS) }).click()
  await expect(page).toHaveURL(new RegExp(`range=${TIME_RANGE.LAST_7_DAYS}`, "u"))
  await expect(views).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.views))
})
