import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { leafRouteMatch } from "~/src/platform/testing/lib/route-match"

import { createAuthSessionFixture } from "~/src/integrations/better-auth/__test__/fixtures/auth.session.fixture"
import { ROLE_CODES } from "~/src/integrations/better-auth/auth.access"
import { db } from "~/src/integrations/drizzle-orm/drizzle.database"

import { newsletterIssue } from "~/src/modules/newsletter-issue/newsletter-issue.schema"
import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { newsletterSubscriber } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.schema"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import {
  EMPTY_PAGE,
  expectLocalizedAdminPage,
  expectPrefetched,
  expectPrefetchedPage,
  loadAsAdmin,
} from "~/src/routes/__test__/fixtures/admin-router"

beforeEach(async () => {
  await db.delete(newsletterIssue)
  await db.delete(newsletterSubscriber)
})

afterEach(() => vi.restoreAllMocks())

describe("admin newsletter route loaders", () => {
  it("loads the subscribers at /admin/newsletter", async () => {
    const router = await loadAsAdmin({ path: "/admin/newsletter" })

    expectLocalizedAdminPage(router)
    expectPrefetchedPage({ data: EMPTY_PAGE, queryKey: listNewsletterSubscribersPageQuery().queryKey, router })
  })

  it("loads the issues at /admin/newsletter/issues", async () => {
    const router = await loadAsAdmin({ path: "/admin/newsletter/issues" })

    expectLocalizedAdminPage(router)
    expectPrefetchedPage({ data: EMPTY_PAGE, queryKey: getNewsletterIssuesPageQuery().queryKey, router })
  })

  it("loads how many confirmed subscribers a new issue goes to at /admin/newsletter/compose", async () => {
    vi.spyOn(newsletterSubscribersQuery, "queryFn")
    const router = await loadAsAdmin({ path: "/admin/newsletter/compose" })

    expectLocalizedAdminPage(router)
    expectPrefetched({ data: { total: 0 }, query: newsletterSubscribersQuery, router })
  })

  it.each(["/admin/newsletter", "/admin/newsletter/issues", "/admin/newsletter/compose"])("opens %s for an editor", async (path) => {
    const router = await loadAsAdmin({ path, session: createAuthSessionFixture({ role: ROLE_CODES.EDITOR }) })

    expect(leafRouteMatch(router)?.status).toBe("success")
  })
})
