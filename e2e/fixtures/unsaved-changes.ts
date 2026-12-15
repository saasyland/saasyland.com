import type { Locator, Page } from "@playwright/test"

import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import adminSidebar from "~/messages/en-US/pages.admin.sidebar.json" with { type: "json" }
import labels from "~/messages/en-US/components.custom.unsaved-changes-dialog.json" with { type: "json" }
import { ROUTES } from "~/src/routes"
import { expect } from "~/e2e/fixtures/test"

const leaveQuestion = (page: Page): Locator => page.getByRole("alertdialog", { name: labels.title })

const answer = async (page: Page, button: string): Promise<void> => {
  const question = leaveQuestion(page)
  await expect(question).toContainText(labels.description)
  await question.getByRole("button", { name: button }).click()
  await expect(question).toHaveCount(0)
}

export const openConsoleDashboard = async (page: Page): Promise<void> => {
  await page
    .getByRole("navigation", { exact: true, name: adminSidebar.navigationLabel })
    .getByRole("link", { exact: true, name: authNavigation.admin.dashboard })
    .click()
}

export const keepEditing = async (page: Page): Promise<void> => {
  const editor = page.url()
  await answer(page, labels.keepEditing)
  await expect(page).toHaveURL(editor)
}

export const discardChanges = async (page: Page): Promise<void> => {
  await answer(page, labels.discard)
  await expect(page).toHaveURL(new RegExp(`${ROUTES.ADMIN.INDEX}/?$`, "u"))
}

export const expectLeftWithoutQuestion = async (page: Page): Promise<void> => {
  await expect(page).toHaveURL(new RegExp(`${ROUTES.ADMIN.INDEX}/?$`, "u"))
  await expect(leaveQuestion(page)).toHaveCount(0)
}
