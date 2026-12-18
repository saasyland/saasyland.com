import type { Locator, Page } from "@playwright/test"
import * as zod from "zod"

import { POLAR_ORGANIZATION_SLUG } from "~/src/integrations/polar/polar.constants"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { TEST_CATALOGUE, TEST_CATALOGUE_SEARCH, TEST_CATALOGUE_SHOWN } from "~/e2e/data/products"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { expect, test } from "~/e2e/fixtures/auth"
import { chooseRowAction, filterByOption, gridOf, hideColumn, removeFilter, resetLayout, showLargestPage, sortBy } from "~/e2e/fixtures/data-grid"
import type { AuthPage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import productsMessages from "~/messages/en-US/pages.admin.products.json" with { type: "json" }

const [admin] = TEST_ACCOUNTS
const { headers, statusLabels } = productsMessages.table
const { actions, archive, form } = productsMessages

const NOTIFICATION_REST = { x: 8, y: 8 } as const
const ROW_ACTIONS = new RegExp(`^${actions.menu.replace("{product}", "(?<product>.+)")}$`, "u")

const named = ({ message, product }: { readonly message: string; readonly product: string }): string => message.replace("{product}", product)

const openProducts = async ({ appPage, authPage, page }: { appPage: BasePage; authPage: AuthPage; page: Page }): Promise<Locator> => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await page.goto(ROUTES.ADMIN.PRODUCTS, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  return gridOf({ page, label: productsMessages.title })
}

const rowOf = ({ grid, name }: { readonly grid: Locator; readonly name: string }): Locator => grid.locator("tbody tr").filter({ hasText: name })

const isAboveTheNotifications = (element: Element): boolean => {
  const box = element.getBoundingClientRect()
  const covered = [...document.querySelectorAll("[data-sonner-toast]")]
    .map((toast) => toast.getBoundingClientRect())
    .map((toast) => ({
      bottom: Math.min(box.bottom, toast.bottom),
      left: Math.max(box.left, toast.left),
      right: Math.min(box.right, toast.right),
      top: Math.max(box.top, toast.top),
    }))
    .filter((area) => area.right > area.left && area.bottom > area.top)
  if (covered.length === 0) {
    throw new Error(`${String(element.textContent)} overlaps no notification`)
  }

  return covered.every((area) => element.contains(document.elementFromPoint((area.left + area.right) / 2, (area.top + area.bottom) / 2)))
}

const isUncovered = (element: Element): boolean => {
  const box = element.getBoundingClientRect()
  return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
}

test("the product list shows the Polar catalogue with each product's prices, licence key and status, and its sales and what buyers paid from the copies of the orders", async ({
  appPage,
  authPage,
  page,
}) => {
  const grid = await openProducts({ appPage, authPage, page })
  await showLargestPage(grid)
  const { ARCHIVE, KIT, PLAN } = TEST_CATALOGUE

  const kit = rowOf({ grid, name: KIT.name })
  await expect(kit).toContainText(KIT.description)
  await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.price)
  await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.licenseKey)
  await expect(kit).toContainText(statusLabels.public)
  await expect(kit.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.KIT.sales)
  await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.revenue)
  await expect(kit.getByRole("link", { name: `Open ${KIT.name} in Polar` })).toHaveAttribute(
    "href",
    new RegExp(`/dashboard/${POLAR_ORGANIZATION_SLUG}/products/${KIT.id}$`, "u"),
  )

  const plan = rowOf({ grid, name: PLAN.name })
  await expect(plan).toContainText(TEST_CATALOGUE_SHOWN.PLAN.price)
  await expect(plan).toContainText(productsMessages.table.unlimitedMachines)
  await expect(plan).toContainText(statusLabels.private)
  await expect(plan.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.PLAN.sales)
  await expect(plan).toContainText(TEST_CATALOGUE_SHOWN.PLAN.revenue)

  const archive = rowOf({ grid, name: ARCHIVE.name })
  await expect(archive).toContainText(TEST_CATALOGUE_SHOWN.ARCHIVE.price)
  await expect(archive).toContainText(productsMessages.table.noLicenseKey)
  await expect(archive).toContainText(statusLabels.archived)
  await expect(archive.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.ARCHIVE.sales)
  await expect(archive).toContainText(productsMessages.table.noRevenue)
})

test("the admin searches the products, filters them by status, sorts them by sales both ways, hides a column and keeps the layout after a reload", async ({
  appPage,
  authPage,
  page,
}) => {
  const grid = await openProducts({ appPage, authPage, page })
  const rows = grid.locator("tbody tr")
  const { ARCHIVE, KIT, PLAN } = TEST_CATALOGUE

  await page.getByRole("searchbox", { name: productsMessages.table.search }).fill(TEST_CATALOGUE_SEARCH)
  await expect(rows).toHaveCount(Object.keys(TEST_CATALOGUE).length)
  await filterByOption({ grid, column: headers.status, option: statusLabels.archived })
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(ARCHIVE.name)
  await removeFilter({ grid, column: headers.status })
  await expect(rows).toHaveCount(Object.keys(TEST_CATALOGUE).length)

  const salesHeader = grid.getByRole("columnheader", { name: new RegExp(`^${headers.sales}`, "u") })
  await sortBy({ grid, column: headers.sales })
  await expect(salesHeader).toHaveAttribute("aria-sort", "descending")
  await expect(rows.first()).toContainText(KIT.name)
  await sortBy({ grid, column: headers.sales })
  await expect(salesHeader).toHaveAttribute("aria-sort", "ascending")
  await expect(rows.first()).toContainText(ARCHIVE.name)
  await expect(rows.nth(1)).toContainText(PLAN.name)

  const headerNames = grid.getByRole("columnheader")
  await hideColumn({ grid, column: headers.licenseKeys })
  const arranged = ["", headers.product, headers.prices, headers.status, headers.sales, headers.revenue, headers.polar, gridMessages.actions.header]
  await expect(headerNames).toHaveText(arranged)
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await expect(headerNames).toHaveText(arranged)
  await resetLayout(grid)
  await expect(headerNames).toHaveText([
    "",
    headers.product,
    headers.prices,
    headers.licenseKeys,
    headers.status,
    headers.sales,
    headers.revenue,
    headers.polar,
    gridMessages.actions.header,
  ])
})

test("the admin creates a product in Polar, edits its name, description and status, archives it and restores it", async ({
  appPage,
  authPage,
  page,
}) => {
  const grid = await openProducts({ appPage, authPage, page })
  await showLargestPage(grid)
  const name = `Course add-on ${crypto.randomUUID().slice(0, 8)}`
  const renamed = `${name}, renamed`

  await page.getByRole("button", { exact: true, name: actions.new }).click()
  const creator = page.getByRole("dialog", { name: form.createTitle })
  await creator.getByLabel(form.name).fill(name)
  await creator.getByLabel(form.description).fill("Lifetime access to one course")
  await creator.getByLabel(form.price).fill("19.50")
  await creator.getByRole("button", { exact: true, name: form.create }).click()
  await expect(creator).toBeHidden()
  const created = rowOf({ grid, name })
  await expect(created).toContainText("Lifetime access to one course")
  await expect(created).toContainText("$19.50")
  await expect(created).toContainText(statusLabels.public)

  await chooseRowAction({ row: created, menu: named({ message: actions.menu, product: name }), item: actions.edit })
  const editor = page.getByRole("dialog", { name: named({ message: form.editTitle, product: name }) })
  await expect(editor.getByLabel(form.price)).toHaveCount(0)
  await editor.getByLabel(form.name).fill(renamed)
  await editor.getByLabel(form.description).fill("Lifetime access to one course and its updates")
  await editor.getByRole("button", { name: new RegExp(form.status, "u") }).click()
  await page.getByRole("option", { exact: true, name: statusLabels.private }).click()
  await editor.getByRole("button", { exact: true, name: form.save }).click()
  await expect(editor).toBeHidden()
  const edited = rowOf({ grid, name: renamed })
  await expect(edited).toContainText("Lifetime access to one course and its updates")
  await expect(edited).toContainText(statusLabels.private)

  await chooseRowAction({ row: edited, menu: named({ message: actions.menu, product: renamed }), item: actions.archive })
  await page
    .getByRole("alertdialog", { name: named({ message: archive.archive.title, product: renamed }) })
    .getByRole("button", { exact: true, name: archive.archive.confirm })
    .click()
  await expect(edited).toContainText(statusLabels.archived)

  await chooseRowAction({ row: edited, menu: named({ message: actions.menu, product: renamed }), item: actions.restore })
  await page
    .getByRole("alertdialog", { name: named({ message: archive.restore.title, product: renamed }) })
    .getByRole("button", { exact: true, name: archive.restore.confirm })
    .click()
  await expect(edited).toContainText(statusLabels.private)
})

test("on a phone, a product's actions open above the notifications, and a notification shows above the dialog an action opens", async ({
  appPage,
  authPage,
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE_VIEWPORT)
  const grid = await openProducts({ appPage, authPage, page })
  await showLargestPage(grid)
  const { KIT } = TEST_CATALOGUE

  await chooseRowAction({ row: rowOf({ grid, name: KIT.name }), menu: named({ message: actions.menu, product: KIT.name }), item: actions.edit })
  const editor = page.getByRole("dialog", { name: named({ message: form.editTitle, product: KIT.name }) })
  await editor.getByRole("button", { exact: true, name: form.save }).click()
  await expect(editor).toBeHidden()
  const notification = page.getByRole("listitem").filter({ hasText: named({ message: form.saved, product: KIT.name }) })
  await notification.hover({ position: NOTIFICATION_REST })
  const actionsMenu = grid.locator("tbody tr").last().getByRole("button", { name: ROW_ACTIONS })
  const { product } = zod.object({ product: zod.string() }).parse(ROW_ACTIONS.exec(String(await actionsMenu.getAttribute("aria-label")))?.groups)
  const confirmation = page.getByRole("alertdialog", { name: product })
  await actionsMenu.evaluate((button) => {
    button.scrollIntoView({ block: "end" })
  })
  await actionsMenu.focus()
  await page.keyboard.press("Enter")
  await page.keyboard.press("End")
  const action = page.getByRole("menu").getByRole("menuitem").last()
  await expect(action).toBeFocused()

  expect(await action.evaluate(isAboveTheNotifications)).toBe(true)

  await page.keyboard.press("Enter")
  await expect(confirmation).toBeVisible()

  expect(await notification.evaluate(isUncovered)).toBe(true)

  await confirmation.getByRole("button", { exact: true, name: archive.cancel }).click()
  await expect(confirmation).toBeHidden()
})
