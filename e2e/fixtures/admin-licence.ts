import type { Locator, Page } from "@playwright/test"

import { ROUTES } from "~/src/routes"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }

const { actions } = licenseMessages

export const openLicenceCard = async ({ appPage, page, userId }: { readonly appPage: BasePage; readonly page: Page; readonly userId: string }): Promise<Locator> => {
  await page.goto(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()

  return page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, name: licenseMessages.title }) })
}

export const licenceStatus = ({ card, page }: { readonly card: Locator; readonly page: Page }): Locator =>
  card.locator("dl > div").filter({ has: page.getByText(licenseMessages.details.status, { exact: true }) }).locator("dd")

export const revokeLicence = async ({ appPage, card, page }: { readonly appPage: BasePage; readonly card: Locator; readonly page: Page }): Promise<void> => {
  const revoke = card.getByRole("button", { exact: true, name: actions.revoke })
  await appPage.waitForHydration(revoke)
  await revoke.click()
  await page.getByRole("alertdialog", { name: actions.revokeDialog.title }).getByRole("button", { exact: true, name: actions.revokeDialog.confirm }).click()
}
