import type { Locator, Page } from "@playwright/test"

import { PAGINATION } from "~/src/modules/_core/constants/pagination"

import { expect } from "~/e2e/fixtures/test"
import gridMessages from "~/messages/en-US/components.custom.data-grid.json" with { type: "json" }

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

export const showLargestPage = async (grid: Locator): Promise<void> => {
  await rowsPerPage(grid).click()
  await grid
    .page()
    .getByRole("option", { exact: true, name: String(PAGINATION.PAGE_SIZE.MAX) })
    .click()
  await expect(grid.getByRole("table")).toHaveAttribute("aria-busy", "false")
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
