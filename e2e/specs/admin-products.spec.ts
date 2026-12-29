import type { Locator, Page } from "@playwright/test"

import { POLAR } from "~/src/integrations/polar/polar.constants"

import { TEST_CATALOGUE, TEST_CATALOGUE_SEARCH, TEST_CATALOGUE_SHOWN } from "~/e2e/data/products"
import { TABLE_ROW_SEARCH } from "~/e2e/data/table-rows"
import { SMALL_PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { waitForAnimations } from "~/e2e/fixtures/animations"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import {
  chooseRowAction,
  expectViewInAddress,
  filterByOption,
  gridOf,
  hideColumn,
  removeFilter,
  resetLayout,
  showLargestPage,
  sortBy,
} from "~/e2e/fixtures/data-grid"
import { NOTIFICATION_REST, isAboveTheNotifications } from "~/e2e/fixtures/notifications"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import productsMessages from "~/messages/en-US/pages.admin.products.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { headers, statusLabels } = productsMessages.table
const { actions, archive, form } = productsMessages

const ROW_ACTIONS = new RegExp(`^${actions.menu.replace("{product}", "(?<product>.+)")}$`, "u")

const named = ({ message, product }: { readonly message: string; readonly product: string }): string =>
  message.replace("{product}", product)

const openProducts = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<Locator> => {
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.PRODUCTS)

  return gridOf({ label: productsMessages.title, page })
}

const rowOf = ({ grid, name }: { readonly grid: Locator; readonly name: string }): Locator =>
  grid.locator("tbody tr").filter({ hasText: name })

const isUncovered = (element: Element): boolean => {
  const box = element.getBoundingClientRect()

  return element.contains(document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2))
}

test("the product list shows the Polar catalogue with each product's prices, licence key and status, and its sales and what buyers paid from the copies of the orders", async ({
  appPage,
  page,
}) => {
  const grid = await openProducts({ appPage, page })
  await showLargestPage(grid)
  const { ARCHIVE, KIT, PLAN } = TEST_CATALOGUE

  await test.step("a public product with its licence key, sales and link to Polar", async () => {
    const kit = rowOf({ grid, name: KIT.name })
    await expect(kit).toContainText(KIT.description)
    await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.price)
    await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.licenseKey)
    await expect(kit).toContainText(statusLabels.public)
    await expect(kit.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.KIT.sales)
    await expect(kit).toContainText(TEST_CATALOGUE_SHOWN.KIT.revenue)
    await expect(kit.getByRole("link", { name: `Open ${KIT.name} in Polar` })).toHaveAttribute(
      "href",
      new RegExp(`/dashboard/${POLAR.ORGANIZATION_SLUG}/products/${KIT.id}$`, "u"),
    )
  })

  await test.step("a private plan without a machine limit", async () => {
    const plan = rowOf({ grid, name: PLAN.name })
    await expect(plan).toContainText(TEST_CATALOGUE_SHOWN.PLAN.price)
    await expect(plan).toContainText(productsMessages.table.unlimitedMachines)
    await expect(plan).toContainText(statusLabels.private)
    await expect(plan.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.PLAN.sales)
    await expect(plan).toContainText(TEST_CATALOGUE_SHOWN.PLAN.revenue)
  })

  await test.step("an archived product without a licence key or revenue", async () => {
    const archived = rowOf({ grid, name: ARCHIVE.name })
    await expect(archived).toContainText(TEST_CATALOGUE_SHOWN.ARCHIVE.price)
    await expect(archived).toContainText(productsMessages.table.noLicenseKey)
    await expect(archived).toContainText(statusLabels.archived)
    await expect(archived.locator("td").nth(5)).toHaveText(TEST_CATALOGUE_SHOWN.ARCHIVE.sales)
    await expect(archived).toContainText(productsMessages.table.noRevenue)
  })
})

test("the admin searches the products, filters them by status, sorts them by sales both ways, hides a column and keeps the layout after a reload", async ({
  appPage,
  page,
}) => {
  const grid = await openProducts({ appPage, page })
  const rows = grid.locator("tbody tr")
  const { ARCHIVE, KIT, PLAN } = TEST_CATALOGUE

  await test.step("search the products and filter them by status", async () => {
    await page.getByRole("searchbox", { name: productsMessages.table.search }).fill(TEST_CATALOGUE_SEARCH)
    await expect(rows).toHaveCount(Object.keys(TEST_CATALOGUE).length)
    await filterByOption({ column: headers.status, grid, option: statusLabels.archived })
    await expect(rows).toHaveCount(1)
    await expect(rows).toContainText(ARCHIVE.name)
    await removeFilter({ column: headers.status, grid })
    await expect(rows).toHaveCount(Object.keys(TEST_CATALOGUE).length)
  })

  await test.step("sort them by sales, most sold first and then least sold", async () => {
    const salesHeader = grid.getByRole("columnheader", { name: new RegExp(`^${headers.sales}`, "u") })
    await sortBy({ column: headers.sales, grid })
    await expect(salesHeader).toHaveAttribute("aria-sort", "descending")
    await expect(rows.first()).toContainText(KIT.name)
    await sortBy({ column: headers.sales, grid })
    await expect(salesHeader).toHaveAttribute("aria-sort", "ascending")
    await expect(rows.first()).toContainText(ARCHIVE.name)
    await expect(rows.nth(1)).toContainText(PLAN.name)
  })

  await test.step("hide a column, which stays hidden after a reload, and reset the layout", async () => {
    const headerNames = grid.getByRole("columnheader")
    await hideColumn({ column: headers.licenseKeys, grid })
    const arranged = [
      "",
      headers.product,
      headers.prices,
      headers.status,
      headers.sales,
      headers.revenue,
      headers.polar,
      gridMessages.actions.header,
    ]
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
})

test("the admin creates a product in Polar, edits its name, description and status, archives it and restores it", async ({
  appPage,
  page,
}) => {
  const grid = await openProducts({ appPage, page })
  await showLargestPage(grid)
  const name = `Course add-on ${crypto.randomUUID().slice(0, 8)}`
  const renamed = `${name}, renamed`

  const created = rowOf({ grid, name })
  await test.step("create the product, which the list shows with its price", async () => {
    await page.getByRole("button", { exact: true, name: actions.new }).click()
    const creator = page.getByRole("dialog", { name: form.createTitle })
    await creator.getByLabel(form.name).fill(name)
    await creator.getByLabel(form.description).fill("Lifetime access to one course")
    await creator.getByLabel(form.price).fill("19.50")
    await creator.getByRole("button", { exact: true, name: form.create }).click()
    await expect(creator).toBeHidden()
    await expect(created).toContainText("Lifetime access to one course")
    await expect(created).toContainText("$19.50")
    await expect(created).toContainText(statusLabels.public)
  })

  const edited = rowOf({ grid, name: renamed })
  await test.step("edit its name, description and status", async () => {
    await chooseRowAction({ item: actions.edit, menu: named({ message: actions.menu, product: name }), row: created })
    const editor = page.getByRole("dialog", { name: named({ message: form.editTitle, product: name }) })
    await expect(editor.getByLabel(form.price)).toHaveCount(0)
    await editor.getByLabel(form.name).fill(renamed)
    await editor.getByLabel(form.description).fill("Lifetime access to one course and its updates")
    await editor.getByRole("button", { name: new RegExp(form.status, "u") }).click()
    await page.getByRole("option", { exact: true, name: statusLabels.private }).click()
    await editor.getByRole("button", { exact: true, name: form.save }).click()
    await expect(editor).toBeHidden()
    await expect(edited).toContainText("Lifetime access to one course and its updates")
    await expect(edited).toContainText(statusLabels.private)
  })

  await test.step("archive it and restore it", async () => {
    await chooseRowAction({ item: actions.archive, menu: named({ message: actions.menu, product: renamed }), row: edited })
    await page
      .getByRole("alertdialog", { name: named({ message: archive.archive.title, product: renamed }) })
      .getByRole("button", { exact: true, name: archive.archive.confirm })
      .click()
    await expect(edited).toContainText(statusLabels.archived)

    await chooseRowAction({ item: actions.restore, menu: named({ message: actions.menu, product: renamed }), row: edited })
    await page
      .getByRole("alertdialog", { name: named({ message: archive.restore.title, product: renamed }) })
      .getByRole("button", { exact: true, name: archive.restore.confirm })
      .click()
    await expect(edited).toContainText(statusLabels.private)
  })
})

test("on a phone, a product's actions open above the notifications, and a notification shows above the dialog an action opens", async ({
  appPage,
  page,
}) => {
  await page.setViewportSize(SMALL_PHONE_VIEWPORT)
  const grid = await openProducts({ appPage, page })
  await showLargestPage(grid)
  const { KIT } = TEST_CATALOGUE

  const notification = page.getByRole("listitem").filter({ hasText: named({ message: form.saved, product: KIT.name }) })
  await test.step("save a product, and rest on the notification so that it stays", async () => {
    await chooseRowAction({
      item: actions.edit,
      menu: named({ message: actions.menu, product: KIT.name }),
      row: rowOf({ grid, name: KIT.name }),
    })
    const editor = page.getByRole("dialog", { name: named({ message: form.editTitle, product: KIT.name }) })
    await editor.getByRole("button", { exact: true, name: form.save }).click()
    await expect(editor).toBeHidden()
    await notification.hover({ position: NOTIFICATION_REST })
  })

  const confirmation = await test.step("open the last product's actions with the keyboard, above the notification", async () => {
    const lastActionsMenu = grid.locator("tbody tr").last().getByRole("button", { name: ROW_ACTIONS })
    const actionsLabel = (await lastActionsMenu.getAttribute("aria-label")) ?? ""
    const actionsMenu = grid.getByRole("button", { exact: true, name: actionsLabel })
    const { product } = e2eZodSchemas.soldProduct.parse(ROW_ACTIONS.exec(actionsLabel)?.groups)
    await actionsMenu.evaluate((button) => {
      button.scrollIntoView({ block: "end" })
    })
    await actionsMenu.focus()
    await page.keyboard.press("Enter")
    await page.keyboard.press("End")
    const action = page.getByRole("menu").getByRole("menuitem").last()
    await expect(action).toBeFocused()
    await waitForAnimations(page)

    expect(await action.evaluate(isAboveTheNotifications)).toBe(true)

    return page.getByRole("alertdialog", { name: product })
  })

  await test.step("choose the last action, whose dialog leaves the notification uncovered", async () => {
    await page.keyboard.press("Enter")
    await expect(confirmation).toBeVisible()

    expect(await notification.evaluate(isUncovered)).toBe(true)

    await confirmation.getByRole("button", { exact: true, name: archive.cancel }).click()
    await expect(confirmation).toBeHidden()
  })
})

test("the products table keeps its filter, sorting and page in the address", async ({ appPage, page }) => {
  await signInAsAdmin(page)
  await expectViewInAddress({
    appPage,
    filter: (grid) => filterByOption({ column: headers.status, grid, option: statusLabels[POLAR.PRODUCT.STATUS.PUBLIC] }),
    label: productsMessages.title,
    page,
    path: ROUTES.ADMIN.PRODUCTS,
    search: TABLE_ROW_SEARCH,
    sortedColumn: headers.product,
  })
})
