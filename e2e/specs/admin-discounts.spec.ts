import type { Page } from "@playwright/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { TABLE_ROW_SEARCH } from "~/e2e/data/table-rows"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { chooseRowAction, expectViewInAddress, filterByOption, gridOf } from "~/e2e/fixtures/data-grid"
import type { BasePage } from "~/e2e/pages/base-page"
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { actions, delete: removal, form, table } = discountsMessages

const openDiscounts = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }) => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.DISCOUNTS)

  return gridOf({ label: discountsMessages.title, page })
}

test("the admin creates a discount code in Polar, sees it with its uses, end and status, and deletes it", async ({ appPage, page }) => {
  const grid = await openDiscounts({ appPage, page })
  const code = `LAUNCH${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`

  await test.step("create a code with an amount, a number of uses and an end", async () => {
    await page.getByRole("button", { exact: true, name: actions.new }).click()
    const creator = page.getByRole("dialog", { name: form.title })
    await creator.getByLabel(form.name).fill("Launch week")
    await creator.getByLabel(form.code).fill(code)
    await creator.getByLabel(form.amounts.percentage).fill("20")
    await creator.getByLabel(form.maxRedemptions).fill("10")
    await creator.getByLabel(form.endsOn).fill("2099-12-31")
    await creator.getByRole("button", { exact: true, name: form.create }).click()
    await expect(creator).toBeHidden()
  })

  const row = grid.locator("tbody tr").filter({ hasText: code })
  await expect(row).toContainText("Launch week")
  await expect(row).toContainText("20%")
  await expect(row).toContainText(table.durations.once)
  await expect(row).toContainText("0 of 10")
  await expect(row).toContainText("Dec 31, 2099")
  await expect(row).toContainText(table.statusLabels.active)

  await chooseRowAction({ item: actions.delete, menu: actions.menu.replace("{code}", code), row })
  await page
    .getByRole("alertdialog", { name: removal.title.replace("{code}", code) })
    .getByRole("button", { exact: true, name: removal.confirm })
    .click()
  await expect(row).toHaveCount(0)
})

test("the discount codes table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: table.headers.status, grid, option: table.statusLabels[POLAR.DISCOUNT.STATUS.ACTIVE] }),
    label: discountsMessages.title,
    page,
    path: ROUTES.ADMIN.DISCOUNTS,
    search: TABLE_ROW_SEARCH,
    sortedColumn: table.headers.code,
  })
})
