import type { Locator, Page } from "@playwright/test"

import { TABLE } from "~/src/integrations/tanstack-table/table.constants"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { expect } from "~/e2e/fixtures/test"
import type { BasePage } from "~/e2e/pages/base-page"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }
import navigationMessages from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

export { default as gridMessages } from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }

const startsWith = (text: string): RegExp => new RegExp(`^${text}`, "u")

export const filterDialog = (page: Page): Locator => page.getByRole("dialog", { exact: true, name: gridMessages.filters.filter })

export const gridOf = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  page.locator("[data-slot=data-grid]").filter({ has: page.getByRole("table", { name: label }) })

export const filterByOption = async ({
  column,
  grid,
  option,
}: {
  readonly column: string
  readonly grid: Locator
  readonly option: string
}): Promise<void> => {
  const page = grid.page()
  await grid.getByRole("button", { name: startsWith(gridMessages.filters.filter) }).click()
  const dialog = filterDialog(page)
  await dialog.getByRole("option", { name: startsWith(column) }).click()
  await dialog.getByRole("option", { exact: true, name: option }).click()
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
}

export const filterByText = async ({
  column,
  grid,
  text,
}: {
  readonly column: string
  readonly grid: Locator
  readonly text: string
}): Promise<void> => {
  const page = grid.page()
  await grid.getByRole("button", { name: startsWith(gridMessages.filters.filter) }).click()
  const dialog = filterDialog(page)
  await dialog.getByRole("option", { name: startsWith(column) }).click()
  await dialog.getByRole("textbox").fill(text)
  await expect(grid.getByRole("button", { includeHidden: true, name: startsWith(`${column}:`) })).toHaveCount(1)
  await page.keyboard.press("Escape")
  await expect(dialog).toHaveCount(0)
}

export const removeFilter = async ({ column, grid }: { readonly column: string; readonly grid: Locator }): Promise<void> => {
  await grid.getByRole("button", { name: gridMessages.filters.remove.replace("{column}", column) }).click()
}

export const sortBy = async ({ column, grid }: { readonly column: string; readonly grid: Locator }): Promise<void> => {
  await grid.getByRole("button", { exact: true, name: column }).click()
  await expect(grid.getByRole("table")).toHaveAttribute("aria-busy", "false")
}

export const hideColumn = async ({ column, grid }: { readonly column: string; readonly grid: Locator }): Promise<void> => {
  await grid.getByRole("button", { name: `${column} column options` }).click()
  await grid.page().getByRole("menuitem", { name: gridMessages.column.hide }).click()
  await expect(grid.page().getByRole("menu")).toHaveCount(0)
}

export const showColumn = async ({ column, grid }: { readonly column: string; readonly grid: Locator }): Promise<void> => {
  await grid.getByRole("button", { name: gridMessages.toolbar.columns }).click()
  await grid.page().getByRole("menuitemcheckbox", { name: column }).click()
  await grid.page().keyboard.press("Escape")
  await expect(grid.page().getByRole("menu")).toHaveCount(0)
}

export const resetLayout = async (grid: Locator): Promise<void> => {
  await grid.getByRole("button", { name: gridMessages.toolbar.reset }).click()
  await expect(grid.getByRole("button", { name: gridMessages.toolbar.reset })).toBeDisabled()
}

export const filteredEmpty = (grid: Locator): Locator => grid.getByRole("status").filter({ hasText: gridMessages.empty.filteredTitle })

export const rowsPerPage = (grid: Locator): Locator =>
  grid.getByRole("button", { name: new RegExp(gridMessages.pagination.rowsPerPage, "u") })

const showRowsPerPage = async ({ grid, rows }: { readonly grid: Locator; readonly rows: number }): Promise<void> => {
  await rowsPerPage(grid).click()
  await grid
    .page()
    .getByRole("option", { exact: true, name: String(rows) })
    .click()
  await expect(grid.getByRole("table")).toHaveAttribute("aria-busy", "false")
}

export const showLargestPage = async (grid: Locator): Promise<void> => {
  await showRowsPerPage({ grid, rows: PAGINATION.PAGE_SIZE.MAX })
}

interface TableView {
  readonly appPage: BasePage
  readonly filter?: (grid: Locator) => Promise<void>
  readonly label: string
  readonly page: Page
  readonly path: string
  readonly search?: string
  readonly sortedColumn: string
}

const openSecondPage = async ({ appPage, filter, label, page, path, search, sortedColumn }: TableView): Promise<readonly string[]> => {
  const grid = gridOf({ label, page })
  const rows = grid.locator("tbody tr")
  await appPage.open(path)
  await expect(rows).not.toHaveCount(0)
  await expect(page).toHaveURL(path)

  await filter?.(grid)
  if (search) {
    await grid.getByRole("searchbox").fill(search)
    await expect(page).toHaveURL((url) => url.search.includes(search))
  }

  await sortBy({ column: sortedColumn, grid })
  await showRowsPerPage({ grid, rows: PAGINATION.PAGE_SIZE.PREVIEW })
  const firstPage = await rows.allTextContents()
  const firstAddress = page.url()
  await grid.getByRole("button", { name: gridMessages.pagination.next }).click()
  await expect(page).not.toHaveURL(firstAddress)
  await expect(rows).not.toHaveText(firstPage)
  await expect(grid.getByRole("table")).toHaveAttribute("aria-busy", "false")
  await expect(rows.locator("[data-slot=skeleton]")).toHaveCount(0)

  return rows.allTextContents()
}

export const expectViewInAddress = async (view: TableView): Promise<void> => {
  const { appPage, label, page } = view
  const rows = gridOf({ label, page }).locator("tbody tr")
  const shown = await openSecondPage(view)
  const address = page.url()

  await appPage.open(address)
  await expect(rows).toHaveText(shown)

  await page.context().clearCookies({ name: new RegExp(`^${TABLE.COOKIE.PREFIX}`, "u") })
  await appPage.open(address)
  await expect(rows).toHaveText(shown)

  await page.getByRole("link", { exact: true, name: navigationMessages.admin.dashboard }).first().click()
  await expect(page).toHaveURL(ROUTES.ADMIN.INDEX)
  await page.goBack()
  await expect(page).toHaveURL(address)
  await expect(rows).toHaveText(shown)
}

export const chooseRowAction = async ({
  item,
  menu,
  row,
}: {
  readonly item: string
  readonly menu: RegExp | string
  readonly row: Locator
}): Promise<void> => {
  await row.getByRole("button", { exact: true, name: menu }).click()
  await row.page().getByRole("menuitem", { exact: true, name: item }).click()
}
