import { describe, expect, it, vi } from "vite-plus/test"

import {
  browserHeaders,
  createTestAccount,
  emailToken,
  findUser,
  signInUnconfirmed,
  signUpAndVerify,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { polar } from "~/src/integrations/polar/polar.config"
import { POLAR } from "~/src/integrations/polar/polar.constants"

import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"

import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { polarCustomerOf, revokePolarScope, seedPolarCustomer } from "~/src/lib/testing/mocks/polar"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

import { ROUTES } from "~/src/routes"

const buyFrom = (userId: string): void => {
  seedPolarCustomer(userId)
}

const confirmFromCurrentAddress = async ({
  currentEmail,
  headers,
  newEmail,
}: {
  readonly currentEmail: string
  readonly headers: Headers
  readonly newEmail: string
}): Promise<void> => {
  await auth.api.changeEmail({ body: { newEmail }, headers })
  await flushWaitUntil()
  await auth.api.verifyEmail({ headers, query: { token: emailToken({ path: ROUTES.API.AUTH.VERIFY_EMAIL, recipient: currentEmail }) } })
  await flushWaitUntil()
}

const verifyNewAddress = async (newEmail: string): Promise<void> => {
  await auth.api.verifyEmail({
    headers: browserHeaders(),
    query: { token: emailToken({ path: ROUTES.AUTH.VERIFY_EMAIL, recipient: newEmail }) },
  })
  await flushWaitUntil()
}

describe("email change sent to Polar", () => {
  it("gives the account's Polar customer the new address once the new address is confirmed", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const { email: newEmail } = createTestAccount()
    buyFrom(userId)
    const previous = polarCustomerOf(userId)?.email

    await confirmFromCurrentAddress({ currentEmail: account.email, headers, newEmail })

    expect(polarCustomerOf(userId)?.email).toBe(previous)

    await verifyNewAddress(newEmail)

    expect(polarCustomerOf(userId)?.email).toBe(newEmail)
  })

  it("gives Polar the new address of an unconfirmed account once that address is confirmed", async () => {
    const { headers, userId } = await signInUnconfirmed()
    const { email: newEmail } = createTestAccount()
    buyFrom(userId)
    const previous = polarCustomerOf(userId)?.email

    await auth.api.changeEmail({ body: { newEmail }, headers })
    await flushWaitUntil()

    expect(polarCustomerOf(userId)?.email).toBe(previous)

    await verifyNewAddress(newEmail)

    expect(polarCustomerOf(userId)?.email).toBe(newEmail)
  })

  it("changes the address of an account that has no Polar customer and logs nothing", async () => {
    const { account, headers, userId } = await signUpAndVerify()
    const { email: newEmail } = createTestAccount()
    const failure = vi.spyOn(console, "error")

    await confirmFromCurrentAddress({ currentEmail: account.email, headers, newEmail })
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
    revokePolarScope(POLAR.SCOPE.CUSTOMERS_WRITE)
    const failure = vi.spyOn(console, "error").mockReturnValue()

    await confirmFromCurrentAddress({ currentEmail: account.email, headers, newEmail })
    await verifyNewAddress(newEmail)

    await expect(findUser(newEmail)).resolves.toMatchObject({ id: userId })
    expect(polarCustomerOf(userId)?.email).toBe(previous)
    expect(failure).toHaveBeenCalledWith({ event: LOG_EVENT.POLAR.CUSTOMER_EMAIL, userId }, expect.any(Error))
    expect(takeProviderRefusals()).toStrictEqual([expect.stringContaining(`the token lacks the ${POLAR.SCOPE.CUSTOMERS_WRITE} scope`)])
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
