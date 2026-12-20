import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { signOut } from "~/src/platform/testing/lib/session"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { NEWSLETTER_SOURCE, NEWSLETTER_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { setNewsletterSubscriptionMutation } from "~/src/modules/newsletter-subscriber/use-cases/set-newsletter-subscription"

const dbMocks = vi.hoisted(() => {
  const updateWhere = vi.fn<() => Promise<void>>().mockResolvedValue()
  const set = vi.fn<() => { where: typeof updateWhere }>().mockReturnValue({ where: updateWhere })
  const updateMock = vi.fn<() => { set: typeof set }>().mockReturnValue({ set })

  const onConflictDoUpdate = vi.fn<() => Promise<void>>().mockResolvedValue()
  const values = vi.fn<() => { onConflictDoUpdate: typeof onConflictDoUpdate }>().mockReturnValue({ onConflictDoUpdate })
  const insertMock = vi.fn<() => { values: typeof values }>().mockReturnValue({ values })

  return { insertMock, onConflictDoUpdate, set, updateMock, values }
})

vi.mock(import("~/src/integrations/drizzle-orm/drizzle.database"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, db: Object.assign(actual.db, { insert: dbMocks.insertMock, update: dbMocks.updateMock }) }
})

const signedIn = ({ emailVerified = true } = {}): void => {
  const session = createAuthSessionFixture({ role: ROLE_CODES.CUSTOMER })
  vi.spyOn(auth.api, "getSession").mockResolvedValue({ ...session, user: { ...session.user, emailVerified } })
  dbMocks.insertMock.mockClear()
  dbMocks.updateMock.mockClear()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("set-newsletter-subscription", () => {
  it("adds the session address to the list", async () => {
    expect.hasAssertions()
    signedIn()

    await expect(
      executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed: true, locale: "en-US" } }),
    ).resolves.toMatchObject({
      isSubscribed: true,
    })

    expect(dbMocks.insertMock).toHaveBeenCalledOnce()
    expect(dbMocks.values).toHaveBeenCalledWith(expect.objectContaining({ source: NEWSLETTER_SOURCE.APP }))
  })

  it("takes the session address off the list", async () => {
    expect.hasAssertions()
    signedIn()

    await expect(
      executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed: false, locale: "en-US" } }),
    ).resolves.toMatchObject({
      isSubscribed: false,
    })

    expect(dbMocks.updateMock).toHaveBeenCalledOnce()
    expect(dbMocks.insertMock).not.toHaveBeenCalled()
    expect(dbMocks.set).toHaveBeenCalledWith(expect.objectContaining({ status: NEWSLETTER_STATUS.UNSUBSCRIBED }))
  })

  it("refuses to add an address the account has not confirmed and writes nothing", async () => {
    expect.hasAssertions()
    signedIn({ emailVerified: false })

    await expect(
      executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed: true, locale: "en-US" } }),
    ).rejects.toThrow(ERROR_CODES.FORBIDDEN)

    expect(dbMocks.insertMock).not.toHaveBeenCalled()
    expect(dbMocks.updateMock).not.toHaveBeenCalled()
  })

  it("takes an address the account has not confirmed off the list", async () => {
    expect.hasAssertions()
    signedIn({ emailVerified: false })

    await expect(
      executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed: false, locale: "en-US" } }),
    ).resolves.toMatchObject({
      isSubscribed: false,
    })

    expect(dbMocks.updateMock).toHaveBeenCalledOnce()
  })

  it("refuses a caller with no session", async () => {
    expect.hasAssertions()
    signOut()

    await expect(
      executeMutation({ options: setNewsletterSubscriptionMutation, variables: { isSubscribed: true, locale: "en-US" } }),
    ).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
