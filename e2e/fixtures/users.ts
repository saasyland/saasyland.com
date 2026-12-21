import type { APIRequestContext, Locator, Page } from "@playwright/test"
import * as zod from "zod"

import { ROLE_CODES, type Role } from "~/src/integrations/better-auth/auth.access"

import { TEST_PASSWORD } from "~/e2e/data/accounts"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

const createdUserSchema = zod.object({ user: zod.object({ id: zod.string() }) })

export interface CreatedUser {
  readonly email: string
  readonly id: string
}

export const createUser = async ({
  name,
  origin,
  request,
  role = ROLE_CODES.CUSTOMER,
}: {
  readonly name: string
  readonly origin: string
  readonly request: APIRequestContext
  readonly role?: Role
}): Promise<CreatedUser> => {
  const email = `created.${crypto.randomUUID()}@example.test`
  const created = await request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.ADMIN_CREATE_USER}`, {
    data: { email, name, password: TEST_PASSWORD, role },
    headers: { ...clientHeaders(), Origin: origin },
  })
  expect(created.ok()).toBe(true)

  return { email, id: createdUserSchema.parse(await created.json()).user.id }
}

export const banUser = async ({
  origin,
  request,
  userId,
}: {
  readonly origin: string
  readonly request: APIRequestContext
  readonly userId: string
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
