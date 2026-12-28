import type { Locator, Page } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { cardTitled } from "~/e2e/fixtures/cards"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import type { BasePage } from "~/e2e/pages/base-page"
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { actions } = licenseMessages

export const openLicenceCard = async ({
  appPage,
  page,
  userId,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly userId: User["select"]["id"]
}): Promise<Locator> => {
  await appPage.open(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`)

  return cardTitled({ page, title: licenseMessages.title })
}

export const licenceStatus = ({ card, page }: { readonly card: Locator; readonly page: Page }): Locator =>
  card
    .locator("dl > div")
    .filter({ has: page.getByText(licenseMessages.details.status, { exact: true }) })
    .locator("dd")

export const revokeLicence = async ({ card, page }: { readonly card: Locator; readonly page: Page }): Promise<void> => {
  const revoke = card.getByRole("button", { exact: true, name: actions.revoke })
  await waitForHydration(revoke)
  await revoke.click()
  await page
    .getByRole("alertdialog", { name: actions.revokeDialog.title })
    .getByRole("button", { exact: true, name: actions.revokeDialog.confirm })
    .click()
}
