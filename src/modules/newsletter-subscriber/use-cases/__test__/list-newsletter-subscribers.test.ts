import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const POLISH: I18n["locale"] = I18N.SUPPORTED_LOCALE.PL_PL
const NOW = Date.parse("2026-11-20T10:00:00.000Z")

const SUBSCRIBERS = [
  {
    createdAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 3),
    email: "ada@example.test",
    id: "ada",
    locale: POLISH,
    source: NEWSLETTER_SUBSCRIBER.SOURCE.BLOG,
    status: NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED,
    subscribedAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 2),
  },
  {
    createdAt: new Date(NOW),
    email: "grace@example.test",
    id: "grace",
    locale: I18N.DEFAULT_LOCALE,
    source: NEWSLETTER_SUBSCRIBER.SOURCE.FOOTER,
    status: NEWSLETTER_SUBSCRIBER.STATUS.PENDING,
  },
]

beforeEach(async () => {
  await db.delete(newsletterSubscriber)
  await db
    .insert(newsletterSubscriber)
    .values(SUBSCRIBERS.map((row, index) => ({ ...row, unsubscribeToken: String(index).padEnd(NEWSLETTER_SUBSCRIBER.TOKEN_LENGTH, "0") })))
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("listNewsletterSubscribers", () => {
  it("lists every subscriber, newest sign-up first, without their tokens", async () => {
    await expect(executeQuery(listNewsletterSubscribersPageQuery())).resolves.toStrictEqual({
      rows: [
        { ...SUBSCRIBERS[1], subscribedAt: null, unsubscribedAt: null },
        { ...SUBSCRIBERS[0], unsubscribedAt: null },
      ],
      total: 2,
    })
  })

  it("searches the email and filters by status, language, source and days on the server", async () => {
    await expect(executeQuery(listNewsletterSubscribersPageQuery({ search: "ADA@" }))).resolves.toMatchObject({
      rows: [{ id: "ada" }],
      total: 1,
    })
    await expect(
      executeQuery(
        listNewsletterSubscribersPageQuery({
          filters: {
            createdAt: { to: NOW - TIME.MILLISECONDS_PER_DAY },
            locale: [POLISH],
            source: [NEWSLETTER_SUBSCRIBER.SOURCE.BLOG],
            status: [NEWSLETTER_SUBSCRIBER.STATUS.SUBSCRIBED],
            subscribedAt: { from: NOW - TIME.MILLISECONDS_PER_DAY * 3 },
          },
        }),
      ),
    ).resolves.toMatchObject({ rows: [{ id: "ada" }], total: 1 })
    await expect(executeQuery(listNewsletterSubscribersPageQuery({ sorting: [{ desc: false, id: "email" }] }))).resolves.toMatchObject({
      rows: [{ id: "ada" }, { id: "grace" }],
    })
    await expect(executeQuery(listNewsletterSubscribersPageQuery({ sorting: [{ desc: true, id: "locale" }] }))).resolves.toMatchObject({
      rows: [{ id: "ada" }, { id: "grace" }],
    })
  })

  it("rejects a caller who may not open the admin", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(listNewsletterSubscribersPageQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })
})
