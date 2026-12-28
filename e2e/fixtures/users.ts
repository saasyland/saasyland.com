import type { APIRequestContext, Locator, Page } from "@playwright/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import type { Auth } from "~/src/integrations/better-auth/auth.types"

import type { User } from "~/src/modules/user/user.types"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import type { E2e } from "~/e2e/e2e.types"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders } from "~/e2e/fixtures/address"
import { cardTitled, detailOf } from "~/e2e/fixtures/cards"
import { expect } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, type BasePage } from "~/e2e/pages/base-page"
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

export const createUser = async ({
  name,
  origin,
  request,
  role = AUTH.ROLE.CUSTOMER,
}: {
  readonly name: string
  readonly origin: string
  readonly request: APIRequestContext
  readonly role?: Auth["role"]
}): Promise<E2e["createdUser"]> => {
  const email = `created.${crypto.randomUUID()}@example.test`
  const created = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_CREATE_USER}`, {
    data: { email, name, password: TEST_PASSWORD, role },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(created.ok()).toBe(true)

  return { email, id: e2eZodSchemas.signedUp.parse(await created.json()).user.id }
}

export const banUser = async ({
  origin,
  request,
  userId,
}: {
  readonly origin: string
  readonly request: APIRequestContext
  readonly userId: User["select"]["id"]
}): Promise<void> => {
  const banned = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_BAN_USER}`, {
    data: { userId },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(banned.ok()).toBe(true)
}

export const userActions = ({ name, page }: { readonly name: string; readonly page: Page }): Locator =>
  page.getByRole("button", { exact: true, name: `Actions for ${name}` })

export const chooseUserAction = async ({
  action,
  name,
  page,
}: {
  readonly action: string
  readonly name: string
  readonly page: Page
}): Promise<void> => {
  await userActions({ name, page }).click()
  await page.getByRole("menuitem", { name: action }).click()
}

export const accountDetail = ({ label, page }: { readonly label: string; readonly page: Page }): Locator =>
  detailOf({ card: cardTitled({ page, title: "Account" }), label })

export const usersTable = (page: Page): Locator => page.getByRole("table", { name: usersMessages.table.label })

export const reloadProfile = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}
