import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ANALYTICS } from "~/src/modules/_core/constants/analytics"
import { TIME_SERIES } from "~/src/modules/_core/constants/time-series"

import { rangeLabel } from "~/src/lib/testing/lib/time-range-labels"

import { TEST_TRAFFIC } from "~/e2e/data/analytics"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { holdClientScripts } from "~/e2e/fixtures/client-scripts"
import { expectViewInAddress, gridOf } from "~/e2e/fixtures/data-grid"
import labels from "~/messages/en-US/pages.admin.analytics.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const FORMAT = new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US)

const FUNNEL_STEPS = Object.values(labels.funnel.steps)

test("the analytics screen shows page views, visits, the funnel, buyer retention and churn", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.ANALYTICS)

  await expect(page.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
  const views = page.locator("dt", { hasText: labels.traffic.views }).locator("+ dd")
  await expect(views).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.views))
  await expect(page.locator("dt", { hasText: labels.traffic.visits }).locator("+ dd")).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.visits))
  await expect(gridOf({ label: labels.pages.title, page }).locator("tbody tr")).toHaveCount(TEST_TRAFFIC.pages.length)

  const funnel = page.getByRole("list").filter({ hasText: labels.funnel.steps.generated })
  await expect(funnel.getByRole("listitem")).toHaveCount(FUNNEL_STEPS.length)
  await expect(funnel.getByRole("progressbar", { name: labels.funnel.steps.visits })).toHaveAttribute(
    "aria-valuenow",
    String(TEST_TRAFFIC.totals.visits),
  )
  await expect(gridOf({ label: labels.retention.title, page })).toBeVisible()
  await expect(page.getByRole("heading", { level: 2, name: labels.churn.title })).toBeVisible()
  await expect(page.locator("dt", { hasText: labels.churn.subscriptions })).toBeVisible()

  await page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_7_DAYS) }).click()
  await expect(page).toHaveURL(new RegExp(`range=${TIME_SERIES.RANGE.LAST_7_DAYS}`, "u"))
  await expect(views).toHaveText(FORMAT.format(TEST_TRAFFIC.totals.views))
})

test("a change of range keeps the analytics screen in place and waits for no script", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.ANALYTICS)
  await expect(page.locator("svg.recharts-surface").first()).toBeVisible()
  const release = await holdClientScripts(page)

  const lastWeek = page.getByRole("radio", { name: rangeLabel(TIME_SERIES.RANGE.LAST_7_DAYS) })
  await lastWeek.click()
  await expect(lastWeek).toBeChecked()
  await expect(page.getByRole("heading", { level: 1, name: labels.title })).toBeVisible()
  release()
})

test("the viewed pages table keeps its sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    label: labels.pages.title,
    page,
    path: ROUTES.ADMIN.ANALYTICS,
    sortedColumn: labels.pages.page,
  })
})

test("the traffic sources table keeps its sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    label: labels.sources.title,
    page,
    path: `${ROUTES.ADMIN.ANALYTICS}?breakdown=${ANALYTICS.TRAFFIC.BREAKDOWN.SOURCES}`,
    sortedColumn: labels.sources.visits,
  })
})

test("the visitors' countries table keeps its sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    label: labels.countries.title,
    page,
    path: `${ROUTES.ADMIN.ANALYTICS}?breakdown=${ANALYTICS.TRAFFIC.BREAKDOWN.COUNTRIES}`,
    sortedColumn: labels.countries.visits,
  })
})

test("the buyer retention table keeps its sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    label: labels.retention.title,
    page,
    path: ROUTES.ADMIN.ANALYTICS,
    sortedColumn: labels.retention.month,
  })
})
