import type { Page } from "@playwright/test"

import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { chooseRowAction, gridOf } from "~/e2e/fixtures/data-grid"
import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json" with { type: "json" }

const [admin] = TEST_ACCOUNTS
const { actions, delete: removal, form, table } = discountsMessages

const openDiscounts = async ({ appPage, authPage, page }: { appPage: BasePage; authPage: AuthPage; page: Page }) => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(ROUTES.ADMIN.DISCOUNTS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  return gridOf({ page, label: discountsMessages.title })
}

test("the admin creates a discount code in Polar, sees it with its uses, end and status, and deletes it", async ({
  appPage,
  authPage,
  page,
}) => {
  const grid = await openDiscounts({ appPage, authPage, page })
  const code = `LAUNCH${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`

  await page.getByRole("button", { exact: true, name: actions.new }).click()
  const creator = page.getByRole("dialog", { name: form.title })
  await creator.getByLabel(form.name).fill("Launch week")
  await creator.getByLabel(form.code).fill(code)
  await creator.getByLabel(form.amounts.percentage).fill("20")
  await creator.getByLabel(form.maxRedemptions).fill("10")
  await creator.getByLabel(form.endsOn).fill("2099-12-31")
  await creator.getByRole("button", { exact: true, name: form.create }).click()
  await expect(creator).toBeHidden()

  const row = grid.locator("tbody tr").filter({ hasText: code })
  await expect(row).toContainText("Launch week")
  await expect(row).toContainText("20%")
  await expect(row).toContainText(table.durations.once)
  await expect(row).toContainText("0 of 10")
  await expect(row).toContainText("Dec 31, 2099")
  await expect(row).toContainText(table.statusLabels.active)

  await chooseRowAction({ row, menu: actions.menu.replace("{code}", code), item: actions.delete })
  await page
    .getByRole("alertdialog", { name: removal.title.replace("{code}", code) })
    .getByRole("button", { exact: true, name: removal.confirm })
    .click()
  await expect(row).toHaveCount(0)
})
