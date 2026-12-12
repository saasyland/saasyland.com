import { describe, expect, it, vi } from "vite-plus/test"

import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { createPolarOrder, polarCustomerOf, revokePolarScope } from "~/src/platform/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import {
  browserHeaders,
  createTestAccount,
  emailToken,
  findUser,
  signUpAndVerify,
  signUpSignedIn,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR_SCOPE } from "~/src/integrations/polar/polar.constants"

import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { POLAR_PRODUCT_IDS } from "~/src/modules/license/license.utils"

import { ROUTES } from "~/src/routes"

const buyFrom = (userId: string): void => {
  createPolarOrder({ externalCustomerId: userId, productId: POLAR_PRODUCT_IDS[LICENSE_TIER.CORE] })
}

const confirmFromCurrentAddress = async (headers: Headers, currentEmail: string, newEmail: string): Promise<void> => {
  await auth.api.changeEmail({ body: { newEmail }, headers })
  await flushWaitUntil()
  await auth.api.verifyEmail({ headers, query: { token: emailToken(currentEmail, ROUTES.API.AUTH.VERIFY_EMAIL) } })
  await flushWaitUntil()
}

const verifyNewAddress = async (newEmail: string): Promise<void> => {
  await auth.api.verifyEmail({ headers: browserHeaders(), query: { token: emailToken(newEmail, ROUTES.AUTH.VERIFY_EMAIL) } })
  await flushWaitUntil()
}

describe("email change sent to Polar", () => {
  it("gives the account's Polar customer the new address once the new address is confirmed", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const { email: newEmail } = createTestAccount()
    buyFrom(userId)
    const previous = polarCustomerOf(userId)?.email

    await confirmFromCurrentAddress(headers, account.email, newEmail)

    expect(polarCustomerOf(userId)?.email).toBe(previous)

    await verifyNewAddress(newEmail)

    expect(polarCustomerOf(userId)?.email).toBe(newEmail)
  })

  it("gives Polar the new address of an unconfirmed account, which takes it at once", async () => {
    const { headers, userId } = await signUpSignedIn()
    const { email: newEmail } = createTestAccount()
    buyFrom(userId)

    await auth.api.changeEmail({ body: { newEmail }, headers })
    await flushWaitUntil()

    expect(polarCustomerOf(userId)?.email).toBe(newEmail)
  })

  it("changes the address of an account that has no Polar customer and logs nothing", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const { email: newEmail } = createTestAccount()
    const failure = vi.spyOn(console, "error")

    await confirmFromCurrentAddress(headers, account.email, newEmail)
    await verifyNewAddress(newEmail)

    await expect(findUser(newEmail)).resolves.toMatchObject({ id: userId })
    expect(polarCustomerOf(userId)).toBeUndefined()
    expect(failure).not.toHaveBeenCalled()
  })

  it("keeps the new address and logs it when Polar refuses the update", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const { email: newEmail } = createTestAccount()
    buyFrom(userId)
    const previous = polarCustomerOf(userId)?.email
    revokePolarScope(POLAR_SCOPE.CUSTOMERS_WRITE)
    const failure = vi.spyOn(console, "error").mockReturnValue()

    await confirmFromCurrentAddress(headers, account.email, newEmail)
    await verifyNewAddress(newEmail)

    await expect(findUser(newEmail)).resolves.toMatchObject({ id: userId })
    expect(polarCustomerOf(userId)?.email).toBe(previous)
    expect(failure).toHaveBeenCalledWith(`[polar] the customer record of account ${userId} keeps its old email`, expect.any(Error))
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR_SCOPE.CUSTOMERS_WRITE} scope`)])
  })

  it("asks nothing of Polar for an update that keeps the address", async () => {
    const { headers } = await signUpAndVerify()
    const update = vi.spyOn(polar.customers, "updateExternal")

    await auth.api.updateUser({ body: { name: "Renamed Customer" }, headers })
    await flushWaitUntil()

    expect(update).not.toHaveBeenCalled()
  })

  it("asks nothing of Polar for an address written outside a Better Auth request", async () => {
    const { userId } = await signUpAndVerify()
    const update = vi.spyOn(polar.customers, "updateExternal")
    const { internalAdapter } = await auth.$context

    await internalAdapter.updateUser(userId, { email: createTestAccount().email })
    await flushWaitUntil()

    expect(update).not.toHaveBeenCalled()
  })
})
