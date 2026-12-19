import type { Locator, Page } from "@playwright/test"

export const cardTitled = ({ page, title }: { readonly page: Page; readonly title: string }): Locator =>
  page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, level: 2, name: title }) })
