import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"

import { TEST_CUSTOMER } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { builtServerFunctions, expectRefused } from "~/e2e/fixtures/server-functions"
import { ROUTES } from "~/src/routes"

test("a signed-out visitor is refused by every server function that needs an account, and a customer by every one that needs a permission", async ({
  authPage,
  origin,
  page,
  playwright,
}) => {
  const serverFunctions = await builtServerFunctions()
  const forAccounts = serverFunctions.filter(({ needsSession }) => needsSession)
  const forStaff = serverFunctions.filter(({ needsPermission }) => needsPermission)
  expect(forStaff.length).toBeGreaterThan(0)
  expect(forAccounts.length).toBeGreaterThan(forStaff.length)

  await using visitor = await playwright.request.newContext({ baseURL: origin })
  await expectRefused({ code: ERROR_CODES.UNAUTHORIZED.code, functions: forAccounts, origin, request: visitor })

  await authPage.signIn(TEST_CUSTOMER.email)
  await expect(page).toHaveURL(ROUTES.APP.INDEX)
  await expectRefused({ code: ERROR_CODES.FORBIDDEN.code, functions: forStaff, origin, request: page.request })
})
