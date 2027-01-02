import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { TIME } from "~/src/modules/_core/constants/time"
import { NEWSLETTER_ISSUE } from "~/src/modules/newsletter-issue/newsletter-issue.constants"
import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import { newsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"

import { executeQuery } from "~/src/lib/testing/lib/query"
import { signInAs } from "~/src/lib/testing/lib/session"

const POLISH = I18N.SUPPORTED_LOCALE.PL_PL
const NOW = Date.parse("2026-11-20T10:00:00.000Z")

const ISSUES = [
  {
    body: { [I18N.DEFAULT_LOCALE]: "First body", [POLISH]: "Pierwsza treść" },
    createdAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 2),
    id: "issue-old",
    recipientCount: 4,
    sentAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 2),
    sentCount: 4,
    status: NEWSLETTER_ISSUE.STATUS.SENT,
    subject: { [I18N.DEFAULT_LOCALE]: "Launch notes", [POLISH]: "Notatki z premiery" },
  },
  {
    body: { [I18N.DEFAULT_LOCALE]: "Second body" },
    createdAt: new Date(NOW),
    id: "issue-new",
    recipientCount: 9,
    sentCount: 2,
    status: NEWSLETTER_ISSUE.STATUS.SENDING,
    subject: { [I18N.DEFAULT_LOCALE]: "Pricing changes" },
  },
]

beforeEach(async () => {
  await db.delete(newsletterIssue)
  await db.insert(newsletterIssue).values(ISSUES)
  signInAs({ role: AUTH.ROLE.ADMIN })
})

describe("getNewsletterIssues", () => {
  it("lists the newest issue first with its English subject, progress and complete languages", async () => {
    await expect(executeQuery(newsletterIssuesPageQuery())).resolves.toStrictEqual({
      rows: [
        {
          createdAt: new Date(NOW),
          id: "issue-new",
          locales: [I18N.DEFAULT_LOCALE],
          recipientCount: 9,
          sentAt: null,
          sentCount: 2,
          status: NEWSLETTER_ISSUE.STATUS.SENDING,
          subject: "Pricing changes",
        },
        {
          createdAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 2),
          id: "issue-old",
          locales: [I18N.DEFAULT_LOCALE, POLISH],
          recipientCount: 4,
          sentAt: new Date(NOW - TIME.MILLISECONDS_PER_DAY * 2),
          sentCount: 4,
          status: NEWSLETTER_ISSUE.STATUS.SENT,
          subject: "Launch notes",
        },
      ],
      total: 2,
    })
  })

  it("searches the subject in every language, filters and sorts on the server", async () => {
    await expect(executeQuery(newsletterIssuesPageQuery({ search: "PREMIERY" }))).resolves.toMatchObject({
      rows: [{ id: "issue-old" }],
      total: 1,
    })
    await expect(
      executeQuery(newsletterIssuesPageQuery({ filters: { status: [NEWSLETTER_ISSUE.STATUS.SENDING] } })),
    ).resolves.toMatchObject({ rows: [{ id: "issue-new" }], total: 1 })
    await expect(
      executeQuery(newsletterIssuesPageQuery({ filters: { createdAt: { to: NOW - TIME.MILLISECONDS_PER_DAY } } })),
    ).resolves.toMatchObject({ rows: [{ id: "issue-old" }] })
    await expect(executeQuery(newsletterIssuesPageQuery({ sorting: [{ desc: false, id: "sentCount" }] }))).resolves.toMatchObject({
      rows: [{ id: "issue-new" }, { id: "issue-old" }],
    })
    await expect(executeQuery(newsletterIssuesPageQuery({ sorting: [{ desc: true, id: "sentCount" }] }))).resolves.toMatchObject({
      rows: [{ id: "issue-old" }, { id: "issue-new" }],
    })
  })

  it.each([
    { first: "issue-old", issues: ISSUES },
    { first: "issue-new", issues: ISSUES.toReversed() },
  ])("lists two issues of the same moment in the order of their IDs when $first was saved first", async ({ issues }) => {
    await db.delete(newsletterIssue)
    await db.insert(newsletterIssue).values(issues)
    await db.update(newsletterIssue).set({ createdAt: new Date(NOW) })

    await expect(executeQuery(newsletterIssuesPageQuery())).resolves.toMatchObject({ rows: [{ id: "issue-old" }, { id: "issue-new" }] })
  })

  it("lists the issues for an editor", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.EDITOR }))

    await expect(executeQuery(newsletterIssuesPageQuery())).resolves.toHaveProperty("rows")
  })

  it("rejects a caller who may not open the admin", async () => {
    vi.mocked(auth.api.getSession).mockResolvedValue(createAuthSessionFixture({ role: AUTH.ROLE.CUSTOMER }))

    await expect(executeQuery(newsletterIssuesPageQuery())).rejects.toMatchObject({ code: ERROR_CODES.FORBIDDEN.code })
  })
})
