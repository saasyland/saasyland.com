import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { executeQuery } from "~/src/platform/testing/lib/query"
import { signInAs, signOut } from "~/src/platform/testing/lib/session"

import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"

import { ERROR_CODES } from "~/src/modules/_core/constants/errors"
import { NEWSLETTER_STATUS } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { getNewsletterSubscriptionQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscription"

const dbMocks = vi.hoisted(() => {
  const limit = vi.fn<() => Promise<{ status: string }[]>>()
  const where = vi.fn<() => { limit: typeof limit }>().mockReturnValue({ limit })
  const from = vi.fn<() => { where: typeof where }>().mockReturnValue({ where })
  const selectMock = vi.fn<() => { from: typeof from }>().mockReturnValue({ from })

  return { limit, selectMock }
})

vi.mock(import("~/src/integrations/drizzle-orm/drizzle.database"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, db: Object.assign(actual.db, { select: dbMocks.selectMock }) }
})

const signedIn = (): void => {
  signInAs({ role: ROLE_CODES.CUSTOMER })
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("get-newsletter-subscription", () => {
  it("reports subscribed when the session address is on the list", async () => {
    expect.hasAssertions()
    signedIn()
    dbMocks.limit.mockResolvedValue([{ status: NEWSLETTER_STATUS.SUBSCRIBED }])

    await expect(executeQuery(getNewsletterSubscriptionQuery)).resolves.toMatchObject({ isSubscribed: true })
  })

  it("reports unsubscribed when the row was opted out", async () => {
    expect.hasAssertions()
    signedIn()
    dbMocks.limit.mockResolvedValue([{ status: NEWSLETTER_STATUS.UNSUBSCRIBED }])

    await expect(executeQuery(getNewsletterSubscriptionQuery)).resolves.toMatchObject({ isSubscribed: false })
  })

  it("reports unsubscribed when the account never signed up", async () => {
    expect.hasAssertions()
    signedIn()
    dbMocks.limit.mockResolvedValue([])

    await expect(executeQuery(getNewsletterSubscriptionQuery)).resolves.toMatchObject({ isSubscribed: false })
  })

  it("refuses a caller with no session", async () => {
    expect.hasAssertions()
    signOut()

    await expect(executeQuery(getNewsletterSubscriptionQuery)).rejects.toThrow(ERROR_CODES.UNAUTHORIZED)
  })
})
