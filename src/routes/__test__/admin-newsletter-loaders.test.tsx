import { describe, expect, it } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { getNewsletterIssuesPageQuery } from "~/src/modules/newsletter-issue/use-cases/get-newsletter-issues"
import { newsletterSubscribersQuery } from "~/src/modules/newsletter-subscriber/use-cases/get-newsletter-subscribers"
import { listNewsletterSubscribersPageQuery } from "~/src/modules/newsletter-subscriber/use-cases/list-newsletter-subscribers"

import { openPage } from "~/src/lib/testing/lib/page"

import { ROUTES } from "~/src/routes"

describe.each([AUTH.ROLE.ADMIN, AUTH.ROLE.EDITOR])("admin newsletter loaders for the role %s", (role) => {
  it("reads the first page of the subscribers", async () => {
    const router = await openPage({ account: { role }, path: ROUTES.ADMIN.NEWSLETTER.INDEX })

    expect(router.options.context.queryClient.getQueryData(listNewsletterSubscribersPageQuery().queryKey)).toStrictEqual({
      rows: [],
      total: 0,
    })
  })

  it("reads the first page of the issues", async () => {
    const router = await openPage({ account: { role }, path: ROUTES.ADMIN.NEWSLETTER.ISSUES })

    expect(router.options.context.queryClient.getQueryData(getNewsletterIssuesPageQuery().queryKey)).toStrictEqual({ rows: [], total: 0 })
  })

  it("reads how many confirmed subscribers a new issue goes to", async () => {
    const router = await openPage({ account: { role }, path: ROUTES.ADMIN.NEWSLETTER.COMPOSE })

    expect(router.options.context.queryClient.getQueryData(newsletterSubscribersQuery.queryKey)).toStrictEqual({ total: 0 })
  })
})
